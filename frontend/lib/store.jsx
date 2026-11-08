"use client";

/**
 * App-wide state backed by Supabase.
 * Action names are unchanged from the localStorage version so the UI needs no edits.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase, uploadFile, dataUrlToBlob } from "@/lib/supabase";
import { DEFAULT_DESIGN } from "@/lib/garment";
import { slimFabric } from "@/lib/fabrics";

const Ctx = createContext(null);
const EMPTY = { user: null, projects: [], collections: [] };

// ── helpers ──────────────────────────────────────────────────────────────────

function projectFromRow(row) {
  return {
    id: row.id,
    name: row.name,
    stage: row.stage,
    fabric: fabricFromRow(row),
    fabricUrl: row.fabric_url || null,
    prompt: row.prompt,
    occasion: row.occasion,
    refUrl: row.ref_url || null,
    seed: row.seed,
    saved: row.saved,
    sample: row.sample,
    concepts: row.concepts || [],
    design: row.design || { ...DEFAULT_DESIGN, trims: [] },
    versions: row.versions || [],
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
  };
}

function fabricFromRow(row) {
  const f = row.fabric || {};
  if (f.kind === "image") {
    const src = row.fabric_url || f.url || null;
    return { ...f, src };
  }
  return f.kind ? f : { kind: "flat", color: "#e6ddd2", avg: "#e6ddd2" };
}

function collectionFromRow(row, designIds) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    tone: row.tone,
    designIds: designIds || [],
    createdAt: new Date(row.created_at).getTime(),
  };
}

// Upload a fabric data-URL to Storage and return the signed URL.
// If the fabric has no data-URL (preset or already a URL), skip upload.
async function maybeUploadFabric(fabric, userId, projectId) {
  if (!fabric || fabric.kind !== "image" || !fabric.src?.startsWith("data:")) return null;
  const blob = dataUrlToBlob(fabric.src);
  const path = `${userId}/${projectId}/fabric.jpg`;
  return uploadFile("fabrics", path, blob, { contentType: "image/jpeg" });
}

function userFromSession(u) {
  const meta = u.user_metadata || {};
  return { id: u.id, email: u.email, name: meta.name || u.email, onboarded: !!meta.onboarded };
}

// ── provider ─────────────────────────────────────────────────────────────────

export function StoreProvider({ children }) {
  const [state, setState] = useState(EMPTY);
  const [ready, setReady] = useState(false);
  const [storageError] = useState(false);
  const authListener = useRef(null);

  const set = useCallback((fn) => setState((s) => ({ ...s, ...fn(s) })), []);

  // ── load session + data on mount ──────────────────────────────────────────
  useEffect(() => {
    let mounted = true;

    async function init() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!mounted) return;

      if (session?.user) {
        const user = userFromSession(session.user);
        setState((s) => ({ ...s, user }));
        await loadAll(session.user.id, set);
      }
      setReady(true);
    }

    init();

    // listen for sign-in / sign-out
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;
      if (event === "SIGNED_IN" && session?.user) {
        const user = userFromSession(session.user);
        setState((s) => ({ ...s, user }));
        await loadAll(session.user.id, set);
      }
      if (event === "SIGNED_OUT") {
        setState(EMPTY);
      }
    });
    authListener.current = subscription;

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── actions ───────────────────────────────────────────────────────────────
  const actions = useMemo(
    () => ({
      // ── account ──
      login: async ({ email, password }) => {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return data;
      },
      signup: async ({ name, email, password }) => {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { name } },
        });
        if (error) throw error;
        return data;
      },
      logout: async () => {
        await supabase.auth.signOut();
      },
      // marks the first-run guide as seen, on the account so it follows the user across devices
      completeOnboarding: async () => {
        set((s) => ({ user: s.user ? { ...s.user, onboarded: true } : s.user }));
        try {
          await supabase.auth.updateUser({ data: { onboarded: true } });
        } catch (e) {}
      },
      updateUser: async (patch) => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;
        await supabase.from("profiles").update(patch).eq("id", user.id);
        set((s) => ({ user: { ...s.user, ...patch } }));
      },

      // ── projects ──
      createProject: async (data = {}) => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error("Not signed in");

        const design = data.design || { ...DEFAULT_DESIGN, trims: [] };
        const fabric = data.fabric || { kind: "flat", color: "#e6ddd2", avg: "#e6ddd2" };

        // insert row first to get the id
        const { data: row, error } = await supabase
          .from("projects")
          .insert({
            user_id: user.id,
            name: data.name || "Untitled design",
            stage: data.stage || "concepts",
            fabric: slimFabric(fabric), // never store base64 in the database
            prompt: data.prompt || "",
            occasion: data.occasion || "festive",
            seed: data.seed || 1,
            saved: false,
            sample: data.sample || false,
            concepts: data.concepts || [],
            design,
            versions: data.versions || [],
          })
          .select()
          .single();
        if (error) throw error;

        // upload fabric image if present
        let fabricUrl = null;
        if (fabric.kind === "image" && fabric.src) {
          try {
            fabricUrl = await maybeUploadFabric(fabric, user.id, row.id);
            if (fabricUrl) {
              await supabase.from("projects").update({ fabric_url: fabricUrl }).eq("id", row.id);
            }
          } catch (e) {
            console.warn("Fabric upload failed, continuing", e);
          }
        }

        const project = projectFromRow({ ...row, fabric_url: fabricUrl });
        // keep original fabric object in memory (with src) for the canvas
        project.fabric = fabric;
        set((s) => ({ projects: [project, ...s.projects] }));
        return row.id;
      },

      updateProject: async (id, patch) => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const delta = typeof patch === "function" ? patch(state.projects.find((p) => p.id === id) || {}) : patch;

        // if fabric changed and is an uploaded image, re-upload
        let fabricUrl;
        if (delta.fabric?.kind === "image" && delta.fabric?.src?.startsWith("data:")) {
          try {
            fabricUrl = await maybeUploadFabric(delta.fabric, user.id, id);
          } catch (e) {
            console.warn("Fabric re-upload failed", e);
          }
        }

        const dbPatch = {};
        if (delta.name !== undefined) dbPatch.name = delta.name;
        if (delta.stage !== undefined) dbPatch.stage = delta.stage;
        if (delta.fabric !== undefined) dbPatch.fabric = slimFabric(delta.fabric);
        if (fabricUrl) dbPatch.fabric_url = fabricUrl;
        if (delta.prompt !== undefined) dbPatch.prompt = delta.prompt;
        if (delta.occasion !== undefined) dbPatch.occasion = delta.occasion;
        if (delta.seed !== undefined) dbPatch.seed = delta.seed;
        if (delta.saved !== undefined) dbPatch.saved = delta.saved;
        if (delta.concepts !== undefined) dbPatch.concepts = delta.concepts;
        if (delta.design !== undefined) dbPatch.design = delta.design;
        if (delta.versions !== undefined) dbPatch.versions = delta.versions;

        if (Object.keys(dbPatch).length) {
          const { error } = await supabase.from("projects").update(dbPatch).eq("id", id).eq("user_id", user.id);
          if (error) console.error("updateProject error", error);
        }

        set((s) => ({
          projects: s.projects.map((p) => {
            if (p.id !== id) return p;
            return { ...p, ...delta, ...(fabricUrl ? { fabricUrl } : {}), updatedAt: Date.now() };
          }),
        }));
      },

      deleteProject: async (id) => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;
        await supabase.from("projects").delete().eq("id", id).eq("user_id", user.id);
        set((s) => ({
          projects: s.projects.filter((p) => p.id !== id),
          collections: s.collections.map((c) => ({ ...c, designIds: c.designIds.filter((d) => d !== id) })),
        }));
      },

      duplicateProject: async (id) => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return null;
        const src = state.projects.find((p) => p.id === id);
        if (!src) return null;

        const { data: row, error } = await supabase
          .from("projects")
          .insert({
            user_id: user.id,
            name: src.name + " copy",
            stage: src.stage,
            fabric: slimFabric(src.fabric),
            fabric_url: src.fabricUrl || null,
            prompt: src.prompt,
            occasion: src.occasion,
            seed: src.seed,
            saved: false,
            sample: false,
            concepts: src.concepts,
            design: src.design,
            versions: src.versions,
          })
          .select()
          .single();
        if (error) throw error;

        const copy = { ...projectFromRow(row), fabric: src.fabric };
        set((s) => ({ projects: [copy, ...s.projects] }));
        return row.id;
      },

      // ── collections ──
      createCollection: async ({ name, description = "", tone = 0 }) => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error("Not signed in");

        const { data: row, error } = await supabase
          .from("collections")
          .insert({ user_id: user.id, name, description, tone })
          .select()
          .single();
        if (error) throw error;

        const c = collectionFromRow(row, []);
        set((s) => ({ collections: [c, ...s.collections] }));
        return row.id;
      },

      updateCollection: async (id, patch) => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;
        await supabase.from("collections").update(patch).eq("id", id).eq("user_id", user.id);
        set((s) => ({ collections: s.collections.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
      },

      deleteCollection: async (id) => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;
        await supabase.from("collections").delete().eq("id", id).eq("user_id", user.id);
        set((s) => ({ collections: s.collections.filter((c) => c.id !== id) }));
      },

      addToCollection: async (cid, pid) => {
        await supabase.from("collection_items").upsert({ collection_id: cid, project_id: pid });
        await supabase.from("projects").update({ saved: true }).eq("id", pid);
        set((s) => ({
          collections: s.collections.map((c) =>
            c.id === cid && !c.designIds.includes(pid) ? { ...c, designIds: [pid, ...c.designIds] } : c
          ),
          projects: s.projects.map((p) => (p.id === pid ? { ...p, saved: true } : p)),
        }));
      },

      removeFromCollection: async (cid, pid) => {
        await supabase.from("collection_items").delete().eq("collection_id", cid).eq("project_id", pid);
        set((s) => ({
          collections: s.collections.map((c) => (c.id === cid ? { ...c, designIds: c.designIds.filter((d) => d !== pid) } : c)),
        }));
      },

      setProjectCollections: async (pid, cids) => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        // get existing memberships
        const { data: existing } = await supabase.from("collection_items").select("collection_id").eq("project_id", pid);

        const have = (existing || []).map((r) => r.collection_id);
        const toAdd = cids.filter((c) => !have.includes(c));
        const toRemove = have.filter((c) => !cids.includes(c));

        if (toAdd.length) {
          await supabase.from("collection_items").insert(toAdd.map((c) => ({ collection_id: c, project_id: pid })));
        }
        if (toRemove.length) {
          await supabase.from("collection_items").delete().eq("project_id", pid).in("collection_id", toRemove);
        }
        await supabase.from("projects").update({ saved: true }).eq("id", pid);

        set((s) => ({
          collections: s.collections.map((c) => {
            const has = c.designIds.includes(pid);
            const want = cids.includes(c.id);
            if (want && !has) return { ...c, designIds: [pid, ...c.designIds] };
            if (!want && has) return { ...c, designIds: c.designIds.filter((d) => d !== pid) };
            return c;
          }),
          projects: s.projects.map((p) => (p.id === pid ? { ...p, saved: true, updatedAt: Date.now() } : p)),
        }));
      },

      // ── data ──
      clearAll: async () => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;
        await supabase.from("projects").delete().eq("user_id", user.id);
        await supabase.from("collections").delete().eq("user_id", user.id);
        set((s) => ({ projects: [], collections: [], user: s.user }));
      },

      // ── refresh ──
      refresh: async () => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) await loadAll(user.id, set);
      },
    }),
    [set, state.projects]
  ); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(
    () => ({
      ...state,
      ready,
      storageError,
      ...actions,
      getProject: (id) => state.projects.find((p) => p.id === id) || null,
      getCollection: (id) => state.collections.find((c) => c.id === id) || null,
      collectionsOf: (pid) => state.collections.filter((c) => c.designIds.includes(pid)),
    }),
    [state, ready, storageError, actions]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore must be used inside <StoreProvider>");
  return v;
};

// ── load all data for a user ──────────────────────────────────────────────────
async function loadAll(userId, set) {
  try {
    // Projects and collections load in parallel; only the membership lookup has to wait for the collection ids.
    const [{ data: projects }, { data: collections }] = await Promise.all([
      supabase.from("projects").select("*").eq("user_id", userId).order("updated_at", { ascending: false }),
      supabase.from("collections").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    ]);

    const itemsByCollection = {};
    if (collections && collections.length) {
      const { data: items } = await supabase
        .from("collection_items")
        .select("collection_id, project_id")
        .in(
          "collection_id",
          collections.map((c) => c.id)
        );
      (items || []).forEach((r) => (itemsByCollection[r.collection_id] ||= []).push(r.project_id));
    }

    set(() => ({
      projects: (projects || []).map(projectFromRow),
      collections: (collections || []).map((c) => collectionFromRow(c, itemsByCollection[c.id] || [])),
    }));
  } catch (e) {
    console.error("loadAll failed", e);
  }
}
