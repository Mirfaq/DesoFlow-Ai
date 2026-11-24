import { NextResponse } from "next/server";
import { AI_UNAVAILABLE, cfConfigured, cfTryOnStart } from "@/lib/ai/cloudflare";

export const dynamic = "force-dynamic";

const asFile = (v) => (v && typeof v === "object" ? v : null);

// Person photo + garment image -> job id.
export async function POST(request) {
  if (!cfConfigured()) return NextResponse.json({ error: AI_UNAVAILABLE }, { status: 503 });

  const form = await request.formData();
  const person = asFile(form.get("person"));
  const garment = asFile(form.get("garment"));
  if (!person || !garment) return NextResponse.json({ error: "A person photo and a garment image are required." }, { status: 400 });

  return NextResponse.json({ jobId: cfTryOnStart(person, garment) }, { status: 202 });
}
