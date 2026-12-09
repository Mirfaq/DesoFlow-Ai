import { NextResponse } from "next/server";
import { providerHealth } from "@/lib/ai/provider";

export const dynamic = "force-dynamic";

// Lets the UI know whether AI features are available and which provider is active, without exposing credentials.
export async function GET() {
  const status = await providerHealth();
  return NextResponse.json(status);
}
