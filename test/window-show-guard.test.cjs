'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const loadTs = require('./load-ts.cjs');

const { READY_TO_SHOW_FALLBACK_MS, attachWindowShowGuard } =
  loadTs('src/main/windowVisibility.ts');

function makeMockWindow() {
  const win = new EventEmitter();
  const webContents = new EventEmitter();
  let destroyed = false;
  let showCalls = 0;

  win.webContents = webContents;
  win.isDestroyed = () => destroyed;
  win.show = () => { showCalls += 1; };
  win.destroyMock = () => { destroyed = true; };
  win.showCount = () => showCalls;
  return win;
}

test('READY_TO_SHOW_FALLBACK_MS defaults to 5000ms', () => {
  assert.equal(READY_TO_SHOW_FALLBACK_MS, 5_000);
});

test('normal ready-to-show shows window once without fallback log and clears timer', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const win = makeMockWindow();
  const events = [];

  attachWindowShowGuard(win, {
    label: 'primary',
    logEvent: (event, detail) => events.push({ event, detail })
  });

  win.emit('ready-to-show');
  assert.equal(win.showCount(), 1);
  assert.equal(events.length, 0);

  // Advancing past the fallback window must not show again or log fallback.
  t.mock.timers.tick(READY_TO_SHOW_FALLBACK_MS + 1_000);
  assert.equal(win.showCount(), 1);
  assert.equal(events.length, 0);
});

test('fallback timer shows window and logs ready-to-show-fallback when ready-to-show is delayed', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const win = makeMockWindow();
  const events = [];

  attachWindowShowGuard(win, {
    label: 'primary',
    logEvent: (event, detail) => events.push({ event, detail })
  });

  t.mock.timers.tick(READY_TO_SHOW_FALLBACK_MS - 1);
  assert.equal(win.showCount(), 0);
  assert.equal(events.length, 0);

  t.mock.timers.tick(1);
  assert.equal(win.showCount(), 1);
  assert.deepEqual(events, [
    {
      event: 'ready-to-show-fallback',
      detail: { label: 'primary', reason: 'timeout', fallbackMs: READY_TO_SHOW_FALLBACK_MS }
    }
  ]);

  // A late ready-to-show after fallback must not call show() a second time.
  win.emit('ready-to-show');
  assert.equal(win.showCount(), 1);
});

test('did-fail-load on main frame records failure and invokes fallback show once', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const win = makeMockWindow();
  const events = [];

  attachWindowShowGuard(win, {
    label: 'primary',
    logEvent: (event, detail) => events.push({ event, detail })
  });

  // Subframe failures are ignored.
  win.webContents.emit('did-fail-load', {}, -3, 'ERR_ABORTED', 'https://sub.example', false);
  assert.equal(win.showCount(), 0);
  assert.equal(events.length, 0);

  // Main-frame failure records did-fail-load and shows via fallback.
  win.webContents.emit('did-fail-load', {}, -6, 'ERR_FILE_NOT_FOUND', 'file:///index.html', true);
  assert.equal(win.showCount(), 1);
  assert.deepEqual(events, [
    {
      event: 'did-fail-load',
      detail: {
        label: 'primary',
        errorCode: -6,
        errorDescription: 'ERR_FILE_NOT_FOUND',
        validatedURL: 'file:///index.html'
      }
    },
    {
      event: 'ready-to-show-fallback',
      detail: { label: 'primary', reason: 'did-fail-load', fallbackMs: READY_TO_SHOW_FALLBACK_MS }
    }
  ]);

  // Fallback timer was cleared, so ticking past it does nothing.
  t.mock.timers.tick(READY_TO_SHOW_FALLBACK_MS + 1_000);
  assert.equal(win.showCount(), 1);
  assert.equal(events.length, 2);
});

test('window closed before fallback clears timer and never calls show()', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const win = makeMockWindow();
  const events = [];

  attachWindowShowGuard(win, {
    label: 'floor',
    logEvent: (event, detail) => events.push({ event, detail })
  });

  win.destroyMock();
  win.emit('closed');

  t.mock.timers.tick(READY_TO_SHOW_FALLBACK_MS + 1_000);
  win.emit('ready-to-show');
  win.webContents.emit('did-fail-load', {}, -6, 'ERR_FILE_NOT_FOUND', 'file:///index.html', true);

  assert.equal(win.showCount(), 0);
  assert.equal(events.length, 0);
});

test('shouldSkipShow prevents showing during intentional quit', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const win = makeMockWindow();
  const events = [];

  attachWindowShowGuard(win, {
    label: 'primary',
    logEvent: (event, detail) => events.push({ event, detail }),
    shouldSkipShow: () => true
  });

  t.mock.timers.tick(READY_TO_SHOW_FALLBACK_MS);
  win.emit('ready-to-show');

  assert.equal(win.showCount(), 0);
  assert.equal(events.length, 0);
});

test('timer cleanup clears underlying timer handle on ready-to-show and closed', () => {
  const origSetTimeout = global.setTimeout;
  const origClearTimeout = global.clearTimeout;
  const cleared = [];
  let nextId = 100;

  global.setTimeout = () => {
    const id = ++nextId;
    return { id, unref() {} };
  };
  global.clearTimeout = (handle) => {
    if (handle && handle.id) cleared.push(handle.id);
  };

  try {
    const win1 = makeMockWindow();
    attachWindowShowGuard(win1, { label: 'primary', logEvent: () => {} });
    win1.emit('ready-to-show');

    const win2 = makeMockWindow();
    attachWindowShowGuard(win2, { label: 'floor', logEvent: () => {} });
    win2.emit('closed');

    assert.deepEqual(cleared, [101, 102]);
  } finally {
    global.setTimeout = origSetTimeout;
    global.clearTimeout = origClearTimeout;
  }
});
