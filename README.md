# Progression Coach

A free, private, installable web app (PWA) that tells you **when to add weight, reps or sets**.
Log each session (exercise, weight, date/time, sets, reps) and the app applies *double progression*
to tell you exactly what to do next time.

- **Machine busy?** Get same-muscle exercise alternatives, prioritizing different equipment.
- **Workout aid:** Log sets as you train, with a rest timer between sets; quick logging remains available.
- **Routine plans:** See a next-session plan for each routine, based on the latest logs; plans do not guess starting weights for unlogged exercises.
- **Editable history:** Correct the exercise, date, weight, sets, or reps in a saved workout.
- **Core starters:** Add cable and machine crunches from Settings, or choose them with the starter exercises.
- **Easy to learn:** A first-run setup guide and in-app Help remain available throughout the app.
- **Personalized appearance:** Choose Light, Dark, or System default in Settings.
- **Zero cost:** static files only. Host free on GitHub Pages, Netlify or Cloudflare Pages.
- **Private:** no accounts, no server, no analytics, no third-party scripts. Data stays on the user's device.
- **Safe by design:** strict Content Security Policy, no `innerHTML`, validated imports, no dependencies.
- **Works offline** and installs to the phone Home Screen.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell + Content Security Policy |
| `app.js` | UI, storage, backup/restore, reminders, and in-app Help |
| `progression.js` | The progression rules (pure functions, unit tested) |
| `styles.css` | Mobile-first styling and light/dark themes |
| `sw.js` | Offline cache (service worker) |
| `manifest.webmanifest`, `icon.svg` | Makes it installable |
| `tests/progression.test.js` | Unit tests for the rules |
| `docs/IMPLEMENTATION_GUIDE.md` | Step-by-step: run, test, host free, recruit testers |
| `docs/USER_GUIDE.md` | Hand this to your testers |
| `marketing/flyer.html` | Printable single-copy A5 flyer template (see the guide) |
| `tools/make_qr.py` | Makes a printable QR code for your link (see the guide) |
| `CHANGELOG.md` | Version history |
| `addons/machine-busy-swap/` | Active "Machine busy? Swap it" feature and tests |

## Quick start

```bash
cd progression-coach
python3 -m http.server 8080      # then open http://localhost:8080
node tests/progression.test.js   # optional: run the rule tests (no install needed)
node addons/machine-busy-swap/swaps.test.js
```

See `docs/IMPLEMENTATION_GUIDE.md` for hosting and tester rollout.

## How the rules work

For each exercise you set a rep range (e.g. 8-12) and a target number of sets (e.g. 3).

| Last session | Next-session advice |
|---|---|
| Fewer sets than target, reps in range | **Add a set** |
| Every set hit the top of the rep range | **Add weight**, restart at the bottom of the range |
| Reps in range, not all at the top | **Add reps** (+1 on every set) |
| A set below the rep range | **Repeat** the weight |
| Two sessions in a row below range at same weight | **Deload** 10% |
| 3 flat sessions at the same weight | Shows a **Plateau** tag |

## How data is stored

Everything is kept in the browser's `localStorage` under the key `pc.v1` as one JSON object.
Nothing is uploaded. Use **Settings > Export backup** to save a copy. Browser storage is about 5 MB,
enough for tens of thousands of sessions.

## Known limitations (v1.0)

- Data lives on one device; no sync between phone and laptop (use export/import).
- Notifications appear when the app is opened, not while it is closed (that would need a server).
- Changing kg/lb does not convert old logs.
- Not yet tested on real devices by the author; test on your own phone first (see the guide).

## Roadmap

- Optional free cloud sync (Supabase) and PNG icons.
