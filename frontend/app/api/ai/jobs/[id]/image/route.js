import { NextResponse } from "next/server";
import { providerJobImage } from "@/lib/ai/provider";

export const dynamic = "force-dynamic";

export async function GET(_request, { params }) {
  const { id } = await params;
  const image = await providerJobImage(id);
  if (!image) return NextResponse.json({ error: "Result not ready" }, { status: 404 });
  return new Response(image, { headers: { "content-type": "image/png", "cache-control": "private, max-age=600" } });
}
