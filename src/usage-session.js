const modes = new Set(['unknown', 'solo', 'multiplayer', 'flat', 'spatial', 'mixed']);
const maxSessionMs = 8 * 60 * 60 * 1000;
const noop = () => {};

/**
 * Optional foreground activity clock. The importing app owns the meaning of
 * start, pause and deliberate interaction. Only the injected transport can
 * transmit; this module has no endpoint, credentials, persistent ID or input hooks.
 */
export function createUsageSession({
  app, send, document: doc = globalThis.document, mode = 'unknown',
  idleMs = null, intervalMs = 30_000, now = () => performance.now(),
} = {}) {
  if (typeof send !== 'function' || typeof globalThis.crypto?.randomUUID !== 'function') {
    return { start: noop, pause: noop, resume: noop, pulse: noop, end: noop,
      dispose: noop, setMode: noop, setXrSession: noop };
  }
  if (typeof app !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/.test(app) ||
      !modes.has(mode) || !Number.isFinite(intervalMs) || intervalMs < 1 ||
      (idleMs !== null && (!Number.isFinite(idleMs) || idleMs < 1))) {
    throw new TypeError('Invalid app usage options');
  }
  const sessionId = globalThis.crypto.randomUUID();
  const view = doc?.defaultView;
  let started = false, running = false, ended = false, unloaded = false;
  let xr = null, elapsed = 0, last = now(), idleAt = Infinity, interval;
  let previous = '';
  const visible = () => !unloaded && (xr
    ? xr.visibilityState === 'visible'
    : doc?.visibilityState === 'visible');
  let foreground = visible();
  function settle() {
    const time = now();
    if (running && foreground) {
      elapsed = Math.min(maxSessionMs, elapsed +
        Math.max(0, Math.min(time, idleAt, last + intervalMs * 2) - last));
    }
    last = time;
  }
  function emit() {
    const activeMs = Math.floor(elapsed);
    const key = JSON.stringify([started, activeMs, mode]);
    if (key === previous) return;
    previous = key;
    // Retried cumulative records are idempotent. A late rejection must not
    // erase a newer record's successful progress.
    const reject = () => { if (previous === key) previous = ''; };
    try {
      Promise.resolve(send({ kind: 'app', app, sessionId, started, activeMs, mode })).catch(reject);
    } catch { reject(); }
  }
  function sync() {
    if (ended) return;
    settle();
    foreground = visible();
    emit();
  }
  function tick() { settle(); emit(); }
  function start(nextMode = mode) {
    if (ended) return;
    settle();
    if (modes.has(nextMode)) mode = nextMode;
    started = running = true;
    idleAt = idleMs === null ? Infinity : last + idleMs;
    if (interval === undefined) interval = setInterval(tick, intervalMs);
    emit();
  }
  function pause() {
    if (ended) return;
    settle();
    running = false;
    clearInterval(interval);
    interval = undefined;
    emit();
  }
  function pulse() {
    if (ended) return;
    if (!started) return start();
    settle();
    if (running && idleMs !== null) idleAt = last + idleMs;
  }
  function onPageHide() { unloaded = true; sync(); }
  function onPageShow() { unloaded = false; sync(); }
  function xrEnd() { setXrSession(null); }
  function detachXr() {
    xr?.removeEventListener('visibilitychange', sync);
    xr?.removeEventListener('end', xrEnd);
  }
  function setXrSession(session) {
    if (ended || xr === session) return;
    settle();
    detachXr();
    xr = session;
    xr?.addEventListener('visibilitychange', sync);
    xr?.addEventListener('end', xrEnd);
    foreground = visible();
    emit();
  }
  function end() {
    if (ended) return;
    pause();
    ended = true;
    clearInterval(interval);
    detachXr();
    doc?.removeEventListener('visibilitychange', sync);
    view?.removeEventListener('pagehide', onPageHide);
    view?.removeEventListener('pageshow', onPageShow);
  }
  doc?.addEventListener('visibilitychange', sync);
  view?.addEventListener('pagehide', onPageHide);
  view?.addEventListener('pageshow', onPageShow);
  emit();
  return { start, pause, resume: () => { if (started) start(); }, pulse, end,
    dispose: end, setXrSession, setMode: (next) => {
      if (!ended && modes.has(next) && next !== mode) { settle(); mode = next; emit(); }
    } };
}
