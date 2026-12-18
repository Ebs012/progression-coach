# Add-on: "Machine busy? Swap it"

**Status: NOT active.** Nothing in the main app uses these files yet. When you're ready, follow the 5 steps
below (about 15 minutes).

## What it does

On any exercise card on the Today screen there is a **Busy?** button. Tap it and the app lists 6 alternatives
for the *same muscle*, with a **different type of equipment first** (machine taken > dumbbell, cable or
bodyweight options). Tapping an option:
- **Log this**: if the exercise is already in the user's list, opens the Log form for it.
- **Add and log**: if it's not in their list, adds it (copying the busy exercise's routine, rep range, sets and
  weight jump), then opens the Log form.

If the app can't guess the muscle from the name, the user picks it from a dropdown. The user can always correct a wrong guess.

No database, no saved-data changes, no network. The list lives in `swaps.js` and you can edit it freely.

## Files in this folder

| File | Purpose |
|---|---|
| `swaps.js` | Alternatives list, muscle guessing, and the pop-up panel |
| `swaps.css` | Two small style rules |
| `swaps.test.js` | Tests: `node addons/machine-busy-swap/swaps.test.js` |
| `INSTALL.md` | This guide |

## Install (5 steps)

### 1. Copy the files
From the project root (`progression-coach/`):
```bash
cp addons/machine-busy-swap/swaps.js ./swaps.js
cat addons/machine-busy-swap/swaps.css >> styles.css
```

### 2. Load the script in `index.html`
Add this line **above** `<script src="app.js"></script>`:
```html
<script src="swaps.js"></script>
```

### 3. Cache it for offline use in `sw.js`
Add `'swaps.js'` to the `FILES` list, and bump the version:
```js
const CACHE = 'progression-coach-v1.1.0';
const FILES = ['./', 'index.html', 'styles.css', 'progression.js', 'swaps.js', 'app.js',
  'manifest.webmanifest', 'icon.svg'];
```

### 4. Add the button and handler in `app.js`
a) In `renderToday`, find the line with the **Log session** button:
```js
h('button', { class: 'btn small', onclick: () => show('log', ex.id) }, 'Log session')));
```
Replace it with:
```js
h('div', { class: 'row' },
  h('button', { class: 'btn small', onclick: () => show('log', ex.id) }, 'Log session'),
  window.SwapFeature ? h('button', { class: 'btn secondary small',
    onclick: (ev) => openSwap(ex, ev.currentTarget.closest('.card')) }, 'Busy?') : null)));
```
(The line still ends with three closing brackets, same as the original: they close the row, the card and `root.append`.)

b) Add this function right after `renderToday` (before `addStarter`):
```js
function openSwap(ex, card) {
  const existing = card.querySelector('.swap-slot');
  if (existing) { existing.remove(); return; }
  const slot = h('div', { class: 'swap-slot' });
  card.append(slot);
  window.SwapFeature.render(slot, {
    exercise: ex, exercises: state.exercises, h: h,
    close: () => slot.remove(),
    onLog: (id) => show('log', id),
    onAdd: (fields) => {
      const id = uid();
      state.exercises.push(Object.assign({ id: id }, fields));
      return save() ? id : null;
    }
  });
}
```

### 5. Test, document, publish
1. `node --check app.js` and `node addons/machine-busy-swap/swaps.test.js`
2. `python3 -m http.server 8080`, then on Today tap **Busy?** on "Bench Press": you should see
   Dumbbell/Cable/Bodyweight chest options. Tap **Add and log** on one: it appears in Settings and opens in Log.
   Tap **Busy?** again to close. Try "Romanian Deadlift" (should say hamstrings) and a made-up exercise
   name (should ask for a muscle).
3. Add to `CHANGELOG.md`:
   ```
   ## [1.1.0] - YYYY-MM-DD
   ### Added
   - "Busy?" button on exercise cards suggesting same-muscle alternatives with different equipment.
   ```
4. Add a short section to `docs/USER_GUIDE.md`: "Machine taken? Tap **Busy?** on the exercise, pick an alternative."
5. Upload to your host (Stage 3 of the implementation guide). Testers get it the second time they open the app.

## Rolling back
Remove the `<script src="swaps.js">` line, and the `Busy?` button code. The `window.SwapFeature ? ... : null`
check means the app also keeps working if `swaps.js` fails to load.

## Customising
Add or rename exercises in the `SWAPS` list at the top of `swaps.js`: `['Exercise name', 'equipment']`.
Equipment is one of `barbell`, `dumbbell`, `machine`, `cable`, `bodyweight`. To teach it new name patterns for
guessing the muscle, add keywords to `RULES` (specific words go before general ones).

## Ideas for later (not built)
- Let users hide alternatives they dislike.
- Remember each person's favourite swap per exercise.
- Crowd-sourced "who's using this machine" needs a backend, so keep it for a later version.
