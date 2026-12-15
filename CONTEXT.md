# EasyClipz.ai: current state

A phone-first web app (React, Vite, TypeScript, Tailwind) with no backend. Data is saved in the browser under `easyclipz.v2`.

## What is real and what is mocked
| Part | Status |
|---|---|
| Projects, briefs, rules, saved edits, undo | Works, saved in the browser |
| Timeline: scrub, trim, reorder, remove | Works |
| Reel preview | Works. `raw.mp4` is played live with the current cuts, speed, zoom and graphics |
| Learning | Works by fixed rules. It compares your edit with the first draft and offers a rule |
| Typed requests | Matched against a small prepared set. Anything else gets an honest "can't do that yet" |
| Match events | Mocked. Timed by eye for the sample clip |
| Player boxes and sound wave | Generated once offline from the sample clip, then bundled |
| Voice | Mocked. The mic types a prepared line and does not listen |
| Recording and gallery | Mocked. Always gives the sample clips; the camera is not used |
| Second game | Mocked. The same footage mirrored, with a different draft edit |
| Live stream, chat, captions | Mocked, over the same clip |
| Share and Save | Send `broadcast.mp4`, a sample render that does not include your edits. The app says so |

A "Demo with sample data" strip is always visible. The app shows no confidence scores.

## Routes
| Route | Screen |
|---|---|
| `#/`, `#/reels`, `#/new` | Home, finished reels, new project |
| `#/p/ID` | Project: videos, learned rules, corrections per video |
| `#/p/ID/record`, `/gallery`, `/stream` | Add a video |
| `#/v/ID/analyse`, `#/v/ID`, `#/v/ID/reel` | Analysis, timeline, finished reel |
| `#/v/ID/live` | Stream clipper |

## Code
| Path | Holds |
|---|---|
| `src/contracts.ts` | Project, EventTrack, EditPlan and Rule types, plus plan checks |
| `src/fixtures/` | Sample events, player boxes, scripted text, seed projects |
| `src/stages/` | `plan` (draft, rules, requests), `learn` (correction diff), `publish`, tests |
| `src/components/` | `PlanPlayer`, `Timeline`, `MicInput`, shared UI, the synthesized beat |
| `src/screens/` | One file per area |
| `src/store.ts`, `src/router.ts` | Saved state and hash routing |

To make a stage real, replace its function and keep the contract: event detection returns an `EventTrack`, and the planner returns an `EditPlan`.
