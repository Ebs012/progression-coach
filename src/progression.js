/*
 * Progression rules (pure functions, no DOM, no storage) so they can be unit tested.
 *
 * Method: "double progression" + set building.
 *   1. Work inside a rep range (e.g. 8-12) at a fixed weight.
 *   2. Add reps each session until every set hits the top of the range.
 *   3. Then add weight and drop back to the bottom of the range.
 *   4. If you are below your target number of sets, add a set first.
 *   5. Two failed sessions in a row at the same weight => deload 10%.
 */
(function (root) {
  'use strict';

  function roundTo(n, step) {
    const r = Math.round(n / step) * step;
    return Math.round(r * 1000) / 1000;
  }

  function min(a) { return Math.min.apply(null, a); }
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }

  // Epley estimated one-rep max for the best set of a session.
  function estimate1RM(log) {
    let best = 0;
    log.sets.forEach(function (reps) {
      const e = log.weight * (1 + reps / 30);
      if (e > best) best = e;
    });
    return Math.round(best * 10) / 10;
  }

  function belowRange(log, ex) {
    return min(log.sets) < ex.repMin;
  }

  /*
   * ex:   { repMin, repMax, targetSets, increment }
   * logs: this exercise's logs, oldest first. Each: { weight, sets:[reps,...] }
   * Returns { status, message, plateau, next:{weight,sets,reps}|null }
   * status: new | increase_weight | add_set | add_reps | repeat | deload
   */
  function suggest(ex, logs) {
    if (!logs.length) {
      return { status: 'new', plateau: false, next: null,
        message: 'No sessions yet. Log your first one.' };
    }
    const last = logs[logs.length - 1];
    const prev = logs.length > 1 ? logs[logs.length - 2] : null;
    const w = last.weight;
    const setsDone = last.sets.length;
    const lowest = min(last.sets);
    const allTop = lowest >= ex.repMax;
    const inRange = lowest >= ex.repMin;

    // Plateau: last 3 sessions, same weight, no improvement in total reps.
    let plateau = false;
    if (logs.length >= 3) {
      const t = logs.slice(-3);
      const sameWeight = t.every(function (l) { return l.weight === t[0].weight; });
      const volume = t.map(function (l) { return sum(l.sets); });
      plateau = sameWeight && volume[2] <= volume[0] && volume[1] <= volume[0] && !allTop;
    }

    // Two failed sessions in a row at the same weight => deload.
    if (prev && prev.weight === w && belowRange(prev, ex) && belowRange(last, ex)) {
      const dw = Math.max(0, roundTo(w * 0.9, ex.increment));
      return { status: 'deload', plateau: plateau,
        next: { weight: dw, sets: ex.targetSets, reps: ex.repMin },
        message: 'Two tough sessions in a row. Deload to ' + dw + ' and rebuild.' };
    }

    if (!inRange) {
      return { status: 'repeat', plateau: plateau,
        next: { weight: w, sets: Math.max(setsDone, ex.targetSets), reps: ex.repMin },
        message: 'Below the ' + ex.repMin + '-' + ex.repMax + ' rep range. Repeat ' + w +
          ' and aim for ' + ex.repMin + '+ reps on every set.' };
    }

    if (setsDone < ex.targetSets) {
      return { status: 'add_set', plateau: plateau,
        next: { weight: w, sets: setsDone + 1, reps: lowest },
        message: 'Add a set: ' + (setsDone + 1) + ' sets at ' + w + ' (target ' +
          ex.targetSets + ' sets).' };
    }

    if (allTop) {
      const nw = roundTo(w + ex.increment, ex.increment);
      return { status: 'increase_weight', plateau: false,
        next: { weight: nw, sets: setsDone, reps: ex.repMin },
        message: 'You hit ' + ex.repMax + ' reps on every set. Increase to ' + nw +
          ' and start again at ' + ex.repMin + ' reps.' };
    }

    const target = Math.min(ex.repMax, lowest + 1);
    return { status: 'add_reps', plateau: plateau,
      next: { weight: w, sets: setsDone, reps: target },
      message: 'Stay at ' + w + ' and aim for ' + target + ' reps on every set.' };
  }

  const api = { suggest: suggest, estimate1RM: estimate1RM, roundTo: roundTo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Progression = api;
})(typeof window !== 'undefined' ? window : globalThis);
