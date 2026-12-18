/*
 * ADD-ON (not active yet): "Machine busy? Swap it"
 * See INSTALL.md in this folder for the 4 steps that switch it on.
 *
 * Needs no database and no changes to saved data. It guesses the muscle group from the
 * exercise name, then suggests other exercises for that muscle, preferring a different
 * kind of equipment (so if the machine is taken, you get dumbbell/cable/bodyweight options).
 */
(function (root) {
  'use strict';

  // [name, equipment]. equipment: barbell | dumbbell | machine | cable | bodyweight
  const SWAPS = {
    chest: [['Barbell Bench Press', 'barbell'], ['Dumbbell Bench Press', 'dumbbell'], ['Incline Dumbbell Press', 'dumbbell'],
      ['Machine Chest Press', 'machine'], ['Cable Fly', 'cable'], ['Push-ups', 'bodyweight'], ['Dips', 'bodyweight']],
    back: [['Barbell Row', 'barbell'], ['One-Arm Dumbbell Row', 'dumbbell'], ['Lat Pulldown', 'machine'],
      ['Seated Cable Row', 'cable'], ['Pull-ups', 'bodyweight'], ['Chest-Supported Row', 'machine'], ['Inverted Row', 'bodyweight']],
    shoulders: [['Overhead Press', 'barbell'], ['Dumbbell Shoulder Press', 'dumbbell'], ['Machine Shoulder Press', 'machine'],
      ['Dumbbell Lateral Raise', 'dumbbell'], ['Cable Lateral Raise', 'cable'], ['Pike Push-ups', 'bodyweight'], ['Face Pull', 'cable']],
    quads: [['Barbell Squat', 'barbell'], ['Goblet Squat', 'dumbbell'], ['Leg Press', 'machine'], ['Bulgarian Split Squat', 'dumbbell'],
      ['Walking Lunges', 'dumbbell'], ['Leg Extension', 'machine'], ['Bodyweight Squat', 'bodyweight']],
    hamstrings: [['Romanian Deadlift', 'barbell'], ['Dumbbell Romanian Deadlift', 'dumbbell'], ['Lying Leg Curl', 'machine'],
      ['Seated Leg Curl', 'machine'], ['Hip Thrust', 'barbell'], ['Glute Bridge', 'bodyweight'], ['Cable Pull-Through', 'cable']],
    biceps: [['Barbell Curl', 'barbell'], ['Dumbbell Curl', 'dumbbell'], ['Hammer Curl', 'dumbbell'], ['Cable Curl', 'cable'],
      ['Machine Preacher Curl', 'machine'], ['Chin-ups', 'bodyweight']],
    triceps: [['Close-Grip Bench Press', 'barbell'], ['Dumbbell Overhead Extension', 'dumbbell'], ['Cable Pushdown', 'cable'],
      ['Skull Crushers', 'barbell'], ['Machine Dip', 'machine'], ['Bench Dips', 'bodyweight'], ['Diamond Push-ups', 'bodyweight']],
    core: [['Plank', 'bodyweight'], ['Hanging Knee Raise', 'bodyweight'], ['Cable Crunch', 'cable'], ['Ab Wheel Rollout', 'bodyweight'],
      ['Dead Bug', 'bodyweight'], ['Machine Crunch', 'machine']],
    calves: [['Standing Calf Raise', 'machine'], ['Seated Calf Raise', 'machine'], ['Dumbbell Calf Raise', 'dumbbell'],
      ['Single-Leg Bodyweight Calf Raise', 'bodyweight']]
  };

  // Checked in order, first match wins. Specific terms come before general ones.
  const RULES = [
    ['hamstrings', ['romanian', 'rdl', 'leg curl', 'hamstring', 'hip thrust', 'glute', 'good morning']],
    ['calves', ['calf', 'calves']],
    ['quads', ['squat', 'leg press', 'lunge', 'leg extension', 'hack', 'quad', 'split squat']],
    ['triceps', ['tricep', 'pushdown', 'skull', 'close-grip', 'close grip', 'dip', 'extension']],
    ['biceps', ['bicep', 'curl', 'chin-up', 'chin up', 'preacher']],
    ['shoulders', ['overhead', 'shoulder', 'lateral raise', 'military', 'face pull', 'rear delt', 'arnold']],
    ['back', ['row', 'pulldown', 'pull-down', 'pull-up', 'pull up', 'pullup', 'lat ', 'deadlift', 'shrug']],
    ['chest', ['bench', 'chest', 'fly', 'flye', 'push-up', 'push up', 'pushup', 'pec']],
    ['core', ['plank', 'crunch', 'sit-up', 'sit up', 'abs', 'ab ', 'rollout', 'leg raise', 'core']]
  ];

  function guessMuscle(name) {
    const n = (String(name || '').toLowerCase() + ' ');
    for (let i = 0; i < RULES.length; i++) {
      if (RULES[i][1].some((k) => n.indexOf(k) !== -1)) return RULES[i][0];
    }
    return null;
  }

  function equipmentOf(name) {
    const n = String(name || '').toLowerCase();
    if (/machine|leg press|pulldown|leg curl|leg extension|smith/.test(n)) return 'machine';
    if (/cable|pushdown|face pull/.test(n)) return 'cable';
    if (/dumbbell|goblet/.test(n)) return 'dumbbell';
    if (/push-up|pull-up|chin-up|plank|dip|bodyweight/.test(n)) return 'bodyweight';
    if (/barbell|bench press|squat|deadlift|overhead press|row/.test(n)) return 'barbell';
    return null;
  }

  // Returns up to `limit` alternatives for the exercise name.
  // Different equipment from the busy exercise is listed first.
  function alternatives(name, muscleOverride, limit) {
    const muscle = muscleOverride || guessMuscle(name);
    if (!muscle || !SWAPS[muscle]) return { muscle: null, options: [] };
    const busyEquip = equipmentOf(name);
    const lower = String(name).toLowerCase();
    const pool = SWAPS[muscle].filter((o) => o[0].toLowerCase() !== lower);
    const different = pool.filter((o) => o[1] !== busyEquip);
    const same = pool.filter((o) => o[1] === busyEquip);
    return {
      muscle: muscle,
      options: different.concat(same).slice(0, limit || 5).map((o) => ({ name: o[0], equipment: o[1] }))
    };
  }

  /* ---------- UI (browser only) ---------- */
  // opts: { exercise, exercises, h, onLog(exerciseId), onAdd(newExerciseFields) -> exerciseId, close() }
  // `h` is the app's safe DOM builder; text only ever goes in as text nodes.
  function render(container, opts) {
    const h = opts.h;
    container.replaceChildren();
    const ex = opts.exercise;
    const guess = guessMuscle(ex.name);
    const wrap = h('div', { class: 'card swap' });
    container.append(wrap);

    function draw(muscle) {
      wrap.replaceChildren();
      const res = alternatives(ex.name, muscle, 6);
      wrap.append(h('div', { class: 'row between' }, h('h3', {}, ex.name + ' busy?'),
        h('button', { class: 'btn secondary small', onclick: opts.close }, 'Close')));

      const pick = h('select', { 'aria-label': 'Muscle group', onchange: () => draw(pick.value) },
        Object.keys(SWAPS).map((m) => h('option', { value: m, selected: m === res.muscle }, m)));
      if (!res.muscle) wrap.append(h('p', { class: 'muted' }, 'Not sure what muscle this works. Pick one:'), pick);
      else wrap.append(h('p', { class: 'muted' }, 'Same muscle (' + res.muscle + '), different equipment first:'));

      res.options.forEach((o) => {
        const mine = opts.exercises.find((e) => e.name.toLowerCase() === o.name.toLowerCase());
        wrap.append(h('div', { class: 'row between swap-row' },
          h('div', {}, h('strong', {}, o.name), h('div', { class: 'muted' }, o.equipment + (mine ? ' - in your list' : ''))),
          h('button', { class: 'btn small', onclick: () => {
            const id = mine ? mine.id : opts.onAdd({
              name: o.name, routine: ex.routine, repMin: ex.repMin, repMax: ex.repMax,
              targetSets: ex.targetSets, increment: ex.increment });
            if (id) opts.onLog(id);
          } }, mine ? 'Log this' : 'Add and log')));
      });
      if (res.muscle) wrap.append(h('p', { class: 'muted' }, 'Wrong muscle? Change it:'), pick);
    }
    draw(guess);
  }

  const api = { SWAPS: SWAPS, guessMuscle: guessMuscle, equipmentOf: equipmentOf, alternatives: alternatives, render: render };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SwapFeature = api;
})(typeof window !== 'undefined' ? window : globalThis);
