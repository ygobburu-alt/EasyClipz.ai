# EasyClipz.ai

Film a match. Say how you want it. Share the reel. Correct it once, and the next video comes out right.

**Scripted prototype for the iQOO Builders Cup.** The interface works, but no AI runs: match events, player boxes, edit choices and voice input are prepared for one sample clip. See [CONTEXT.md](CONTEXT.md) for what is real and what is mocked.

## Run it
```
npm install
npm run dev
```
`npm test` checks the plan, rule and correction logic. `npm run build` writes the site to `dist/`. Every push to `main` deploys through GitHub Actions (Settings > Pages > Source must be **GitHub Actions**).

## Demo script (under 2 minutes)
1. Open **Pickleball reels**, then Add video > Record a match. Start, then stop.
2. Let the analysis finish.
3. Tap the mic. The instruction types itself and the timeline builds.
4. Tap **Slow** and drag its edge to under 2 s. Tap **Remember**.
5. Tap **Remove the stat card**. Tap **Remember**.
6. **Finish**, then Share or Done.
7. Add a second video. It opens with "2 rules applied" and needs no corrections.
8. Open **Court 2 live clips** and collect three Shorts.

Long-press the EasyClipz logo on Home to reset between demos.
