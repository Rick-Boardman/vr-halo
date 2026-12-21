import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUsageSession } from '../src/usage-session.js';

function fixture() {
  let time = 0;
  const document = Object.assign(new EventTarget(), {
    defaultView: new EventTarget(), visibilityState: 'visible',
  });
  const xr = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const advance = ms => { time += ms; };
  function visibility(target, value) {
    target.visibilityState = value;
    target.dispatchEvent(new Event('visibilitychange'));
  }
  const payloads = [];
  const make = (app, extra = {}) => createUsageSession({
    app, send: p => payloads.push(p), document, now: () => time, ...extra,
  });
  return { document, xr, advance, visibility, payloads, make };
}

test('without an injected transport, does not even touch the document', () => {
  const no = createUsageSession({ document: { addEventListener() { throw Error('unexpected'); } } });
  no.start(); no.pulse(); no.dispose();
});

test('lobby, paused and background time are not counted', t => {
  const f = fixture();
  const s = f.make('garbage-can-race');
  t.after(s.dispose);
  f.advance(50000);
  assert.equal(f.payloads.length, 1);
  assert.equal(f.payloads[0].started, false);
  s.start('solo');
  f.advance(10000);
  f.visibility(f.document, 'hidden');
  f.advance(40000);
  f.visibility(f.document, 'visible');
  f.advance(20000);
  s.pause();
  f.advance(10000);
  s.dispose();
  assert.deepEqual(f.payloads.map(x => x.activeMs), [0, 0, 10000, 30000]);
  assert.equal(new Set(f.payloads.map(x => x.sessionId)).size, 1);
  assert.equal(f.payloads.at(-1).mode, 'solo');
});

test('immersive visibility takes precedence and visible-blurred is paused', t => {
  const f = fixture();
  const s = f.make('garbage-can-race');
  t.after(s.dispose);
  s.start('multiplayer');
  f.visibility(f.document, 'hidden');
  s.setXrSession(f.xr);
  f.advance(10000);
  f.visibility(f.xr, 'visible-blurred');
  f.advance(20000);
  f.visibility(f.xr, 'visible');
  f.advance(5000);
  f.xr.dispatchEvent(new Event('end'));
  f.advance(3000);
  s.end();
  assert.deepEqual(f.payloads.map(x => x.activeMs), [0, 0, 10000, 15000]);
});

test('flat Loom does not start until deliberate activity and idle time is capped', t => {
  const f = fixture();
  const s = f.make('loom', { mode: 'flat', idleMs: 15000 });
  t.after(s.dispose);
  f.advance(17000);
  assert.equal(f.payloads.length, 1);
  s.pulse();
  f.advance(5000);
  s.pulse();
  f.advance(50000);
  s.end();
  assert.equal(f.payloads.at(-1).activeMs, 20000);
  assert.equal(f.payloads.at(-1).mode, 'flat');
});

test('page cache hides and resumes the same session without adding unloaded time', t => {
  const f = fixture();
  const s = f.make('loom');
  t.after(s.dispose);
  s.start('flat');
  f.advance(1000);
  f.document.defaultView.dispatchEvent(new Event('pagehide'));
  f.advance(25000);
  f.document.defaultView.dispatchEvent(new Event('pageshow'));
  f.advance(3000);
  s.dispose();
  assert.equal(f.payloads.at(-1).activeMs, 4000);
});

test('separate rounds can remain one mixed session', t => {
  const f = fixture();
  const s = f.make('garbage-can-race');
  t.after(s.dispose);
  s.start('solo');
  f.advance(10000);
  s.pause();
  f.advance(40000);
  s.start('mixed');
  f.advance(5000);
  s.end();
  assert.equal(f.payloads.at(-1).mode, 'mixed');
  assert.equal(f.payloads.at(-1).activeMs, 15000);
  assert.equal(new Set(f.payloads.map(x => x.sessionId)).size, 1);
});
