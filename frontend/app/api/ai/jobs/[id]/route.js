import { NextResponse } from "next/server";
import { providerJobStatus } from "@/lib/ai/provider";

export const dynamic = "force-dynamic";

export async function GET(_request, { params }) {
  const { id } = await params;
  const { status, body } = await providerJobStatus(id);
  return NextResponse.json(body, { status });
}
