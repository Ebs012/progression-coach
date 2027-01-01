(function (root) {
  'use strict';

  function complete(sessions, session) {
    const startedAt = new Date(session.startedAt);
    const endedAt = new Date(session.endedAt);
    const id = String(session.id == null ? '' : session.id).trim().slice(0, 64);
    const routine = String(session.routine == null ? '' : session.routine)
      .replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40);
    if (!id || !routine || isNaN(startedAt) || isNaN(endedAt) || endedAt < startedAt) {
      throw new Error('Invalid routine timer session.');
    }
    const entry = {
      id, routine,
      startedAt: startedAt.toISOString(),
      endedAt: endedAt.toISOString(),
      elapsedSeconds: Math.round((endedAt - startedAt) / 1000)
    };
    const index = sessions.findIndex((item) => item.id === entry.id);
    if (index === -1) sessions.push(entry);
    else sessions[index] = entry;
    sessions.sort((a, b) => a.endedAt.localeCompare(b.endedAt));
    return entry;
  }

  function sanitize(sessions) {
    if (!Array.isArray(sessions)) return [];
    const seen = new Set();
    return sessions.slice(-20000).reduce((valid, item) => {
      if (!item || typeof item !== 'object') return valid;
      const id = String(item.id == null ? '' : item.id).trim().slice(0, 64);
      const routine = String(item.routine == null ? '' : item.routine)
        .replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40);
      const startedAt = new Date(item.startedAt), endedAt = new Date(item.endedAt);
      if (!id || !routine || seen.has(id) || isNaN(startedAt) || isNaN(endedAt) || endedAt < startedAt) return valid;
      seen.add(id);
      valid.push({
        id, routine, startedAt: startedAt.toISOString(), endedAt: endedAt.toISOString(),
        elapsedSeconds: Math.round((endedAt - startedAt) / 1000)
      });
      return valid;
    }, []).sort((a, b) => a.endedAt.localeCompare(b.endedAt));
  }

  const api = { complete, sanitize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RoutineSessions = api;
})(typeof window !== 'undefined' ? window : globalThis);
