import test, { describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import esbuild from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// Minimal browser storage shim for authSession.js tests
function makeStorage(initial = {}) {
  const store = { ...initial };
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    _raw: store,
  };
}

// Compile JSX component once with mocked hooks/context for deterministic SSR assertions
let mockActiveRooms = [];
let mockLiveRoom = {};
let mockSiteSettings = { communityReadOnly: false };

const pluginMocks = {
  name: 'viva-mocks',
  setup(build) {
    build.onResolve({ filter: /useActiveLiveRooms/ }, () => ({ path: 'mock-active-rooms', namespace: 'mock' }));
    build.onLoad({ filter: /.*/, namespace: 'mock' }, (args) => {
      if (args.path === 'mock-active-rooms') {
        return { contents: 'export const useActiveLiveRooms = () => globalThis.__MOCK_ACTIVE_ROOMS__;', loader: 'js' };
      }
      if (args.path === 'mock-live-room') {
        return { contents: 'export const useLiveRoom = () => globalThis.__MOCK_LIVE_ROOM__;', loader: 'js' };
      }
      if (args.path === 'mock-site-settings') {
        return { contents: 'export const useSiteSettings = () => globalThis.__MOCK_SITE_SETTINGS__;', loader: 'js' };
      }
      return null;
    });
    build.onResolve({ filter: /useLiveRoom/ }, () => ({ path: 'mock-live-room', namespace: 'mock' }));
    build.onResolve({ filter: /useSiteSettings/ }, () => ({ path: 'mock-site-settings', namespace: 'mock' }));
  },
};

const bundleOut = path.join(rootDir, 'node_modules/.cache/viva-bundle.mjs');
await esbuild.build({
  stdin: {
    contents: `
      export { default as LiveReadingRoom } from './src/components/community/LiveReadingRoom.jsx';
      export { default as LiveCallTools } from './src/components/community/LiveCallTools.jsx';
    `,
    resolveDir: rootDir,
    loader: 'js',
  },
  bundle: true,
  format: 'esm',
  jsx: 'automatic',
  platform: 'node',
  banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" },
  external: ['react', 'react-dom', 'react-router-dom'],
  plugins: [pluginMocks],
  outfile: bundleOut,
});

const { LiveReadingRoom, LiveCallTools } = await import(pathToFileURL(bundleOut).href);

// ============================================================================
// 1. authSession.js — 5 Test Cases
// ============================================================================
describe('authSession.js', async () => {
  const freshAuthModule = () =>
    import(`${pathToFileURL(path.join(rootDir, 'src/utils/authSession.js')).href}?v=${Math.random()}`);

  beforeEach(() => {
    globalThis.sessionStorage = makeStorage();
    globalThis.localStorage = makeStorage();
  });

  test('TC-1: readAuthSession prioritizes sessionStorage over localStorage', async () => {
    globalThis.sessionStorage = makeStorage({ userInfo: '{"token":"tab-token"}' });
    globalThis.localStorage = makeStorage({ userInfo: '{"token":"local-token"}' });
    const { readAuthSession } = await freshAuthModule();
    assert.equal(readAuthSession(), '{"token":"tab-token"}');
  });

  test('TC-2: readAuthSession hydrates cold tab from localStorage', async () => {
    globalThis.localStorage = makeStorage({ userInfo: '{"token":"remembered-123"}' });
    const { readAuthSession } = await freshAuthModule();
    assert.equal(readAuthSession(), '{"token":"remembered-123"}');
    assert.equal(globalThis.sessionStorage.getItem('userInfo'), '{"token":"remembered-123"}');
  });

  test('TC-3: writeAuthSession with remember=false keeps session tab-scoped', async () => {
    const { writeAuthSession } = await freshAuthModule();
    writeAuthSession({ token: 't3', username: 'nikhil' }, { remember: false });
    assert.match(globalThis.sessionStorage.getItem('userInfo'), /t3/);
    assert.equal(globalThis.localStorage.getItem('userInfo'), null);
  });

  test('TC-4: writeAuthSession with remember=true persists & clears on logout', async () => {
    const { writeAuthSession } = await freshAuthModule();
    writeAuthSession({ token: 't4' }, { remember: true });
    assert.match(globalThis.localStorage.getItem('userInfo'), /t4/);
    writeAuthSession(null);
    assert.equal(globalThis.localStorage.getItem('userInfo'), null);
  });

  test('TC-5: falls back to in-memory store when Web Storage throws', async () => {
    globalThis.sessionStorage = {
      getItem: () => { throw new Error('SecurityError'); },
      setItem: () => { throw new Error('SecurityError'); },
    };
    const { writeAuthSession, readAuthSession } = await freshAuthModule();
    writeAuthSession({ token: 'mem-only' });
    assert.match(readAuthSession(), /mem-only/);
  });
});

// ============================================================================
// 2. LiveReadingRoom.jsx — 5 Test Cases
// ============================================================================
const renderRoom = (props) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(LiveReadingRoom, props))
  );

describe('LiveReadingRoom.jsx', () => {
  const baseRoom = { slug: 'gothic-study', title: 'The Gothic Study' };

  beforeEach(() => {
    globalThis.__MOCK_ACTIVE_ROOMS__ = { data: [] };
    globalThis.__MOCK_SITE_SETTINGS__ = { communityReadOnly: false };
    globalThis.__MOCK_LIVE_ROOM__ = {
      session: null,
      participants: [],
      remote: {},
      media: { audio: false, video: false },
      messages: [],
      timer: null,
      joining: false,
      runFeature: async () => { },
      join: () => { },
      leave: () => { },
      toggleMedia: () => { },
    };
  });

  test('TC-1: renders "Sign in to join" when user is logged out', () => {
    const html = renderRoom({ room: baseRoom, user: null, joined: false, pending: false, onJoinRoom: () => { } });
    assert.match(html, /Sign in to join/);
  });

  test('TC-2: renders "Join live call" when signed-in member already joined room', () => {
    const html = renderRoom({ room: baseRoom, user: { username: 'nikhil', token: 'jwt' }, joined: true, pending: false, onJoinRoom: () => { } });
    assert.match(html, /Ready to join\?/);
    assert.match(html, /Join live call/);
  });

  test('TC-3: disables join button and displays full capacity when room is 6/6', () => {
    globalThis.__MOCK_ACTIVE_ROOMS__ = { data: [{ count: 6, capacity: 6 }] };
    const html = renderRoom({ room: baseRoom, user: { username: 'nikhil', token: 'jwt' }, joined: true, pending: false, onJoinRoom: () => { } });
    assert.match(html, /This call is full/);
    assert.match(html, /6\/6 in the call now/);
    assert.match(html, /disabled=""/);
  });

  test('TC-4: active single-participant call shows waiting notice and controls', () => {
    globalThis.__MOCK_LIVE_ROOM__ = {
      ...globalThis.__MOCK_LIVE_ROOM__,
      session: 's1',
      participants: [{ id: 's1', name: 'nikhil', hand: false }],
    };
    const html = renderRoom({ room: baseRoom, user: { username: 'nikhil', token: 'jwt' }, joined: true, pending: false, onJoinRoom: () => { } });
    assert.match(html, /1 in the call/);
    assert.match(html, /Waiting for another reader to join/);
    assert.match(html, /Turn on microphone/);
    assert.match(html, /Raise hand/);
    assert.match(html, /Leave call/);
  });

  test('TC-5: renders remote participant tile with "Lower hand" when local hand is raised', () => {
    globalThis.__MOCK_LIVE_ROOM__ = {
      ...globalThis.__MOCK_LIVE_ROOM__,
      session: 's1',
      participants: [
        { id: 's1', name: 'nikhil', hand: true },
        { id: 's2', name: 'krish', hand: false, mic: true, camera: false },
      ],
      remote: { s2: { state: 'connected' } },
    };
    const html = renderRoom({ room: baseRoom, user: { username: 'nikhil', token: 'jwt' }, joined: true, pending: false, onJoinRoom: () => { } });
    assert.match(html, /2 in the call/);
    assert.match(html, /krish/);
    assert.match(html, /Lower hand/);
  });
});

// ============================================================================
// 3. LiveCallTools.jsx — 5 Test Cases
// ============================================================================
const renderTools = (call) =>
  renderToStaticMarkup(React.createElement(LiveCallTools, { call }));

describe('LiveCallTools.jsx', () => {
  beforeEach(() => {
    globalThis.__MOCK_SITE_SETTINGS__ = { communityReadOnly: false };
  });

  test('TC-1: shows "No hands raised." when no participant has hand=true', () => {
    const html = renderTools({ session: 's1', participants: [{ id: 's1', name: 'nikhil', hand: false }], messages: [], timer: null, runFeature: async () => { } });
    assert.match(html, /No hands raised\./);
  });

  test('TC-2: lists raised hands and labels current session user as "You"', () => {
    const html = renderTools({
      session: 's1',
      participants: [
        { id: 's1', name: 'nikhil', hand: true },
        { id: 's2', name: 'krish', hand: true },
      ],
      messages: [],
      timer: null,
      runFeature: async () => { },
    });
    assert.match(html, /<li>You<\/li>/);
    assert.match(html, /<li>krish<\/li>/);
  });

  test('TC-3: renders 5/10/15/25 min preset buttons when focus timer is idle', () => {
    const html = renderTools({ session: 's1', participants: [], messages: [], timer: null, runFeature: async () => { } });
    for (const m of [5, 10, 15, 25]) {
      assert.match(html, new RegExp(`${m} min`));
    }
  });

  test('TC-4: active timer allows starter to see "End timer" and hides it for others', () => {
    const future = Date.now() + 120_000;
    const starterHtml = renderTools({
      session: 's1',
      participants: [{ id: 's1', name: 'nikhil' }, { id: 's2', name: 'krish' }],
      messages: [],
      timer: { endsAt: future, startedBy: 's1', name: 'nikhil' },
      runFeature: async () => { },
    });
    assert.match(starterHtml, /End timer/);

    const viewerHtml = renderTools({
      session: 's2',
      participants: [{ id: 's1', name: 'nikhil' }, { id: 's2', name: 'krish' }],
      messages: [],
      timer: { endsAt: future, startedBy: 's1', name: 'nikhil' },
      runFeature: async () => { },
    });
    assert.doesNotMatch(viewerHtml, /End timer/);
  });

  test('TC-5: hides chat input and shows read-only notice when communityReadOnly=true', () => {
    globalThis.__MOCK_SITE_SETTINGS__ = { communityReadOnly: true };
    const html = renderTools({
      session: 's1',
      participants: [],
      messages: [{ id: 'm1', sender: 's1', name: 'nikhil', text: 'Hello readers', sentAt: Date.now() }],
      timer: null,
      runFeature: async () => { },
    });
    assert.match(html, /Hello readers/);
    assert.match(html, /Chat is temporarily read-only\./);
    assert.doesNotMatch(html, /Message the call…/);
  });
});
