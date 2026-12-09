import { NextResponse } from "next/server";
import { providerGenerateStart } from "@/lib/ai/provider";

export const dynamic = "force-dynamic";

const asFile = (v) => (v && typeof v === "object" ? v : null);

// Fabric photo (or a render to edit) + prompt, optionally with an inspiration photo -> job id.
// Routes to either the local Python AI pipeline or Cloudflare Workers AI depending on AI_PROVIDER / request override.
export async function POST(request) {
  const form = await request.formData();
  const prompt = String(form.get("prompt") || "").trim();
  const fabric = asFile(form.get("fabric"));
  if (!prompt || !fabric) {
    return NextResponse.json({ error: "A fabric photo and a prompt are required." }, { status: 400 });
  }

  const requestedProvider = form.get("provider") || request.headers.get("x-ai-provider") || null;

  try {
    const { jobId, provider } = await providerGenerateStart({
      prompt,
      fabric,
      seed: form.get("seed"),
      reference: asFile(form.get("reference")),
      provider: requestedProvider,
    });
    return NextResponse.json({ jobId, provider }, { status: 202 });
  } catch (e) {
    return NextResponse.json({ error: e.message || "Could not start AI generation." }, { status: e.status || 502 });
  }
}
