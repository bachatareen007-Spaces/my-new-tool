import { NextResponse } from "next/server";
import { envKeyStatus } from "@/lib/server/keys";

export const runtime = "nodejs";

export function GET() {
  return NextResponse.json({ env: envKeyStatus() });
}
