# EasyClipz.ai: Project Context

> Raw sports footage in. Broadcast-ready video and highlights out.

Snapshot as of **14 Dec 2026**. This file is the starting point for anyone (or any agent) picking up the project.

---

## 1. What this is
EasyClipz.ai is an "AI broadcast director". It is built for the **iQOO Builders Cup** hackathon: teams of 1–3, building on Android, final on the iQOO 16.

- **Input:** a phone recording of a local match.
- **Output:**
  - a version with broadcast graphics (scoreboard, score updates, title card)
  - automatically cut highlight clips
  - a rally timeline
  - a short match summary

**Current state:** a **clickable, mobile-first web prototype** hosted on GitHub Pages. Analysis and rendering are **mocked** with two real video files. No AI model or backend runs yet.

The original concept doc was called "PlayDirector AI" and targeted badminton. It was renamed to **EasyClipz.ai**. The sample footage is **pickleball**, so the prototype shows pickleball.

---

## 2. Hackathon timeline and judging
| Round | Date | What |
|---|---|---|
| Register | Dec 9–15 | Idea submission |
| Shortlist | Dec 16 | ~100 teams |
| Prototype | Dec 16–20 | USD 50 AI credits + mentor |
| Top 15 | Dec 22 | Finalists announced |
| Finale | Dec 26–27, Bengaluru | 30 h build on iQOO 16, live pitch |

**Prototype round (100 pts):**

| Criterion | Pts |
|---|---|
| Technical merit | 35 |
| Innovation | 20 |
| Business viability | 20 |
| Phone readiness | 15 |
| Team video | 10 |

**Final round (100 pts):**

| Criterion | Pts |
|---|---|
| Working solution on iQOO 16 | 30 |
| AI + phone use | 20 |
| HackTracker (battery, heat, CPU/GPU, memory, FPS on device) | 10 |
| Innovation/track fit | 15 |
| Business viability | 15 |
| Pitch | 10 |

Organisers' workflow: pick model → quantise → `adb install` → profile → demo. AI may run on the phone, in the cloud or both, but **the phone must be central**.

---

## 3. Repository
- **Repo:** https://github.com/ygobburu-alt/EasyClipz.ai (public, branch `main`)
- **Live URL:** https://ygobburu-alt.github.io/EasyClipz.ai/ (once Pages is set to the GitHub Actions source)
- **Local path:** `C:\Users\yagna\OneDrive\Documents\Editz\prototype`

```
prototype/
├── index.html                 # the entire app (HTML + CSS + JS, no build step, no dependencies)
├── media/
│   ├── raw.mp4                # input: 848×478 landscape, 22.7 s, 30 fps, raw pickleball footage
│   └── broadcast.mp4          # mocked output: 478×850 portrait (9:16), 27.8 s, 60 fps, pre-produced broadcast
├── .github/workflows/pages.yml# GitHub Pages deploy on push to main
├── .nojekyll
├── README.md
└── CONTEXT.md                 # this file
```

Source material lives in `../temp/`:
- `PlayDirector_AI_Demo_Build_Guide.md` (original build guide)
- `iQOO_Builders_Cup___Official_Hackathon_Guide (1).pdf` (official hackathon rules)
- the two original WhatsApp videos

Local preview: `../.claude/launch.json` runs `python -m http.server 8765 --directory prototype`.

---

## 4. User flow (screens)
The design is dark and minimal, with very little text. One accent colour (`#c6f432` lime) plus `#ff4f6d` for "edited". The layout has a max width of 430 px and is built for phones.

| # | Screen (`id`) | What the user sees and does | What is real vs mocked |
|---|---|---|---|
| 1 | `home` | "Your matches" list, plus a **+ New match** button | Real: projects persist in `localStorage` (key `ecz`) |
| 2 | `new` | Match name, plus the **Sample clip** card (shows the real resolution and duration). A **Record** card shows a "coming soon" toast | Real: reads video metadata. Mocked: camera |
| 3 | `theme` | 4 broadcast looks: Arena, Minimal, Heat, Ocean | Choice is stored. The output video is the same for every theme |
| 4 | `analyze` | The raw clip plays with a scan line and moving player boxes (`P1 .92` …). Progress: Reading frames → Tracking players → Finding rallies → Building timeline (~5 s) | **Mocked:** boxes are animated, not detected |
| 5 | `review` | Score (HOME–AWAY), rally timeline bar, 3 rallies with times, durations and an AI confidence pill. **Home/Away** toggle per rally | Rallies are pre-annotated (`RALLIES`). Changing a winner flips its tag from **AI** to **Edited** and recomputes the score (real logic) |
| 6 | `render` | "Directing": Planning shots → Scoreboard & graphics → Cutting highlights → Writing summary (~4 s) | **Mocked** progress |
| 7 | `output` | Broadcast video player, 3 highlight thumbnails (Rally 1 / Longest rally / Rally 3), summary card, **Share** | Highlights play time ranges of `broadcast.mp4` (`CLIPS`). The summary is generated from the score and rallies. Share uses the Web Share API, otherwise shows a "Saved to gallery" toast |

### Mock data (in `index.html`)
- `RALLIES`: `[0.8–7.2s .91]`, `[8.4–14.9s .84]`, `[15.6–21.9s .77]` (in raw clip seconds)
- `CLIPS`: `0–9s`, `9–18.5s`, `18.5–27.8s` (in broadcast clip seconds)
- These are values picked by eye, **not measured**. Label them as pre-annotated if anyone asks.

### Key JS functions
| Function | Does |
|---|---|
| `go(id)` | Switches screen |
| `startAnalysis()` | Builds the project from `RALLIES` and runs the fake analysis |
| `renderReview()` / `setW(i,w)` | Rally list, winner correction, score |
| `produce()` | Fake render, then saves the project and opens the output |
| `openProject(i)` | Fills in the output screen |
| `playClip(k)` | Plays a highlight range |
| `share()` | Opens the share sheet |

---

## 5. What is NOT built yet (roadmap for the real build)
Recommended changes, chosen to fit the judging weights:
1. **Native Android app** (Kotlin + Compose) instead of the web mock. This is needed for phone readiness and HackTracker.
2. **On-device quantized model:** MediaPipe Pose Landmarker lite, or YOLOv8n INT8 via LiteRT on the GPU delegate. Rallies are found with deterministic logic over player motion (sustained movement = rally).
3. **Manual score entry** (Home/Away tap per rally, already in the mock) instead of OCR or shuttle/ball tracking.
4. **On-device rendering** with Media3 Transformer: scoreboard and lower-third overlays, clip trimming, a 9:16 export.
5. **Claude only in the cloud**, through a tiny proxy so the API key stays off the phone. It takes the event JSON plus a natural-language "director instruction" and returns a validated production plan and a summary. A deterministic fallback covers offline use.
6. **CameraX in-app recording** with a live pose overlay (stretch goal).
7. **Performance panel** in the app (model, precision, ms/frame, memory) as evidence for the judges.

Integrity rules carried over from the guide:
- Always label model output vs. manual corrections.
- Don't call a clip "best" unless it is ranked. "Longest" is fine because it is computed.
- Only claim on-device or quantization numbers that were actually measured.

---

## 6. Deployment status
- Code is pushed to `main`: `4037ce6` (prototype), then `540ee46` (Pages workflow).
- **Pending, user action:** in the repo, go to Settings → Pages → Source and choose **GitHub Actions**. Then re-run the `pages` workflow in the Actions tab.
- After deploying, check that the site loads, both videos play, and the full flow reaches the output screen.
