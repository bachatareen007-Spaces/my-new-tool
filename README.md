# Stick-Figure Shorts Studio

A local studio that turns a topic ("Why train wheels are cone-shaped instead of flat") into a 60–120 s vertical stick-figure explainer Short: a 5-beat script, animated hand-drawn characters, physics diagrams, word-by-word captions, fast transitions, a live preview and a one-click MP4 export.

Built with Next.js (App Router) + TypeScript + Tailwind CSS + Remotion.

## Quick start

**Windows:** double-click `start.bat`. It installs dependencies on the first run, creates `.env.local`, starts the studio and opens http://localhost:3000. On macOS or Linux, run `./start.sh`.

Or by hand:

```bash
npm install
npm run dev          # http://localhost:3000
```

Opening `localhost:3000` loads a ready-to-play demo: **"Why He Bent A Pipeline Into 1,000 Loops"** (15 scenes, ~1:35). Press play.

**To export your first video:** click **Export MP4** in step 3. The first export downloads a headless Chrome for Remotion (one time, ~1 min), then renders `out/video.mp4` (1080×1920 @ 30 fps) and shows a **Download** button. A 90-second Short takes a few minutes on a 4-core laptop.

No API keys are needed for any of this (Zero-API Fallback Mode).

## The 3-step studio

1. **Reference & topic**: paste a reference YouTube URL and click **Analyse** (transcript via `youtube-transcript`, falling back to `yt-dlp` if it is on your PATH). If YouTube blocks the fetch, open **Or paste reference transcript / video description** and paste YouTube's "Show transcript" text, a `.vtt`/`.srt` file, chapter timestamps or plain description text. The Style Blueprint Analyzer extracts words per minute, sentence length, hook style, 5-beat timing and visual cues (comparisons, numbers, heat/cold, force, failure moments) and feeds them to the script writer. Or click one of three presets: **Viral Engineering/Physics Short**, **Historical Underdog Story** or **Everyday How-Things-Work Mystery**. Then type your topic and reasoning, and choose the format (9:16 Short or 16:9 landscape) and theme (Clean Whiteboard, Warm Kraft Paper, Dark Blueprint).
2. **5-beat storyboard**: **Generate** structures the idea into Hook & Stakes → "Obvious" Shortcut → Weird Solution & Mockery → Physics Climax → Payoff. Every scene is editable: narration, duration, headline, beat, prop or diagram and its labels, physics intensity, camera move and zoom, transition, and up to three characters (expression, pose or action, accessory, position, facing, who talks).
3. **Preview & export**: a live `@remotion/player` preview, voiceover generation, MP4 export through `@remotion/renderer`, and an auto-generated YouTube Shorts title, description and hashtags with copy buttons.

## API keys (all optional)

Click **API keys & voice** in the header, or copy `.env.example` to `.env.local`:

| Key | Used for |
| --- | --- |
| `ANTHROPIC_API_KEY` | Script and scene JSON from Claude (`claude-opus-5-5` by default, override with `ANTHROPIC_MODEL`) |
| `OPENAI_API_KEY` | Used when no Anthropic key is set (`OPENAI_MODEL`, default `gpt-5-mini`) |
| `FAL_KEY` | Voiceover through `fal-ai/kokoro` or `fal-ai/f5-tts` (voice cloning from a reference clip), and faint per-scene backgrounds through `fal-ai/flux/schnell` |

Type keys in the drawer and press **Save keys to .env.local**. The local `/api/settings` route writes them to `.env.local`, which is git-ignored, so they persist across restarts. It only accepts requests from localhost. Saved keys are applied immediately and are never sent back to the browser.

### Zero-API Fallback Mode

With no keys:

- Scripts come from a template engine that parses your topic ("Why X are Y instead of Z"), picks diagrams that match the physics in it (heat/cold, wind/sway, wheels/rails, loads/arches) and turns extra sentences of your reasoning into scenes.
- The preview reads narration aloud with your browser's Web Speech voice.
- **Generate voiceover (local)** records real WAV files with your OS voice, so the exported MP4 has sound: Windows System.Speech, macOS `say`, or `espeak-ng` / `espeak` / `pico2wave` on Linux.

Without any generated voiceover, the MP4 renders silent with captions.

## Sound effects and music

Everything is synthesised offline by `npm run audio:generate` (`scripts/generate-audio.mjs`, no dependencies) into `public/audio/`:

- `whoosh` on scene transitions (a `pop` on hard cuts)
- `pop` when headlines and diagrams appear
- `tick` during tension beats (beat 4, stress meters, counters, thermometers), speeding up in intensity
- `boom` on bursts and `snap` when pipes or walls crack
- `music-bed`: an 8-second seamless 120 BPM loop

Use the **Music** and **SFX** controls in the toolbar (0–100% volume plus mute). Both are part of the project, so the Player preview and the MP4 export sound the same. The music fades in and out and ducks under scenes that have a voiceover.

## Remotion engine

`src/remotion/` holds the composition `<StickFigureShort />`, made of:

- `components/StickFigure.tsx`: procedural stick figure with 2-bone IK limbs, eyebrows and eyes per emotion (`confident`, `angry`, `laughing`, `thinking`, `shocked`, `cheering`), lip-sync mouth driven by word timing, actions (walking, pointing, holding blueprints, facepalm, cheering, thinking, laughing, shrug), accessories (hard hat, tie, clipboard) and emotion effects ("?" bubble, sweat, anger marks, "HA HA", stars).
- `components/PhysicsDiagram.tsx`: 14 animated props, including straight vs. looped pipe with heat and frost waves and cracking, expansion loops, force arrows, stress meter, blueprint, split-screen compare, burst/leak, thermometers, number counter, stress cracks, swaying tower with damper ball, cone wheels on rails, checklist and title card.
- `components/KineticCaptions.tsx`: 2–4 word captions with an active-word highlight pill.
- `components/SceneTransition.tsx`: whip-pan, paper-slide, zoom-punch and cut. Scenes overlap so the previous one stays visible underneath.
- `Scene.tsx`: layout, camera moves (zooms, pans, shake, punch-in, plus automatic micro punch-ins every 3.5 s), paper and grid textures, and a "boiling line" SVG filter for the hand-drawn look.

Other commands:

```bash
npm run remotion:studio   # open the composition in Remotion Studio
npm run render:demo       # render the demo from the CLI to out/video.mp4
npm run typecheck
npm run build
npm run audio:generate    # re-synthesise the SFX and music WAVs
```

Set `REMOTION_BROWSER_EXECUTABLE=/path/to/chrome` if you want Remotion to use an existing Chrome instead of downloading one.

## Project layout

```
src/app/            Next.js pages and API routes (generate, transcript, voiceover, background, render, download, media)
src/components/     Studio UI (input panel, storyboard editor, preview/export, settings drawer)
src/lib/            Shared types, timing, themes, demo project, Zero-API generator
src/lib/server/     LLM, transcript, TTS / fal, render-job and media helpers (server only)
src/remotion/       Remotion composition and components
public/fonts/       Bundled Montserrat + Permanent Marker (OFL) so renders work offline
.data/media/        Generated voice clips and backgrounds (git-ignored)
out/video.mp4       Latest export (git-ignored)
```

## Licensing note

Remotion is free for individuals and companies of up to 3 people. Larger companies need a [Remotion company license](https://www.remotion.dev/license).
