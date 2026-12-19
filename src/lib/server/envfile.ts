import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";

export const ENV_FILE = path.join(process.cwd(), ".env.local");

/** Variables the Settings drawer may write. Nothing else in .env.local is touched. */
export const WRITABLE_VARS = ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "FAL_KEY", "ANTHROPIC_MODEL", "OPENAI_MODEL"] as const;
export type WritableVar = (typeof WRITABLE_VARS)[number];

const quote = (v: string) => (/^[A-Za-z0-9_\-./:@+=]*$/.test(v) ? v : `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`);

/**
 * Update (or add / remove) variables in .env.local while keeping every other
 * line and comment as it was. Also updates process.env so the change applies
 * without a restart. An empty string removes the variable.
 */
export async function writeEnvVars(values: Partial<Record<WritableVar, string>>) {
  let content = "";
  try {
    content = await fs.readFile(ENV_FILE, "utf8");
  } catch {
    content = "# Local secrets for Stick-Figure Shorts Studio. Git-ignored, never commit this file.\n";
  }
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const done = new Set<string>();
  const out: string[] = [];
  for (const line of lines) {
    const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=/);
    const key = m?.[1] as WritableVar | undefined;
    if (key && key in values) {
      if (done.has(key)) continue; // drop duplicates
      done.add(key);
      const v = (values[key] ?? "").trim();
      if (v) out.push(`${key}=${quote(v)}`);
      continue;
    }
    out.push(line);
  }
  for (const [key, raw] of Object.entries(values)) {
    const v = (raw ?? "").trim();
    if (!done.has(key) && v) {
      if (out.length && out[out.length - 1] === "") out.pop();
      out.push(`${key}=${quote(v)}`, "");
    }
  }
  await fs.writeFile(ENV_FILE, out.join("\n").replace(/\n{3,}/g, "\n\n"), { encoding: "utf8", mode: 0o600 });
  for (const [key, raw] of Object.entries(values)) {
    const v = (raw ?? "").trim();
    if (v) process.env[key] = v;
    else delete process.env[key];
  }
}

export const mask = (v?: string) => (v ? `${v.slice(0, 4)}…${v.slice(-4)}` : "");
