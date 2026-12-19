import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const DATA_DIR = path.join(process.cwd(), ".data");
export const MEDIA_DIR = path.join(DATA_DIR, "media");
export const OUT_DIR = path.join(process.cwd(), "out");

export const MIME: Record<string, string> = {
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".aiff": "audio/aiff",
  ".m4a": "audio/mp4",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
};

export async function ensureDirs() {
  await fs.mkdir(MEDIA_DIR, { recursive: true });
  await fs.mkdir(OUT_DIR, { recursive: true });
}

export function newMediaName(ext: string) {
  return `${Date.now().toString(36)}-${crypto.randomBytes(5).toString("hex")}${ext}`;
}

/** Media files are served by /api/media/<name>. */
export const mediaUrl = (name: string) => `/api/media/${name}`;

/** Only allow plain generated file names (no path traversal). */
export function safeMediaPath(name: string) {
  if (!/^[a-z0-9-]+\.[a-z0-9]{2,5}$/i.test(name)) return null;
  return path.join(MEDIA_DIR, name);
}

export async function saveBuffer(buf: Buffer, ext: string) {
  await ensureDirs();
  const name = newMediaName(ext);
  await fs.writeFile(path.join(MEDIA_DIR, name), buf);
  return { name, url: mediaUrl(name), file: path.join(MEDIA_DIR, name) };
}

export async function downloadToMedia(url: string, fallbackExt: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  const fromUrl = path.extname(new URL(url).pathname).toLowerCase();
  const ext = MIME[fromUrl] ? fromUrl : fallbackExt;
  return saveBuffer(buf, ext);
}

/** Duration of a PCM WAV file in seconds (null when not a parseable WAV). */
export function wavDuration(buf: Buffer): number | null {
  if (buf.length < 44 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") return null;
  let off = 12;
  let byteRate = 0;
  while (off + 8 <= buf.length) {
    const id = buf.toString("ascii", off, off + 4);
    let size = buf.readUInt32LE(off + 4);
    if (id === "fmt ") byteRate = buf.readUInt32LE(off + 16);
    if (id === "data") {
      if (!byteRate) return null;
      if (size === 0 || size === 0xffffffff || off + 8 + size > buf.length) size = buf.length - off - 8;
      return size / byteRate;
    }
    off += 8 + size + (size % 2);
  }
  return null;
}
