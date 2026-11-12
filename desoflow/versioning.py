"""Design version tree (report Sec. 5.10). SQLite, append-only: editing never overwrites a parent."""
from __future__ import annotations

import json
import sqlite3
import time
import uuid
from pathlib import Path

SCHEMA = """CREATE TABLE IF NOT EXISTS versions(
  id TEXT PRIMARY KEY, parent_id TEXT, created REAL, strategy TEXT, kind TEXT,
  spec_json TEXT, image_path TEXT, canvas_json TEXT, meta_json TEXT,
  FOREIGN KEY(parent_id) REFERENCES versions(id))"""


class VersionStore:
    def __init__(self, path: str | Path = ":memory:"):
        self.db = sqlite3.connect(str(path), check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.db.execute(SCHEMA)
        self.db.commit()

    def add(self, spec: dict, image_path: str | None = None, parent_id: str | None = None,
            strategy: str | None = None, kind: str = "generate", canvas: dict | None = None,
            meta: dict | None = None) -> str:
        if parent_id is not None and self.get(parent_id) is None:
            raise KeyError(f"parent {parent_id} does not exist")
        vid = uuid.uuid4().hex[:12]
        self.db.execute("INSERT INTO versions VALUES(?,?,?,?,?,?,?,?,?)",
                        (vid, parent_id, time.time(), strategy, kind, json.dumps(spec), image_path,
                         json.dumps(canvas or {}), json.dumps(meta or {})))
        self.db.commit()
        return vid

    def get(self, vid: str) -> dict | None:
        r = self.db.execute("SELECT * FROM versions WHERE id=?", (vid,)).fetchone()
        if r is None:
            return None
        d = dict(r)
        for k in ("spec_json", "canvas_json", "meta_json"):
            d[k[:-5]] = json.loads(d.pop(k))
        return d

    def children(self, vid: str) -> list[dict]:
        return [self.get(r["id"]) for r in self.db.execute(
            "SELECT id FROM versions WHERE parent_id=? ORDER BY created", (vid,))]

    def history(self, vid: str) -> list[dict]:
        """Root -> ... -> vid."""
        chain, cur = [], self.get(vid)
        while cur:
            chain.append(cur)
            cur = self.get(cur["parent_id"]) if cur["parent_id"] else None
        return chain[::-1]

    def restore(self, vid: str) -> str:
        """Restoring never rewinds the tree: it creates a new child that copies `vid`."""
        v = self.get(vid)
        if v is None:
            raise KeyError(vid)
        return self.add(v["spec"], v["image_path"], parent_id=vid, strategy=v["strategy"], kind="restore",
                        canvas=v["canvas"], meta={"restored_from": vid})

    def diff(self, a: str, b: str) -> dict:
        sa, sb = self.get(a)["spec"], self.get(b)["spec"]
        return {k: {"from": sa.get(k), "to": sb.get(k)} for k in sorted(set(sa) | set(sb)) if sa.get(k) != sb.get(k)}

    def all_ids(self) -> list[str]:
        return [r["id"] for r in self.db.execute("SELECT id FROM versions ORDER BY created")]
