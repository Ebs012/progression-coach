(function () {
  'use strict';

  const KEY = 'pc.v1';
  const P = window.Progression;
  const RoutineSessions = window.RoutineSessions;
  const $ = (s) => document.querySelector(s);

  /* ---------- helpers ---------- */
  // Build DOM safely: all text goes through text nodes, never innerHTML.
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    Object.keys(props || {}).forEach((k) => {
      const v = props[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    kids.flat().forEach((c) => {
      if (c == null || c === false) return;
      el.append(c.nodeType ? c : document.createTextNode(String(c)));
    });
    return el;
  }
  const uid = () => (crypto.randomUUID ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const num = (v, lo, hi, def) => { const n = Number(v); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
  const str = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function ago(iso) {
    const days = Math.floor((Date.now() - new Date(iso)) / 86400000);
    return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days + ' days ago';
  }
  const fmtDate = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  function localInputValue(d) {
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  const REST_DURATIONS = [30, 45, 60, 90, 120, 180];
  const SESSION_DURATIONS = [30, 45, 60, 90, 120];
  const SESSION_SNOOZE_SECONDS = 5 * 60;
  const CORE_STARTERS = [
    { name: 'Cable Crunch', routine: 'Abs', repMin: 10, repMax: 15, targetSets: 3, increment: 2.5 },
    { name: 'Machine Crunch', routine: 'Abs', repMin: 10, repMax: 15, targetSets: 3, increment: 2.5 }
  ];
  const restTimer = { duration: 90, remaining: 90, endsAt: 0, running: false, interval: null, update: null };
  const routineTimers = new Map();
  let alarmAudioContext = null;
  let activeWorkout = null;
  function restSecondsLeft() {
    return restTimer.running
      ? Math.max(0, Math.ceil((restTimer.endsAt - Date.now()) / 1000))
      : restTimer.remaining;
  }
  function formatRestTime(seconds) {
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }
  function updateRestTimer() {
    if (restTimer.running) {
      restTimer.remaining = restSecondsLeft();
      if (restTimer.remaining === 0) {
        restTimer.running = false;
        clearInterval(restTimer.interval);
        restTimer.interval = null;
        if (activeWorkout) activeWorkout.resting = false;
        toast('Rest timer complete.');
      }
    }
    if (restTimer.update) restTimer.update();
    if (activeWorkout && activeWorkout.update) activeWorkout.update();
  }
  function startRestTimer() {
    if (restTimer.running) return;
    if (restTimer.remaining === 0) restTimer.remaining = restTimer.duration;
    restTimer.endsAt = Date.now() + restTimer.remaining * 1000;
    restTimer.running = true;
    restTimer.interval = setInterval(updateRestTimer, 250);
    updateRestTimer();
  }
  function pauseRestTimer() {
    if (!restTimer.running) return;
    restTimer.remaining = restSecondsLeft();
    restTimer.running = false;
    clearInterval(restTimer.interval);
    restTimer.interval = null;
    updateRestTimer();
  }
  function resetRestTimer() {
    restTimer.running = false;
    clearInterval(restTimer.interval);
    restTimer.interval = null;
    restTimer.remaining = restTimer.duration;
    updateRestTimer();
  }

  function getRoutineTimer(routine) {
    if (!routineTimers.has(routine)) {
      const duration = 60 * 60;
      routineTimers.set(routine, {
        duration, remaining: duration, endsAt: 0, running: false, alarm: false,
        sessionId: null, startedAt: null, interval: null, update: null
      });
    }
    return routineTimers.get(routine);
  }

  function routineSecondsLeft(timer) {
    return timer.running ? Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000)) : timer.remaining;
  }

  function formatTimer(seconds) {
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }

  function formatElapsed(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;
    return [hours ? hours + 'h' : '', minutes ? minutes + 'm' : '',
      !hours && !minutes ? remainingSeconds + 's' : ''].filter(Boolean).join(' ');
  }

  function playRoutineAlarm(routine) {
    if (navigator.vibrate) {
      try { navigator.vibrate([250, 120, 250, 120, 500]); }
      catch (error) { console.error('Unable to vibrate for the routine timer.', error); }
    }
    if (state.timerAlertMode === 'sound-vibration' && alarmAudioContext && alarmAudioContext.state === 'running') {
      try {
        [0, 0.35, 0.7].forEach((delay) => {
          const oscillator = alarmAudioContext.createOscillator();
          const gain = alarmAudioContext.createGain();
          oscillator.frequency.value = 880;
          gain.gain.setValueAtTime(0.0001, alarmAudioContext.currentTime + delay);
          gain.gain.exponentialRampToValueAtTime(0.16, alarmAudioContext.currentTime + delay + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, alarmAudioContext.currentTime + delay + 0.22);
          oscillator.connect(gain);
          gain.connect(alarmAudioContext.destination);
          oscillator.start(alarmAudioContext.currentTime + delay);
          oscillator.stop(alarmAudioContext.currentTime + delay + 0.24);
        });
      } catch (error) {
        console.error('Unable to play the routine timer alarm.', error);
      }
    }
    if (state.timerAlertMode === 'sound-vibration' &&
        state.notify && 'Notification' in window && Notification.permission === 'granted') {
      const title = routine + ' timer finished';
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then((registration) =>
          registration.showNotification(title, { body: 'Your planned session time is up.', icon: 'assets/icon.svg' })
        ).catch((error) => console.error('Unable to show the timer notification.', error));
      } else {
        try { new Notification(title, { body: 'Your planned session time is up.' }); }
        catch (error) { console.error('Unable to show the timer notification.', error); }
      }
    }
  }

  function saveRoutineSession(timer, routine, endedAt) {
    if (!timer.sessionId || timer.startedAt == null) return true;
    RoutineSessions.complete(state.routineSessions, {
      id: timer.sessionId, routine, startedAt: timer.startedAt, endedAt
    });
    const saved = save();
    if (saved && !$('#view-history').hidden) renderHistory();
    return saved;
  }

  function updateRoutineTimer(routine) {
    const timer = getRoutineTimer(routine);
    if (timer.running) {
      timer.remaining = routineSecondsLeft(timer);
      if (timer.remaining === 0) {
        timer.running = false;
        timer.alarm = true;
        clearInterval(timer.interval);
        timer.interval = null;
        const saved = saveRoutineSession(timer, routine, timer.endsAt);
        toast(saved ? routine + ' timer finished.' :
          routine + ' timer finished, but its history could not be saved.');
        playRoutineAlarm(routine);
      }
    }
    if (timer.update) timer.update();
  }

  function startRoutineTimer(routine, duration) {
    const timer = getRoutineTimer(routine);
    if (!timer.sessionId) {
      timer.sessionId = uid();
      timer.startedAt = Date.now();
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio) {
      try {
        if (!alarmAudioContext || alarmAudioContext.state === 'closed') alarmAudioContext = new Audio();
        if (alarmAudioContext.state === 'suspended') {
          alarmAudioContext.resume().catch((error) => console.error('Unable to enable timer audio.', error));
        }
      } catch (error) {
        console.error('Unable to enable timer audio.', error);
      }
    }
    if (timer.interval) clearInterval(timer.interval);
    if (duration) {
      timer.duration = duration * 60;
      timer.remaining = timer.duration;
    } else if (timer.remaining <= 0) {
      timer.remaining = timer.duration;
    }
    timer.alarm = false;
    timer.endsAt = Date.now() + timer.remaining * 1000;
    timer.running = true;
    timer.interval = setInterval(() => updateRoutineTimer(routine), 250);
    updateRoutineTimer(routine);
  }

  function pauseRoutineTimer(routine) {
    const timer = getRoutineTimer(routine);
    if (!timer.running) return;
    timer.remaining = routineSecondsLeft(timer);
    timer.running = false;
    clearInterval(timer.interval);
    timer.interval = null;
    updateRoutineTimer(routine);
  }

  function snoozeRoutineTimer(routine) {
    const timer = getRoutineTimer(routine);
    timer.remaining = SESSION_SNOOZE_SECONDS;
    startRoutineTimer(routine);
  }

  function stopRoutineTimer(routine) {
    const timer = getRoutineTimer(routine);
    saveRoutineSession(timer, routine, Date.now());
    clearInterval(timer.interval);
    timer.interval = null;
    timer.running = false;
    timer.alarm = false;
    timer.remaining = timer.duration;
    timer.sessionId = null;
    timer.startedAt = null;
    updateRoutineTimer(routine);
  }

  function clearRoutineTimers() {
    routineTimers.forEach((timer) => clearInterval(timer.interval));
    routineTimers.clear();
  }

  /* ---------- storage ---------- */
  const emptyState = () => ({
    v: 1, unit: 'kg', theme: 'system', notify: false, timerAlertMode: 'sound-vibration',
    lastNotified: '', exercises: [], logs: [], routineSessions: [], plans: Object.create(null)
  });

  // Validates and cleans data from localStorage or an imported file.
  function sanitize(d) {
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('Not a valid backup file.');
    const s = emptyState();
    s.unit = d.unit === 'lb' ? 'lb' : 'kg';
    s.theme = d.theme === 'light' || d.theme === 'dark' ? d.theme : 'system';
    s.notify = d.notify === true;
    s.timerAlertMode = d.timerAlertMode === 'vibration-only' ? 'vibration-only' : 'sound-vibration';
    s.lastNotified = str(d.lastNotified, 10);
    s.routineSessions = RoutineSessions.sanitize(d.routineSessions);
    const ids = new Set();
    (Array.isArray(d.exercises) ? d.exercises : []).slice(0, 200).forEach((e) => {
      if (!e || typeof e !== 'object') return;
      const id = str(e.id, 64), name = str(e.name, 60);
      if (!id || !name || ids.has(id)) return;
      const repMin = Math.round(num(e.repMin, 1, 100, 8));
      ids.add(id);
      s.exercises.push({
        id, name, routine: str(e.routine, 40) || 'General', repMin,
        repMax: Math.round(num(e.repMax, repMin, 100, Math.max(repMin, 12))),
        targetSets: Math.round(num(e.targetSets, 1, 20, 3)),
        increment: num(e.increment, 0.25, 100, 2.5)
      });
    });
    (Array.isArray(d.logs) ? d.logs : []).slice(0, 20000).forEach((l) => {
      if (!l || typeof l !== 'object' || !ids.has(l.exerciseId)) return;
      const t = new Date(l.ts);
      if (isNaN(t)) return;
      const sets = (Array.isArray(l.sets) ? l.sets : []).slice(0, 20)
        .map((r) => Math.round(num(r, 0, 200, NaN))).filter((r) => !isNaN(r));
      if (!sets.length) return;
      s.logs.push({ id: str(l.id, 64) || uid(), exerciseId: l.exerciseId, ts: t.toISOString(),
        weight: num(l.weight, 0, 2000, 0), sets });
    });
    s.logs.sort((a, b) => a.ts.localeCompare(b.ts));
    if (d.plans && typeof d.plans === 'object' && !Array.isArray(d.plans)) {
      Object.keys(d.plans).slice(0, 100).forEach((routineName) => {
        const routine = str(routineName, 40);
        if (!routine || !Array.isArray(d.plans[routineName])) return;
        const seen = new Set();
        s.plans[routine] = d.plans[routineName].slice(0, 200).reduce((plan, item) => {
          if (!item || typeof item !== 'object' || seen.has(item.exerciseId)) return plan;
          const exercise = s.exercises.find((candidate) => candidate.id === item.exerciseId);
          if (!exercise || exercise.routine !== routine) return plan;
          const weight = item.weight === null ? null : num(item.weight, 0, 2000, NaN);
          if (weight === null || isFinite(weight)) {
            seen.add(item.exerciseId);
            plan.push({
              exerciseId: exercise.id,
              weight,
              sets: Math.round(num(item.sets, 1, 20, exercise.targetSets)),
              reps: Math.round(num(item.reps, 0, 200, exercise.repMin))
            });
          }
          return plan;
        }, []);
        if (!s.plans[routine].length) delete s.plans[routine];
      });
    }
    return s;
  }

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { /* storage blocked */ }
    if (!raw) return emptyState();
    try { return sanitize(JSON.parse(raw)); } catch (e) {
      try { localStorage.setItem(KEY + '.corrupt', raw); } catch (e2) { /* ignore */ }
      return emptyState();
    }
  }

  let state = load();
  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
  }
  applyTheme();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) {
      toast('Could not save. Storage is full or blocked (private mode?).');
      return false;
    }
  }

  const logsFor = (id) => state.logs.filter((l) => l.exerciseId === id);
  const exById = (id) => state.exercises.find((e) => e.id === id);
  const suggestFor = (ex) => P.suggest(ex, logsFor(ex.id));

  /* ---------- navigation ---------- */
  const VIEWS = { today: renderToday, log: renderLog, history: renderHistory, progress: renderProgress, settings: renderSettings, help: renderHelp };
  function show(view, arg) {
    Object.keys(VIEWS).forEach((v) => { $('#view-' + v).hidden = v !== view; });
    document.querySelectorAll('.tabs button').forEach((b) => {
      if (b.dataset.view === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    VIEWS[view](arg);
    window.scrollTo(0, 0);
  }

  /* ---------- Today ---------- */
  const BADGE = { new: 'New', increase_weight: 'Add weight', add_set: 'Add a set', add_reps: 'Add reps', repeat: 'Repeat', deload: 'Deload' };
  const expandedRoutines = new Set();

  function readyList() {
    return state.exercises.filter((e) => {
      const s = suggestFor(e).status;
      return s === 'increase_weight' || s === 'add_set';
    });
  }

  function renderToday() {
    const root = $('#view-today');
    root.replaceChildren();
    if (!state.exercises.length) {
      root.append(h('div', { class: 'card' },
        h('h3', {}, 'Welcome to Progression Coach'),
        h('p', { class: 'muted' }, 'A private workout tracker that helps you decide when to add weight, reps, or sets.'),
        h('div', { class: 'welcome-steps' },
          h('div', { class: 'welcome-step' },
            h('strong', {}, '1. Add exercises'),
            h('p', {}, 'Start with the sample exercises or add the ones you train.')),
          h('div', { class: 'welcome-step' },
            h('strong', {}, '2. Track a workout'),
            h('p', {}, 'Quick log after training, or start a live workout to log sets with a rest timer.')),
          h('div', { class: 'welcome-step' },
            h('strong', {}, '3. Plan your routine'),
            h('p', {}, 'Set targets in advance, then follow the exercise order while you train.')),
          h('div', { class: 'welcome-step' },
            h('strong', {}, '4. Follow your progress'),
            h('p', {}, 'Today, History, and Progress help you see how you are doing.'))),
        h('p', { class: 'muted welcome-privacy' }, 'No account needed. Your workout data stays on this device. Tap ? Help anytime for details.'),
        h('p', { class: 'muted welcome-install' }, 'Phone tip: Add Progression Coach to your Home Screen for quicker access. This is optional.'),
        h('div', { class: 'row' },
          h('button', { class: 'btn', onclick: addStarter }, 'Add starter exercises'),
          h('button', { class: 'btn secondary', onclick: () => show('settings', true) }, 'Add my own'))));
      return;
    }
    const ready = readyList();
    if (ready.length) {
      root.append(h('div', { class: 'banner' }, ready.length + (ready.length === 1 ? ' exercise is' : ' exercises are') + ' ready to progress!'));
    }
    root.append(h('p', { class: 'muted' }, 'Expand a routine to view exercises, plan a session, or start its timer.'));
    const groups = Object.create(null);
    state.exercises.forEach((e) => { (groups[e.routine] = groups[e.routine] || []).push(e); });
    Object.keys(groups).sort().forEach((routine, index) => {
      const planId = 'routine-plan-' + index;
      const planSlot = h('div', { id: planId, hidden: true });
      const planButton = h('button', { class: 'btn secondary small', type: 'button',
        'aria-expanded': 'false', 'aria-controls': planId, onclick: () => {
          const opening = planSlot.hidden;
          planSlot.hidden = !opening;
          planButton.setAttribute('aria-expanded', String(opening));
          if (opening) renderRoutinePlan(routine, groups[routine], planSlot);
          else planSlot.replaceChildren();
        } }, 'Plan session');
      const body = h('div', { class: 'routine-body' },
        h('div', { class: 'row between routine-heading' }, planButton),
        routineTimerControl(routine),
        planSlot);
      const section = h('details', {
        class: 'routine-section routine-tone-' + (index % 4),
        open: expandedRoutines.has(routine),
        ontoggle: (ev) => {
          if (ev.currentTarget.open) expandedRoutines.add(routine);
          else expandedRoutines.delete(routine);
        }
      },
      h('summary', { class: 'routine-summary' },
        h('span', { class: 'routine-summary-heading', role: 'heading', 'aria-level': '2' }, routine),
        h('span', { class: 'routine-count muted' }, groups[routine].length + (groups[routine].length === 1 ? ' exercise' : ' exercises'))),
      body);
      groups[routine].forEach((ex) => {
        const sg = suggestFor(ex);
        const logs = logsFor(ex.id), last = logs[logs.length - 1];
        body.append(h('div', { class: 'card routine-exercise' },
          h('div', { class: 'row between' },
            h('h3', {}, ex.name),
            h('span', {},
              h('span', { class: 'badge ' + sg.status }, BADGE[sg.status]),
              sg.plateau ? ' ' : null,
              sg.plateau ? h('span', { class: 'badge plateau' }, 'Plateau') : null)),
          last ? h('div', { class: 'muted' }, 'Last: ' + last.weight + ' ' + state.unit + ' x ' + last.sets.join('/') + ' (' + ago(last.ts) + ')') : null,
          h('div', { class: 'suggest' }, sg.message,
            sg.plateau ? ' Stuck for 3 sessions: try a small deload or change the rep range.' : ''),
          h('div', { class: 'row' },
            h('button', { class: 'btn small', onclick: () => show('log', ex.id) }, 'Log session'),
            h('button', { class: 'btn secondary small',
              onclick: (ev) => openSwap(ex, ev.currentTarget.closest('.card')) }, 'Busy?'))));
      });
      root.append(section);
    });
  }

  function renderRoutinePlan(routine, exercises, slot) {
    const savedPlan = state.plans[routine] || [];
    const items = exercises.map((ex) => {
      const advice = suggestFor(ex);
      const target = advice.next || { weight: null, sets: ex.targetSets, reps: ex.repMin };
      const saved = savedPlan.find((item) => item.exerciseId === ex.id);
      return {
        exercise: ex,
        advice,
        target: saved || { exerciseId: ex.id, weight: target.weight, sets: target.sets, reps: target.reps }
      };
    });
    const fields = [];
    const list = h('ol', { class: 'routine-plan-list' }, items.map(({ exercise, advice, target }) => {
      const weight = h('input', { type: 'number', inputmode: 'decimal', min: '0', max: '2000', step: '0.25',
        required: true, 'aria-label': exercise.name + ' weight (' + state.unit + ')',
        placeholder: target.weight === null ? 'Set starting weight' : '', value: target.weight ?? '' });
      const sets = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: '20', step: '1',
        required: true, 'aria-label': exercise.name + ' sets', value: target.sets });
      const reps = h('input', { type: 'number', inputmode: 'numeric', min: '0', max: '200', step: '1',
        required: true, 'aria-label': exercise.name + ' reps per set', value: target.reps });
      fields.push({ exercise, weight, sets, reps });
      return h('li', { class: 'routine-plan-item' },
        h('strong', {}, exercise.name),
        h('p', { class: 'muted' }, advice.message),
        h('div', { class: 'row routine-plan-fields' },
          h('div', { class: 'grow' }, h('label', {}, 'Weight (' + state.unit + ')'), weight),
          h('div', { class: 'grow' }, h('label', {}, 'Sets'), sets),
          h('div', { class: 'grow' }, h('label', {}, 'Reps per set'), reps)));
    }));
    function collectPlan() {
      return fields.map(({ exercise, weight, sets, reps }) => ({
        exerciseId: exercise.id,
        weight: weight.value === '' ? null : Number(weight.value),
        sets: Number(sets.value),
        reps: Number(reps.value)
      }));
    }
    function savePlan() {
      const plan = collectPlan();
      const invalid = plan.some((item) => item.weight === null || !isFinite(item.weight) ||
        item.weight < 0 || item.weight > 2000 || !Number.isInteger(item.sets) ||
        item.sets < 1 || item.sets > 20 || !Number.isInteger(item.reps) ||
        item.reps < 0 || item.reps > 200);
      if (invalid) {
        toast('Enter a valid weight, set count, and reps for each exercise.');
        return null;
      }
      const previous = state.plans[routine];
      state.plans[routine] = plan;
      if (!save()) {
        if (previous) state.plans[routine] = previous;
        else delete state.plans[routine];
        return null;
      }
      return plan;
    }
    const startButton = h('button', { class: 'btn', type: 'button', onclick: () => {
      if (activeWorkout) {
        toast('Finish or cancel the current workout before starting a routine.');
        return;
      }
      const plan = savePlan();
      if (!plan) return;
      startRoutineTimer(routine);
      startPlannedRoutine(routine, plan);
    } }, 'Start planned session');
    const saveButton = h('button', { class: 'btn secondary', type: 'button', onclick: () => {
      if (savePlan()) toast('Routine plan saved.');
    } }, 'Save plan');
    const card = h('div', { class: 'card routine-plan' },
      h('h3', {}, routine + ' session plan'),
      h('p', { class: 'muted' }, 'Set your targets before training. Exercises run in this order; your saved targets appear next time.'),
      list,
      h('div', { class: 'row' }, saveButton, startButton));
    slot.replaceChildren(card);
  }

  function routineTimerControl(routine) {
    const timer = getRoutineTimer(routine);
    const duration = h('select', { 'aria-label': routine + ' session timer duration', onchange: () => {
      if (timer.running || timer.alarm) return;
      timer.duration = Number(duration.value) * 60;
      timer.remaining = timer.duration;
      updateRoutineTimer(routine);
    } }, SESSION_DURATIONS.map((minutes) =>
      h('option', { value: minutes, selected: timer.duration === minutes * 60 }, minutes + ' min')));
    const display = h('output', { class: 'session-timer-display', 'aria-label': routine + ' time remaining',
      'aria-live': 'off' }, formatTimer(routineSecondsLeft(timer)));
    const status = h('span', { class: 'muted session-timer-status', 'aria-live': 'polite' });
    const start = h('button', { class: 'btn small', type: 'button', onclick: () =>
      startRoutineTimer(routine, Number(duration.value)) }, 'Start timer');
    const pause = h('button', { class: 'btn secondary small', type: 'button',
      onclick: () => pauseRoutineTimer(routine) }, 'Pause');
    const resume = h('button', { class: 'btn secondary small', type: 'button',
      onclick: () => startRoutineTimer(routine) }, 'Resume');
    const snooze = h('button', { class: 'btn small', type: 'button',
      onclick: () => snoozeRoutineTimer(routine) }, 'Snooze 5 min');
    const stop = h('button', { class: 'btn danger small', type: 'button',
      onclick: () => stopRoutineTimer(routine) }, 'Stop');
    timer.update = () => {
      display.textContent = formatTimer(routineSecondsLeft(timer));
      status.textContent = timer.alarm ? 'Time is up' :
        timer.running ? 'Session timer running' :
          timer.remaining < timer.duration ? 'Timer paused' : 'Set a timer for this routine';
      duration.disabled = timer.running || timer.alarm;
      start.hidden = timer.running || timer.alarm || timer.remaining < timer.duration;
      pause.hidden = !timer.running;
      resume.hidden = timer.running || timer.alarm || timer.remaining >= timer.duration;
      snooze.hidden = !timer.alarm;
      stop.hidden = !timer.running && !timer.alarm && timer.remaining >= timer.duration;
    };
    timer.update();
    return h('div', { class: 'routine-timer' },
      h('div', { class: 'row between' },
        h('strong', {}, 'Session timer'),
        display),
      h('div', { class: 'row routine-timer-controls' }, duration, start, pause, resume, snooze, stop),
      status,
      h('p', { class: 'muted timer-note' }, 'Keep the app open for the most reliable alarm.'));
  }

  function startPlannedRoutine(routine, plan) {
    if (!plan.length) {
      toast('Add at least one exercise to this routine before starting.');
      return;
    }
    const first = plan[0];
    activeWorkout = {
      exerciseId: first.exerciseId, ts: new Date().toISOString(), weight: first.weight,
      plannedSets: first.sets, plannedReps: first.reps, sets: [], pendingReps: '', resting: false, update: null,
      routineSession: { routine, items: plan, index: 0 }
    };
    restTimer.remaining = restTimer.duration;
    show('log', first.exerciseId);
    toast('Routine started. First up: ' + exById(first.exerciseId).name + '.');
  }

  function notifyNextExercise(exercise, routineSession) {
    const position = routineSession.index + 1;
    const message = 'Next up (' + position + ' of ' + routineSession.items.length + '): ' + exercise.name + '.';
    toast(message);
    if (state.notify && 'Notification' in window && Notification.permission === 'granted') {
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then((registration) =>
          registration.showNotification('Next exercise: ' + exercise.name, {
            body: routineSession.routine + ' session · ' + position + ' of ' + routineSession.items.length,
            icon: 'assets/icon.svg'
          })
        ).catch((error) => console.error('Unable to show the next-exercise notification.', error));
      } else {
        try { new Notification('Next exercise: ' + exercise.name); }
        catch (error) { console.error('Unable to show the next-exercise notification.', error); }
      }
    }
  }

  function renderHelp() {
    const root = $('#view-help');
    const sections = [
      h('div', { class: 'card' },
        h('h3', {}, 'How to use Progression Coach'),
        h('p', { class: 'muted' }, 'Your training data is stored on this device. No account or internet connection is needed to use the app.')),
      h('div', { class: 'card' },
        h('h3', {}, 'Add your own exercises or routines'),
        h('p', {}, 'At any time, open Settings and tap Add custom exercise to reveal the form. Enter an exercise name and Routine / day, set the rep range, target sets, and weight jump, then tap Add exercise. It is saved on this device and appears in Today and Workout.'),
        h('p', {}, 'The first-run Welcome screen also offers a balanced starter set across Push, Pull, Legs, and Abs.')),
      h('div', { class: 'card' },
        h('h3', {}, 'Plan a routine session'),
        h('p', {}, 'On Today, open Plan session beside a routine. Set the weight, sets, and reps for each exercise; targets are suggested from your latest logs and saved on this device. Start planned session to work through the exercises in order.')),
      h('div', { class: 'card' },
        h('h3', {}, 'Routine timer'),
        h('p', {}, 'Choose 30 to 120 minutes and start a timer beside any routine. Completed and stopped timers are saved in History; snoozing updates the same entry. The recorded duration includes pauses and snoozes. In Settings, choose sound plus vibration or vibration only. Keep the app open for the most reliable alert; mobile browsers may delay timers and alarms while the app is backgrounded or closed.')),
      h('div', { class: 'card' },
        h('h3', {}, 'Quick log or live workout?'),
        h('p', {}, h('strong', {}, 'Quick log'), ' is for after training: enter all set reps, then tap Save quick log.'),
        h('p', {}, h('strong', {}, 'Start workout'), ' is for training in real time: log reps after each set. The rest timer starts between sets; save when finished.')),
      h('div', { class: 'card' },
        h('h3', {}, "Today's advice"),
        h('ul', {},
          h('li', {}, h('strong', {}, 'Add weight / Add reps / Add a set'), ': follow the target shown for your next session.'),
          h('li', {}, h('strong', {}, 'Repeat'), ': stay at the same weight until all sets reach your rep range.'),
          h('li', {}, h('strong', {}, 'Deload'), ': reduce the weight and rebuild after repeated tough sessions.'),
          h('li', {}, h('strong', {}, 'Plateau'), ': progress has stalled; consider a small deload or adjusting your rep range.'))),
      h('div', { class: 'card' },
        h('h3', {}, 'Machine busy?'),
        h('p', {}, 'Tap Busy? on an exercise in Today to see alternatives for the same muscle, prioritizing different equipment.')),
      h('div', { class: 'card' },
        h('h3', {}, 'Settings, History, Progress, and backups'),
        h('p', {}, 'In Settings > Display mode, choose Light, Dark, or System default.'),
        h('p', {}, 'History lists workout logs and completed routine timer sessions; tap Edit to correct workout details or Delete to remove an entry. Progress charts estimated strength over time. In Settings, export a backup regularly before changing phones or clearing browser data.'))
    ];
    const search = h('input', { id: 'help-search', type: 'search', placeholder: 'Try “timer” or “backup”',
      autocomplete: 'off', 'aria-label': 'Search help topics' });
    const results = h('p', { class: 'muted', role: 'status', 'aria-live': 'polite' }, 'Search help topics by keyword.');
    const noResults = h('div', { class: 'card muted', hidden: true }, 'No help topics match your search.');
    search.addEventListener('input', () => {
      const query = search.value.trim().toLocaleLowerCase();
      let matchCount = 0;
      sections.forEach((section) => {
        const matches = !query || section.textContent.toLocaleLowerCase().includes(query);
        section.hidden = !matches;
        if (matches) matchCount++;
      });
      results.textContent = query
        ? matchCount + (matchCount === 1 ? ' help section found.' : ' help sections found.')
        : 'Search help topics by keyword.';
      noResults.hidden = !query || matchCount > 0;
    });
    root.replaceChildren(
      h('div', { class: 'card help-search' },
        h('label', { for: 'help-search' }, 'Search Help'),
        search,
        results),
      noResults,
      ...sections,
      h('div', { class: 'row' },
        h('button', { class: 'btn secondary', onclick: () => show('today') }, 'Back to Today')));
  }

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
        const exercise = Object.assign({ id: uid() }, fields);
        state.exercises.push(exercise);
        if (!save()) {
          state.exercises.pop();
          return null;
        }
        return exercise.id;
      }
    });
  }

  function makeStarterExercises() {
    const mk = (name, routine, repMin, repMax, targetSets, increment) =>
      ({ id: uid(), name, routine, repMin, repMax, targetSets, increment });
    return [
      mk('Bench Press', 'Push', 6, 10, 3, 2.5), mk('Overhead Press', 'Push', 6, 10, 3, 2.5),
      mk('Barbell Row', 'Pull', 8, 12, 3, 2.5), mk('Lat Pulldown', 'Pull', 8, 12, 3, 2.5),
      mk('Barbell Squat', 'Legs', 5, 8, 3, 5), mk('Romanian Deadlift', 'Legs', 8, 12, 3, 5),
      ...CORE_STARTERS.map((exercise) => Object.assign({ id: uid() }, exercise))
    ];
  }

  function addStarter() {
    const additions = makeStarterExercises();
    state.exercises.push(...additions);
    if (save()) {
      renderToday();
      toast('Starter exercises added. Edit them in Settings.');
    } else {
      state.exercises.splice(-additions.length, additions.length);
    }
  }

  /* ---------- Log ---------- */
  function skipRest() {
    if (!activeWorkout || !activeWorkout.resting) return;
    activeWorkout.resting = false;
    if (restTimer.running) pauseRestTimer();
    else updateRestTimer();
  }

  function restTimerControl() {
    const duration = h('select', { id: 'rest-duration', 'aria-label': 'Rest timer duration', onchange: () => {
      if (restTimer.running) return;
      restTimer.duration = Number(duration.value);
      restTimer.remaining = restTimer.duration;
      updateRestTimer();
    } }, REST_DURATIONS.map((seconds) =>
      h('option', { value: seconds, selected: seconds === restTimer.duration },
        seconds % 60 === 0
          ? (seconds / 60) + ' minute' + (seconds === 60 ? '' : 's')
          : seconds + ' seconds')));
    const display = h('output', { class: 'rest-timer-display', 'aria-label': 'Time remaining' },
      formatRestTime(restSecondsLeft()));
    const status = h('span', { class: 'muted', 'aria-live': 'polite' });
    const start = h('button', { class: 'btn small', type: 'button', onclick: startRestTimer }, 'Resume rest');
    const pause = h('button', { class: 'btn secondary small', type: 'button', onclick: pauseRestTimer }, 'Pause');
    const reset = h('button', { class: 'btn secondary small', type: 'button', onclick: resetRestTimer }, 'Reset');
    const skip = h('button', { class: 'btn secondary small', type: 'button', onclick: skipRest }, 'Skip rest');
    restTimer.update = () => {
      const seconds = restSecondsLeft();
      display.textContent = formatRestTime(seconds);
      status.textContent = activeWorkout.resting
        ? restTimer.running ? 'Resting before the next set' : 'Paused'
        : activeWorkout.sets.length >= activeWorkout.plannedSets ? 'All planned sets logged'
          : activeWorkout.sets.length ? 'Ready for the next set' : 'Timer starts after each set';
      duration.disabled = restTimer.running;
      start.hidden = !activeWorkout.resting || restTimer.running;
      pause.hidden = !restTimer.running;
      reset.hidden = !activeWorkout.resting;
      skip.hidden = !activeWorkout.resting;
    };
    restTimer.update();
    return h('section', { class: 'card rest-timer', 'aria-label': 'Rest timer' },
      h('div', { class: 'row between' }, h('h3', {}, 'Rest timer'), display),
      h('div', { class: 'row' },
        h('div', { class: 'grow' }, h('label', { for: 'rest-duration' }, 'Duration'), duration),
        start, pause, reset, skip),
      status);
  }

  function renderActiveWorkout(root) {
    const workout = activeWorkout;
    const ex = exById(workout.exerciseId);
    if (!ex) {
      if (workout.routineSession) stopRoutineTimer(workout.routineSession.routine);
      activeWorkout = null;
      restTimer.update = null;
      resetRestTimer();
      toast('This exercise was removed. The workout was cancelled.');
      renderLog();
      return;
    }

    const routineSession = workout.routineSession;
    const progress = h('p', { class: 'muted', 'aria-live': 'polite' });
    const repsInput = h('input', { id: 'active-reps', type: 'number', inputmode: 'numeric', min: '0', max: '200',
      'aria-label': 'Reps for set ' + (workout.sets.length + 1), value: workout.pendingReps || '' });
    const repsLabel = h('label', { for: 'active-reps' }, 'Reps completed for set ' + (workout.sets.length + 1));
    repsInput.addEventListener('input', () => { workout.pendingReps = repsInput.value; });
    const logSetButton = h('button', { class: 'btn', type: 'button' }, 'Log set');
    const undoButton = h('button', { class: 'btn secondary small', type: 'button', hidden: true }, 'Undo last set');
    const saveButton = h('button', { class: 'btn', type: 'button', hidden: true }, 'Save session');

    function updateWorkoutControls() {
      const complete = workout.sets.length >= workout.plannedSets;
      repsInput.disabled = workout.resting || complete;
      logSetButton.disabled = workout.resting || complete;
      logSetButton.textContent = workout.resting ? 'Resting' :
        complete ? 'All sets logged' : 'Log set ' + (workout.sets.length + 1);
      repsLabel.textContent = complete ? 'All planned sets logged' :
        'Reps completed for set ' + (workout.sets.length + 1);
      repsLabel.hidden = complete;
      repsInput.hidden = complete;
      progress.textContent = workout.resting ? 'Rest before your next set.' :
        complete ? 'All planned sets are complete. Save your session or undo the last set.' :
          'Ready for set ' + (workout.sets.length + 1) + ' of ' + workout.plannedSets + '.';
      undoButton.hidden = workout.sets.length === 0;
      saveButton.hidden = workout.sets.length === 0;
      saveButton.textContent = complete ? 'Save session' : 'Save logged sets';
    }
    workout.update = updateWorkoutControls;

    logSetButton.addEventListener('click', () => {
      if (workout.resting || workout.sets.length >= workout.plannedSets) return;
      const raw = repsInput.value;
      const reps = Number(raw);
      if (raw === '' || !Number.isInteger(reps) || reps < 0 || reps > 200) {
        toast('Enter a whole number of reps from 0 to 200.');
        return;
      }
      workout.sets.push(reps);
      workout.pendingReps = '';
      workout.resting = workout.sets.length < workout.plannedSets;
      restTimer.remaining = restTimer.duration;
      renderLog(workout.exerciseId);
      if (workout.resting) startRestTimer();
    });
    repsInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        logSetButton.click();
      }
    });

    undoButton.addEventListener('click', () => {
      workout.resting = false;
      if (restTimer.running) pauseRestTimer();
      workout.sets.pop();
      workout.pendingReps = '';
      restTimer.remaining = restTimer.duration;
      renderLog(workout.exerciseId);
    });

    saveButton.addEventListener('click', () => {
      if (!workout.sets.length) return;
      if (workout.pendingReps && !confirm('Save only completed sets? The current unlogged reps will be discarded.')) return;
      const logId = uid();
      state.logs.push({ id: logId, exerciseId: ex.id, ts: workout.ts, weight: workout.weight, sets: workout.sets.slice() });
      state.logs.sort((a, b) => a.ts.localeCompare(b.ts));
      if (!save()) {
        state.logs = state.logs.filter((log) => log.id !== logId);
        return;
      }
      const sg = suggestFor(ex);
      restTimer.update = null;
      resetRestTimer();
      if (routineSession && routineSession.index + 1 < routineSession.items.length) {
        routineSession.index += 1;
        const next = routineSession.items[routineSession.index];
        const nextExercise = exById(next.exerciseId);
        if (!nextExercise) {
          activeWorkout = null;
          stopRoutineTimer(routineSession.routine);
          toast('The next exercise was removed. Routine ended.');
          show('today');
          return;
        }
        activeWorkout = {
          exerciseId: next.exerciseId, ts: new Date().toISOString(), weight: next.weight,
          plannedSets: next.sets, plannedReps: next.reps, sets: [], pendingReps: '',
          resting: false, update: null, routineSession
        };
        show('log', next.exerciseId);
        notifyNextExercise(nextExercise, routineSession);
        return;
      }
      activeWorkout = null;
      if (routineSession) {
        stopRoutineTimer(routineSession.routine);
        toast('Routine complete. ' + sg.message);
      } else {
        toast('Saved. Next: ' + sg.message);
      }
      show('today');
    });

    const cancelButton = h('button', { class: 'btn danger small', type: 'button', onclick: () => {
      if (workout.sets.length && !confirm('Cancel this workout? Its logged sets will be discarded.')) return;
      if (routineSession) stopRoutineTimer(routineSession.routine);
      activeWorkout = null;
      restTimer.update = null;
      resetRestTimer();
      show('log', ex.id);
      toast('Workout cancelled.');
    } }, 'Cancel workout');

    updateWorkoutControls();
    root.append(
      h('div', { class: 'card active-workout' },
        h('h3', {}, routineSession
          ? routineSession.routine + ' · exercise ' + (routineSession.index + 1) + ' of ' + routineSession.items.length
          : 'Workout in progress'),
        h('p', {}, h('strong', {}, ex.name), ' - ' + workout.weight + ' ' + state.unit,
          workout.plannedReps === undefined ? '' : ' · target ' + workout.plannedSets + ' x ' + workout.plannedReps + ' reps'),
        routineSession && routineSession.index + 1 < routineSession.items.length
          ? h('p', { class: 'muted next-exercise' }, 'Up next: ' + exById(routineSession.items[routineSession.index + 1].exerciseId)?.name)
          : null,
        progress,
        repsLabel,
        repsInput,
        h('div', { class: 'row' }, logSetButton, undoButton),
        workout.sets.length
          ? h('p', { class: 'muted' }, 'Completed: ' + workout.sets.map((reps, i) => 'Set ' + (i + 1) + ': ' + reps + ' reps').join(', '))
          : h('p', { class: 'muted' }, 'Log one set at a time. Your session is saved when you finish.'),
        h('div', { class: 'row' }, saveButton, cancelButton)),
      routineTimerControl(ex.routine),
      restTimerControl());
  }

  function renderLog(preId) {
    const root = $('#view-log');
    root.replaceChildren();
    if (activeWorkout) {
      if (preId && preId !== activeWorkout.exerciseId) toast('Finish or cancel the current workout first.');
      renderActiveWorkout(root);
      return;
    }
    if (!state.exercises.length) {
      root.append(h('div', { class: 'card' }, 'Add an exercise first.',
        h('div', {}, h('button', { class: 'btn small', onclick: () => show('settings') }, 'Go to Settings'))));
      return;
    }
    const sel = h('select', { id: 'f-ex' }, state.exercises.map((e) =>
      h('option', { value: e.id, selected: e.id === preId }, e.routine + ' - ' + e.name)));
    const when = h('input', { id: 'f-when', type: 'datetime-local', required: true, value: localInputValue(new Date()) });
    const weight = h('input', { id: 'f-weight', type: 'number', inputmode: 'decimal', step: '0.25', min: '0', max: '2000', required: true });
    const setsN = h('input', { id: 'f-sets', type: 'number', inputmode: 'numeric', min: '1', max: '20', required: true });
    const repsWrap = h('div', { class: 'reps' });
    const hint = h('div', { class: 'card muted' });

    function drawReps(prefill) {
      const n = Math.round(num(setsN.value, 1, 20, 3));
      const old = Array.from(repsWrap.querySelectorAll('input')).map((i) => i.value);
      repsWrap.replaceChildren();
      for (let i = 0; i < n; i++) {
        repsWrap.append(h('input', { type: 'number', inputmode: 'numeric', min: '0', max: '200', required: true,
          'aria-label': 'Reps for set ' + (i + 1), placeholder: 'Set ' + (i + 1),
          value: old[i] !== undefined && !prefill ? old[i] : '' }));
      }
    }
    function startLiveWorkout() {
      const ex = exById(sel.value);
      const w = Number(weight.value), plannedSets = Number(setsN.value), t = new Date(when.value);
      if (!ex || weight.value === '' || !isFinite(w) || w < 0 || w > 2000 ||
          !Number.isInteger(plannedSets) || plannedSets < 1 || plannedSets > 20 || !when.value || isNaN(t)) {
        toast('Check the exercise, date, weight, and number of sets.');
        return;
      }
      activeWorkout = { exerciseId: ex.id, ts: t.toISOString(), weight: w, plannedSets,
        sets: [], pendingReps: '', resting: false, update: null, routineSession: null };
      restTimer.remaining = restTimer.duration;
      show('log', ex.id);
    }
    function onExercise() {
      const ex = exById(sel.value), sg = suggestFor(ex);
      hint.textContent = sg.message;
      const logs = logsFor(ex.id), last = logs[logs.length - 1];
      weight.value = sg.next ? sg.next.weight : (last ? last.weight : '');
      setsN.value = sg.next ? sg.next.sets : ex.targetSets;
      drawReps(true);
    }
    sel.addEventListener('change', onExercise);
    setsN.addEventListener('input', () => drawReps(false));
    onExercise();

    const form = h('form', { class: 'card', onsubmit: (ev) => {
      ev.preventDefault();
      const ex = exById(sel.value);
      const reps = Array.from(repsWrap.querySelectorAll('input')).map((i) => Math.round(num(i.value, 0, 200, NaN)));
      const w = Number(weight.value), t = new Date(when.value);
      if (!ex || reps.some(isNaN) || !isFinite(w) || w < 0 || isNaN(t)) { toast('Please check the values.'); return; }
      state.logs.push({ id: uid(), exerciseId: ex.id, ts: t.toISOString(), weight: w, sets: reps });
      state.logs.sort((a, b) => a.ts.localeCompare(b.ts));
      if (save()) {
        const sg = suggestFor(ex);
        toast('Saved. Next: ' + sg.message);
        show('today');
      }
    } },
      h('label', { for: 'f-ex' }, 'Exercise'), sel,
      h('label', { for: 'f-when' }, 'Date and time'), when,
      h('div', { class: 'row' },
        h('div', { class: 'grow' }, h('label', { for: 'f-weight' }, 'Weight (' + state.unit + ')'), weight),
        h('div', { class: 'grow' }, h('label', { for: 'f-sets' }, 'Number of sets'), setsN)),
      h('div', { class: 'live-workout-start' },
        h('h3', {}, 'Track workout live'),
        h('p', { class: 'muted' }, 'Log each set as you finish it, with a rest timer between sets.'),
        h('button', { class: 'btn secondary', type: 'button', onclick: startLiveWorkout }, 'Start workout')),
      h('div', { class: 'quick-log-info' },
        h('h3', {}, 'Quick log (after your workout)'),
        h('p', { class: 'muted' }, 'Enter reps for all sets below, then save them together.')),
      h('label', {}, 'Reps in each set'), repsWrap,
      h('p', {}, h('button', { class: 'btn', type: 'submit' }, 'Save quick log')));
    root.append(hint, form);
  }

  /* ---------- History ---------- */
  function renderHistory() {
    const root = $('#view-history');
    root.replaceChildren();
    if (!state.logs.length && !state.routineSessions.length) {
      root.append(h('div', { class: 'card muted' }, 'No sessions logged yet.'));
      return;
    }
    let editingId = null;
    const filter = h('select', { 'aria-label': 'Filter sessions', onchange: () => {
      editingId = null; draw();
    } },
      h('option', { value: '' }, 'All sessions'),
      state.exercises.map((e) => h('option', { value: e.id }, e.name)),
      [...new Set(state.routineSessions.map((session) => session.routine))].map((routine) =>
        h('option', { value: 'timer:' + routine }, routine + ' timer')));
    const list = h('div');
    root.append(h('p', {}, filter), list);

    function editForm(log) {
      const exercise = h('select', { 'aria-label': 'Exercise' },
        state.exercises.map((e) => h('option', { value: e.id, selected: e.id === log.exerciseId }, e.name)));
      const when = h('input', { type: 'datetime-local', required: true,
        value: localInputValue(new Date(log.ts)), 'aria-label': 'Session date and time' });
      const weight = h('input', { type: 'number', min: '0', max: '2000', step: '0.25',
        required: true, value: String(log.weight), 'aria-label': 'Weight (' + state.unit + ')' });
      const setsN = h('input', { type: 'number', min: '1', max: '20', required: true,
        value: String(log.sets.length), 'aria-label': 'Number of sets' });
      const reps = h('div', { class: 'reps' });

      function drawReps(values) {
        const old = values || Array.from(reps.querySelectorAll('input')).map((input) => input.value);
        const count = Number(setsN.value);
        reps.replaceChildren();
        if (!Number.isInteger(count) || count < 1 || count > 20) return;
        for (let i = 0; i < count; i++) {
          reps.append(h('input', { type: 'number', min: '0', max: '200', step: '1', required: true,
            value: old[i] == null ? '' : old[i], 'aria-label': 'Reps for set ' + (i + 1) }));
        }
      }
      drawReps(log.sets.map(String));
      setsN.addEventListener('input', () => drawReps());

      return h('form', { class: 'edit-log-form', onsubmit: (ev) => {
        ev.preventDefault();
        const weightValue = Number(weight.value), date = new Date(when.value);
        const rawReps = Array.from(reps.querySelectorAll('input')).map((input) => input.value);
        const repsValue = rawReps.map(Number);
        if (!exById(exercise.value) || weight.value === '' || !isFinite(weightValue) ||
            weightValue < 0 || weightValue > 2000 || !when.value || isNaN(date) ||
            rawReps.length !== Number(setsN.value) ||
            rawReps.some((value, i) => value === '' || !Number.isInteger(repsValue[i]) || repsValue[i] < 0 || repsValue[i] > 200)) {
          toast('Check the exercise, date, weight, set count, and reps.');
          return;
        }
        const previous = { exerciseId: log.exerciseId, ts: log.ts, weight: log.weight, sets: log.sets };
        Object.assign(log, { exerciseId: exercise.value, ts: date.toISOString(), weight: weightValue, sets: repsValue });
        state.logs.sort((a, b) => a.ts.localeCompare(b.ts));
        if (save()) {
          if (filter.value) filter.value = log.exerciseId;
          editingId = null;
          toast('Workout updated.');
          draw();
        } else {
          Object.assign(log, previous);
          state.logs.sort((a, b) => a.ts.localeCompare(b.ts));
        }
      } },
        h('h4', {}, 'Edit workout'),
        h('label', {}, 'Exercise'), exercise,
        h('label', {}, 'Date and time'), when,
        h('div', { class: 'row' },
          h('div', { class: 'grow' }, h('label', {}, 'Weight (' + state.unit + ')'), weight),
          h('div', { class: 'grow' }, h('label', {}, 'Number of sets'), setsN)),
        h('label', {}, 'Reps in each set'), reps,
        h('div', { class: 'row' },
          h('button', { class: 'btn small', type: 'submit' }, 'Save changes'),
          h('button', { class: 'btn secondary small', type: 'button', onclick: () => {
            editingId = null; draw();
          } }, 'Cancel')));
    }

    function draw() {
      list.replaceChildren();
      const visibleLogs = state.logs.filter((l) => !filter.value || l.exerciseId === filter.value)
        .map((log) => ({ type: 'workout', timestamp: log.ts, log }));
      const visibleTimers = state.routineSessions
        .filter((session) => !filter.value || filter.value === 'timer:' + session.routine)
        .map((session) => ({ type: 'timer', timestamp: session.endedAt, session }));
      const entries = visibleLogs.concat(visibleTimers)
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 300);
      if (!entries.length) {
        list.append(h('div', { class: 'card muted' }, 'No sessions match this filter.'));
        return;
      }
      const visibleWorkoutLogs = visibleLogs.map((entry) => entry.log);
      if (editingId && !visibleWorkoutLogs.some((log) => log.id === editingId)) editingId = null;
      entries.forEach((item) => {
        if (item.type === 'timer') {
          const session = item.session;
          list.append(h('div', { class: 'card history-entry' },
            h('div', { class: 'row between' },
              h('div', {},
                h('strong', {}, session.routine + ' session timer'),
                h('div', {}, formatElapsed(session.elapsedSeconds)),
                h('div', { class: 'muted' }, fmtDate(session.endedAt))),
              h('button', { class: 'btn danger small', 'aria-label': 'Delete this timer session', onclick: () => {
                if (!confirm('Delete this timer session?')) return;
                const index = state.routineSessions.indexOf(session);
                state.routineSessions.splice(index, 1);
                if (save()) draw();
                else state.routineSessions.splice(index, 0, session);
              } }, 'Delete'))));
          return;
        }
        const l = item.log;
        const ex = exById(l.exerciseId);
        const entry = h('div', { class: 'card history-entry' },
          h('div', { class: 'row between' },
            h('div', {}, h('strong', {}, ex ? ex.name : 'Deleted exercise'),
            h('div', {}, l.weight + ' ' + state.unit + ' x ' + l.sets.join(' / ') + ' (' + l.sets.length + ' sets)'),
              h('div', { class: 'muted' }, fmtDate(l.ts))),
            h('div', { class: 'row' },
              h('button', { class: 'btn secondary small', 'aria-label': 'Edit this session', onclick: () => {
                editingId = l.id; draw();
              } }, 'Edit'),
              h('button', { class: 'btn danger small', 'aria-label': 'Delete this session', onclick: () => {
                if (!confirm('Delete this session?')) return;
                const index = state.logs.indexOf(l);
                state.logs.splice(index, 1);
                if (save()) draw();
                else state.logs.splice(index, 0, l);
              } }, 'Delete'))));
        if (editingId === l.id) entry.append(editForm(l));
        list.append(entry);
      });
    }
    draw();
  }

  /* ---------- Progress chart ---------- */
  function svgEl(tag, attrs, text) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs || {}).forEach((k) => el.setAttribute(k, attrs[k]));
    if (text != null) el.textContent = text;
    return el;
  }

  function renderProgress() {
    const root = $('#view-progress');
    root.replaceChildren();
    if (!state.exercises.length) { root.append(h('div', { class: 'card muted' }, 'Add exercises and log sessions to see progress.')); return; }
    const sel = h('select', { 'aria-label': 'Exercise', onchange: draw },
      state.exercises.map((e) => h('option', { value: e.id }, e.name)));
    const out = h('div');
    root.append(h('p', {}, sel), out);

    function draw() {
      out.replaceChildren();
      const logs = logsFor(sel.value);
      if (logs.length < 2) { out.append(h('div', { class: 'card muted' }, 'Log at least 2 sessions to see a chart.')); return; }
      const pts = logs.map((l) => P.estimate1RM(l));
      const lo = Math.min.apply(null, pts), hi = Math.max.apply(null, pts);
      const W = 320, H = 180, L = 36, R = 10, T = 12, B = 24;
      const x = (i) => L + (i * (W - L - R)) / (pts.length - 1);
      const y = (v) => (hi === lo ? (H - B + T) / 2 : H - B - ((v - lo) / (hi - lo)) * (H - B - T));
      const svg = svgEl('svg', { class: 'chart', viewBox: '0 0 ' + W + ' ' + H, role: 'img',
        'aria-label': 'Estimated one-rep max over time' });
      svg.append(svgEl('line', { class: 'axis', x1: L, y1: H - B, x2: W - R, y2: H - B }),
        svgEl('line', { class: 'axis', x1: L, y1: T, x2: L, y2: H - B }),
        svgEl('text', { x: 2, y: T + 4 }, String(Math.round(hi))),
        svgEl('text', { x: 2, y: H - B }, String(Math.round(lo))),
        svgEl('text', { x: L, y: H - 6 }, new Date(logs[0].ts).toLocaleDateString()),
        svgEl('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, new Date(logs[logs.length - 1].ts).toLocaleDateString()),
        svgEl('polyline', { class: 'line', points: pts.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ') }));
      pts.forEach((v, i) => svg.append(svgEl('circle', { class: 'dot', cx: x(i).toFixed(1), cy: y(v).toFixed(1), r: 3.5 })));
      const best = logs.reduce((m, l) => Math.max(m, l.weight), 0);
      out.append(h('div', { class: 'card' }, h('strong', {}, 'Estimated 1-rep max (' + state.unit + ')'), svg),
        h('div', { class: 'card' }, logs.length + ' sessions. Heaviest weight: ' + best + ' ' + state.unit +
          '. Estimated 1RM: ' + pts[0] + ' to ' + pts[pts.length - 1] + ' (' +
          (pts[pts.length - 1] >= pts[0] ? '+' : '') + Math.round((pts[pts.length - 1] - pts[0]) * 10) / 10 + ').'));
    }
    draw();
  }

  /* ---------- Settings ---------- */
  function renderSettings(openAddForm) {
    const root = $('#view-settings');
    root.replaceChildren();
    let editId = null;
    let formOpen = openAddForm === true;

    const f = {
      name: h('input', { maxlength: '60', required: true, placeholder: 'e.g. Bench Press' }),
      routine: h('input', { maxlength: '40', placeholder: 'e.g. Push day', list: 'routines' }),
      repMin: h('input', { type: 'number', min: '1', max: '100', value: '8', required: true }),
      repMax: h('input', { type: 'number', min: '1', max: '100', value: '12', required: true }),
      sets: h('input', { type: 'number', min: '1', max: '20', value: '3', required: true }),
      inc: h('input', { type: 'number', step: '0.25', min: '0.25', max: '100', value: state.unit === 'kg' ? '2.5' : '5', required: true })
    };
    const routines = h('datalist', { id: 'routines' },
      [...new Set(state.exercises.map((e) => e.routine))].map((r) => h('option', { value: r })));
    const formTitle = h('h3', {}, 'New exercise');
    const saveBtn = h('button', { class: 'btn', type: 'submit' }, 'Add exercise');
    const cancelBtn = h('button', { class: 'btn secondary', type: 'button', hidden: true, onclick: () => renderSettings(false) }, 'Cancel edit');
    const addOwnBtn = h('button', { class: 'btn', type: 'button', 'aria-expanded': String(formOpen),
      'aria-controls': 'add-exercise-form', onclick: () => {
        formOpen = !formOpen;
        form.hidden = !formOpen;
        addOwnBtn.setAttribute('aria-expanded', String(formOpen));
        if (formOpen) f.name.focus();
      } }, 'Add custom exercise');

    const form = h('form', { id: 'add-exercise-form', class: 'card', hidden: !formOpen, onsubmit: (ev) => {
      ev.preventDefault();
      const repMin = Math.round(num(f.repMin.value, 1, 100, 8));
      const repMax = Math.round(num(f.repMax.value, 1, 100, 12));
      if (repMax < repMin) { toast('Max reps must be at least min reps.'); return; }
      const data = { name: str(f.name.value, 60), routine: str(f.routine.value, 40) || 'General', repMin, repMax,
        targetSets: Math.round(num(f.sets.value, 1, 20, 3)), increment: num(f.inc.value, 0.25, 100, 2.5) };
      if (!data.name) { toast('Enter a name.'); return; }
      const wasEditing = Boolean(editId);
      if (editId) Object.assign(exById(editId), data);
      else state.exercises.push(Object.assign({ id: uid() }, data));
      if (save()) { toast(wasEditing ? 'Exercise updated.' : 'Exercise added.'); renderSettings(!wasEditing); }
    } },
      formTitle,
      h('label', {}, 'Name'), f.name,
      h('label', {}, 'Routine / day'), f.routine, routines,
      h('div', { class: 'row' },
        h('div', { class: 'grow' }, h('label', {}, 'Min reps'), f.repMin),
        h('div', { class: 'grow' }, h('label', {}, 'Max reps'), f.repMax)),
      h('div', { class: 'row' },
        h('div', { class: 'grow' }, h('label', {}, 'Target sets'), f.sets),
        h('div', { class: 'grow' }, h('label', {}, 'Weight jump (' + state.unit + ')'), f.inc)),
      h('p', { class: 'row' }, saveBtn, cancelBtn));
    root.append(
      h('div', { class: 'card' },
        h('h3', {}, 'Exercises'),
        h('p', { class: 'muted' }, 'Add a custom exercise or manage your saved exercises below.'),
        h('div', { class: 'row' },
          addOwnBtn)),
      form);
    if (state.exercises.length) root.append(h('h2', {}, 'Your exercises'));

    state.exercises.forEach((e) => {
      root.append(h('div', { class: 'card row between' },
        h('div', {}, h('strong', {}, e.name),
          h('div', { class: 'muted' }, e.routine + ' | ' + e.repMin + '-' + e.repMax + ' reps | ' + e.targetSets + ' sets | +' + e.increment + ' ' + state.unit)),
        h('div', { class: 'row' },
          h('button', { class: 'btn secondary small', onclick: () => {
            editId = e.id; f.name.value = e.name; f.routine.value = e.routine; f.repMin.value = e.repMin;
            f.repMax.value = e.repMax; f.sets.value = e.targetSets; f.inc.value = e.increment;
            formOpen = true; form.hidden = false; addOwnBtn.setAttribute('aria-expanded', 'true');
            formTitle.textContent = 'Edit exercise'; saveBtn.textContent = 'Save changes';
            cancelBtn.hidden = false; window.scrollTo(0, 0);
          } }, 'Edit'),
          h('button', { class: 'btn danger small', onclick: () => {
            if (!confirm('Delete "' + e.name + '" and all its logged sessions?')) return;
            state.exercises = state.exercises.filter((x) => x.id !== e.id);
            state.logs = state.logs.filter((l) => l.exerciseId !== e.id);
            save(); renderSettings(formOpen);
          } }, 'Delete'))));
    });

    // Preferences
    const unit = h('select', { 'aria-label': 'Weight unit', onchange: () => { state.unit = unit.value; save(); renderSettings(formOpen); } },
      h('option', { value: 'kg', selected: state.unit === 'kg' }, 'Kilograms (kg)'),
      h('option', { value: 'lb', selected: state.unit === 'lb' }, 'Pounds (lb)'));
    const theme = h('select', { 'aria-label': 'Display mode', onchange: () => {
      state.theme = theme.value; applyTheme(); save();
    } },
      h('option', { value: 'system', selected: state.theme === 'system' }, 'System default'),
      h('option', { value: 'light', selected: state.theme === 'light' }, 'Light'),
      h('option', { value: 'dark', selected: state.theme === 'dark' }, 'Dark'));
    const timerAlert = h('select', { 'aria-label': 'Timer alert mode', onchange: () => {
      state.timerAlertMode = timerAlert.value; save();
    } },
      h('option', { value: 'sound-vibration', selected: state.timerAlertMode === 'sound-vibration' }, 'Sound + vibration'),
      h('option', { value: 'vibration-only', selected: state.timerAlertMode === 'vibration-only' }, 'Vibration only'));
    const notifBtn = h('button', { class: 'btn secondary', onclick: toggleNotify },
      state.notify ? 'Turn reminders off' : 'Turn reminders on');
    root.append(h('div', { class: 'card' }, h('h3', {}, 'Preferences'),
      h('label', {}, 'Weight unit (changing it does not convert old logs)'), unit,
      h('label', {}, 'Display mode'), theme,
      h('label', {}, 'Timer alert'), timerAlert,
      h('p', {}, notifBtn),
      h('p', { class: 'muted' }, 'Vibration-only mode does not play alarm audio or show timer notifications. Notifications can still remind you about progression and the next planned exercise. Timer alarms work best while the app is open; background delivery is not guaranteed.')));

    // Backup
    const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: importFile });
    root.append(h('div', { class: 'card' }, h('h3', {}, 'Backup'),
      h('p', { class: 'muted' }, 'Your data is stored only on this device. Export a backup regularly, and before clearing browser data or changing phones.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: exportData }, 'Export backup'),
        h('button', { class: 'btn secondary', onclick: () => file.click() }, 'Import backup'), file),
      h('p', {}, h('button', { class: 'btn danger', onclick: wipe }, 'Delete all my data'))));
  }

  async function toggleNotify() {
    if (state.notify) { state.notify = false; save(); renderSettings(); return; }
    if (!('Notification' in window)) { toast('This browser does not support notifications. In-app banners still work.'); return; }
    const perm = await Notification.requestPermission();
    state.notify = perm === 'granted';
    save(); renderSettings();
    toast(state.notify ? 'Reminders on.' : 'Permission denied. In-app banners still work.');
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'progression-coach-backup-' + new Date().toISOString().slice(0, 10) + '.json' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function importFile(ev) {
    const file = ev.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast('File is too large.'); return; }
    const r = new FileReader();
    r.onload = () => {
      try {
        const next = sanitize(JSON.parse(r.result));
        if (!confirm('Replace ALL current data with this backup (' + next.exercises.length + ' exercises, ' + next.logs.length + ' sessions)?')) return;
        clearRoutineTimers();
        state = next; applyTheme(); save(); show('today'); toast('Backup restored.');
      } catch (e) { toast('Could not read that file.'); }
    };
    r.readAsText(file);
  }

  function wipe() {
    if (!confirm('Delete ALL exercises and sessions from this device? This cannot be undone.')) return;
    clearRoutineTimers();
    state = emptyState();
    applyTheme();
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    show('today'); toast('All data deleted.');
  }

  /* ---------- reminders ---------- */
  function maybeNotify() {
    if (!state.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    const today = new Date().toISOString().slice(0, 10);
    const ready = readyList();
    if (!ready.length || state.lastNotified === today) return;
    state.lastNotified = today; save();
    const title = 'Time to progress!';
    const body = ready.slice(0, 3).map((e) => e.name).join(', ') + (ready.length > 3 ? ' and more' : '') + ' ready to level up.';
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, { body, icon: 'assets/icon.svg' }))
        .catch(() => { try { new Notification(title, { body }); } catch (e) { /* ignore */ } });
    } else { try { new Notification(title, { body }); } catch (e) { /* ignore */ } }
  }

  /* ---------- start ---------- */
  $('#help-button').addEventListener('click', () => show('help'));
  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) routineTimers.forEach((timer, routine) => {
      if (timer.running && routineSecondsLeft(timer) === 0) updateRoutineTimer(routine);
    });
  });
  show('today');
  maybeNotify();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
