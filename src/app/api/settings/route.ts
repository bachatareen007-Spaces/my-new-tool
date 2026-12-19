import { NextResponse } from "next/server";
import { mask, WRITABLE_VARS, writeEnvVars, type WritableVar } from "@/lib/server/envfile";

export const runtime = "nodejs";

/**
 * Keys are written to the local .env.local file, so only accept requests made
 * to this machine itself (not from another device on the network).
 */
const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1", "localhost"]);

function isLocal(req: Request) {
  const host = (req.headers.get("host") ?? "").replace(/:\d+$/, "").replace(/^\[|\]$/g, "");
  // Next.js fills x-forwarded-for with the socket address; every hop must be this machine.
  const hops = (req.headers.get("x-forwarded-for") ?? "127.0.0.1").split(",").map((h) => h.trim());
  return LOOPBACK.has(host) && hops.every((h) => LOOPBACK.has(h));
}

export function GET(req: Request) {
  if (!isLocal(req)) return NextResponse.json({ error: "Settings are only available on localhost" }, { status: 403 });
  const status = Object.fromEntries(WRITABLE_VARS.map((k) => [k, { set: Boolean(process.env[k]), preview: k.endsWith("_KEY") ? mask(process.env[k]) : process.env[k] ?? "" }]));
  return NextResponse.json({ status });
}

export async function POST(req: Request) {
  if (!isLocal(req)) return NextResponse.json({ error: "Settings can only be saved from localhost" }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const values: Partial<Record<WritableVar, string>> = {};
  for (const k of WRITABLE_VARS) {
    if (typeof body[k] === "string") values[k] = (body[k] as string).slice(0, 500);
  }
  if (!Object.keys(values).length) return NextResponse.json({ error: "Nothing to save" }, { status: 400 });
  try {
    await writeEnvVars(values);
    return NextResponse.json({ ok: true, saved: Object.keys(values) });
  } catch (e) {
    return NextResponse.json({ error: `Could not write .env.local: ${(e as Error).message}` }, { status: 500 });
  }
}
