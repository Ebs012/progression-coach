# Machine busy? Swap it

This feature is active in the main app. On any exercise card on Today, tap **Busy?** to see alternatives for
the same muscle, prioritizing different equipment. Tapping an option:

- **Log this**: if the exercise is already in your list, opens the Log form for it.
- **Add and log**: if it is not in your list, adds it using the busy exercise's routine, rep range, sets, and
  weight jump, then opens the Log form.

If the app can't guess the muscle from the name, choose it from the list. You can also correct a wrong guess.

No database, no network, and no saved-data format changes. The JavaScript and CSS are loaded from this folder
and included in the service-worker cache for offline use.

## Files

| File | Purpose |
|---|---|
| `swaps.js` | Alternatives list, muscle guessing, and the suggestion panel |
| `swaps.css` | Suggestion panel styling |
| `swaps.test.js` | Unit tests: `node addons/machine-busy-swap/swaps.test.js` |

## Customizing alternatives

Edit the `SWAPS` list in `swaps.js`. Each entry is `[exercise name, equipment]`; equipment must be `barbell`,
`dumbbell`, `machine`, `cable`, or `bodyweight`. To improve muscle guessing for a new exercise name, add a
keyword to the appropriate entry in `RULES`, keeping specific terms before general ones.

After changing files, bump `CACHE` in `sw.js` so installed apps receive the update.
