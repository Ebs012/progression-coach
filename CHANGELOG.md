# Changelog

Format based on [Keep a Changelog](https://keepachangelog.com). Versions follow [SemVer](https://semver.org).
When you ship a change, also bump `CACHE` in `sw.js` so installed apps update.

## [Unreleased]

## [1.7.2] - 2027-01-01

### Changed
- Collapse Today exercises into expandable routine sections to reduce clutter.

## [1.7.1] - 2027-01-01

### Added
- Add `npm test` to run all three existing test suites without installing dependencies.

### Changed
- Show per-file pass/fail counts and percentages in a summary table from `npm test`.
- Keep generated QR codes in `marketing/` instead of the project root.
- Keep test files together in `tests/` and put the test runner/support scripts in `scripts/`.
- Group app source files under `src/` and the PWA icon under `assets/`.

### Fixed
- Remove duplicate numbering from exercise names in planned-session lists.

## [1.7.0] - 2027-01-01

### Added
- Save completed or stopped routine timer sessions to History; snoozes update the same session entry.
- Timer alert preference for sound plus vibration or vibration only.
- Search the in-app Help topics by keyword.
### Changed
- Refresh the app’s color accents, gradients, and cards across light and dark themes.
- Keep starter exercises on the first-run Welcome screen; Settings focuses on adding custom exercises and managing saved exercises.

## [1.6.3] - 2026-12-31

### Fixed
- Handle special-character routine names safely in routine grouping and saved plans.

## [1.6.2] - 2026-12-31

### Changed
- Update the first-run guide and clarify timer notification limitations.
- Keep timer notifications available even if sound playback is unsupported.

## [1.6.1] - 2026-12-31

### Added
- Per-routine timers with pause, five-minute snooze, stop, and best-effort sound/vibration/notification alerts.
- Editable, saved routine plans for weight, sets, and reps, with ordered live workout progression and next-exercise prompts.
- Distinct color accents for routine sections in light and dark themes.

## [1.5.0] - 2026-12-19

### Added
- Per-routine next-session plans based on the latest workout logs; exercises without history do not receive guessed starting weights.
- Inline editing of saved workout logs from History.
- Cable Crunch and Machine Crunch starter exercises, also addable from Settings for existing setups.

## [1.4.2] - 2026-12-19

### Changed
- Settings now reveals the custom exercise form when users select "Add my own"; the Welcome shortcut opens the form directly.
- Help and the user guide explain how to add and save custom exercises through the updated flow.

## [1.4.1] - 2026-12-19

### Added
- Optional Home Screen installation tip on Welcome; clarified installation is optional in the user guide.

## [1.4.0] - 2026-12-19

### Added
- Display mode preference for Light, Dark, or System default, saved with device data and backups.
- Compact welcome steps and labeled navigation icons.
- In-app Help explains how to choose a display mode.

## [1.3.0] - 2026-12-19

### Added
- A clearer first-run welcome with setup steps and a persistent Help guide available from every screen.

## [1.2.0] - 2026-12-18

### Added
- Set-by-set workout mode with an automatic rest timer between sets; quick logging remains available.
- Named the starter squat exercise "Barbell Squat" for clarity.

## [1.1.0] - 2026-12-18

### Added
- "Busy?" buttons suggest same-muscle exercise alternatives, prioritizing different equipment.
- Alternatives can be logged directly or added to the exercise list and logged.

## [1.0.0] - 2026-12-10

### Added
- Log sessions: exercise, weight, date/time, number of sets, reps per set.
- Progression engine (double progression): add weight, add reps, add a set, repeat, deload, plateau flag.
- Today screen grouped by routine, with a "ready to progress" banner.
- History with filter and delete; progress chart of estimated 1-rep max.
- Exercise manager (add, edit, delete) with starter exercises.
- Export / import JSON backup, delete-all-data.
- Optional reminder notification when the app opens and something is ready.
- Installable PWA with offline support; automatic dark mode; kg/lb.
- Security: strict CSP, no `innerHTML`, validated/size-limited imports, no third-party code.
- Unit tests for the progression rules.
