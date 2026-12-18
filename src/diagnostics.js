// SPDX-License-Identifier: Apache-2.0
// Opt-in, local and synchronous. Providers return structured-cloneable data.
export function createDiagnostics({ capacity = 300, hz = 90, now = () => performance.now(), gl } = {}) {
  if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 100000 ||
      !Number.isFinite(hz) || hz <= 0) throw new RangeError("halo: invalid recorder settings");
  const frames = new Array(capacity), providers = new Map();
  const budget = 1000 / hz;
  const ext = gl?.getExtension("EXT_disjoint_timer_query_webgl2");
  const pending = [];
  let disposed = false;
  function releaseQueries() {
    for (const item of pending) gl.deleteQuery(item.query);
    pending.length = 0;
  }
  function beginGpu(frame) {
    if (!ext) return false;
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) releaseQueries();
    while (pending.length && gl.getQueryParameter(pending[0].query, gl.QUERY_RESULT_AVAILABLE)) {
      const item = pending.shift();
      item.frame.gpuMs = gl.getQueryParameter(item.query, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(item.query);
    }
    if (pending.length >= 8) return false;
    const query = gl.createQuery();
    if (!query) throw new Error("halo: GPU timer allocation failed");
    gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
    pending.push({frame,query});
    return true;
  }
  let count = 0, active, lastSpike = null;
  function recent() {
    const size = Math.min(count, capacity);
    return Array.from({length: size}, (_, i) => frames[(count - size + i) % capacity]);
  }
  function mark(phase) {
    if (!active) return;
    const time = now();
    const costs = active.frame.cpu;
    costs[phase] = (costs[phase] ?? 0) + time - active.start;
    active.start = time;
  }
  function record(renderer, intervalMs, draw) {
    if (disposed) throw new Error("halo: disposed diagnostics");
    if (active) throw new Error("halo: nested diagnostic frame");
    const start = now();
    const frame = { id: count + 1, intervalMs, xr: !!renderer.xr?.isPresenting, cpu: {} };
    const timing = beginGpu(frame);
    active = { start, frame };
    try {
      return draw();
    } finally {
      mark("application");
      frame.cpuMs = active.start - start;
      active = null;
      if (timing) gl.endQuery(ext.TIME_ELAPSED_EXT);
      frame.overBudget = Math.max(frame.cpuMs, intervalMs) > budget + 0.01;
      frames[count++ % capacity] = frame;
      if (Math.max(frame.cpuMs, intervalMs) > 2 * budget &&
          (!lastSpike || frame.id - lastSpike.id >= capacity)) {
        lastSpike = { id: frame.id, frames: recent() };
      }
    }
  }
  function world(renderer, scene, camera) {
    if (!active) return;
    const { render, memory } = renderer.info ?? {};
    active.frame.world = {
      calls: render?.calls, triangles: render?.triangles, textures: memory?.textures,
      geometries: memory?.geometries, objects: scene.children?.length,
      camera: camera.matrixWorld?.elements?.slice()
    };
  }
  function provide(name, read) {
    if (!name || typeof name !== "string" || providers.has(name) || typeof read !== "function")
      throw new Error("halo: invalid or duplicate diagnostic provider");
    const entry = { read };
    providers.set(name, entry);
    return () => { if (providers.get(name) === entry) providers.delete(name); };
  }
  function snapshot() {
    const history = recent();
    const intervals = history.map(f => f.intervalMs).sort((a,b) => a-b);
    return structuredClone({
      count, budget, frames: history, lastSpike, gpuSupported: !!ext,
      missed: history.filter(f => f.overBudget).length,
      p95: intervals[Math.ceil(intervals.length * .95) - 1] ?? null,
      providers: Object.fromEntries(Array.from(providers, ([name, p]) => [name, p.read()]))
    });
  }
  function dispose() {
    if (active) throw new Error("halo: cannot dispose during a frame");
    disposed = true;
    releaseQueries();
    providers.clear();
    frames.fill(undefined);
    count = 0;
    lastSpike = null;
  }
  return { mark, record, world, provide, snapshot, dispose };
}

// Adapters drive actual input or simulation ticks. Predicates inspect committed state.
export async function runScenario(steps, { actions = {}, checks = {}, tick, inspect,
    maxFrames = 3600, timeoutMs = 30000 } = {}) {
  if (!Array.isArray(steps) || !Number.isSafeInteger(maxFrames) || maxFrames < 0 ||
      !Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new Error("halo: invalid scenario");
  let frames = 0, index = 0, timer, expired = false;
  const deadline = performance.now() + timeoutMs;
  function guard() {
    if (expired || performance.now() >= deadline) throw new Error("scenario timed out");
  }
  async function advance() {
    guard();
    if (frames >= maxFrames) throw new Error("frame budget exceeded");
    await tick(++frames);
  }
  async function execute() {
    for (const step of steps) {
      guard();
      const keys = ["action", "frames", "assert", "wait", "budget"].filter(k => Object.hasOwn(step,k));
      if (keys.length !== 1) throw new Error("expected one step type");
      const kind = keys[0], value = step[kind];
      if (kind === "action") {
        if (!Object.hasOwn(actions,value)) throw new Error("unknown action " + value);
        await actions[value](step.args);
      } else if (kind === "frames") {
        if (!Number.isSafeInteger(value) || value < 0) throw new Error("invalid frames");
        for (let i = 0; i < value; i++) await advance();
      } else if (kind === "budget") {
        const { p95 } = await inspect();
        if (!Number.isFinite(value) || !Number.isFinite(p95) || p95 > value)
          throw new Error("p95 interval " + p95 + " exceeds or lacks budget " + value);
      } else {
        if (!Object.hasOwn(checks,value)) throw new Error("unknown check " + value);
        while (!(await checks[value](await inspect(), step.args))) {
          if (kind === "assert") throw new Error("failed " + value);
          await advance();
        }
      }
      index++;
    }
    guard();
    return { steps: index, frames };
  }
  try {
    return await Promise.race([execute(), new Promise((_, reject) => {
      timer = setTimeout(() => { expired = true; reject(new Error("scenario timed out")); }, timeoutMs);
    })]);
  } catch (cause) {
    throw new Error("halo: step " + (index + 1) + " at frame " + frames + ": " + cause.message, {cause});
  } finally {
    clearTimeout(timer);
  }
}
