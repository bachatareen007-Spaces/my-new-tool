import { continueRender, delayRender, staticFile } from "remotion";

let started = false;

const FONTS = [
  { family: "Montserrat", file: "fonts/Montserrat-900.woff2", weight: "100 900" },
  { family: "Permanent Marker", file: "fonts/PermanentMarker-400.woff2", weight: "400" },
];

/**
 * Load the caption + hand-drawn fonts from /public/fonts (bundled, so renders
 * work offline). Failure is non-fatal: the CSS stacks fall back to system fonts.
 */
export function ensureFonts() {
  if (started || typeof document === "undefined" || typeof FontFace === "undefined") return;
  started = true;
  const handle = delayRender("Loading fonts", { timeoutInMilliseconds: 15000 });
  Promise.all(
    FONTS.map(async (f) => {
      const face = new FontFace(f.family, `url(${staticFile(f.file)}) format("woff2")`, { weight: f.weight });
      await face.load();
      document.fonts.add(face);
    }),
  )
    .catch((err) => console.warn("Font loading failed, using fallbacks", err))
    .finally(() => continueRender(handle));
}
