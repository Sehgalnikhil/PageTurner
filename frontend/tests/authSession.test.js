describe('authSession.js', () => {
  beforeEach(() => {
    jest.resetModules();
    sessionStorage.clear();
    localStorage.clear();
  });

  test('TC-1: readAuthSession prioritizes sessionStorage over localStorage', () => {
    sessionStorage.setItem('userInfo', '{"token":"tab-token"}');
    localStorage.setItem('userInfo', '{"token":"local-token"}');
    const { readAuthSession } = require('../src/utils/authSession');
    expect(readAuthSession()).toBe('{"token":"tab-token"}');
  });

  test('TC-2: readAuthSession hydrates cold tab from localStorage', () => {
    localStorage.setItem('userInfo', '{"token":"remembered-123"}');
    const { readAuthSession } = require('../src/utils/authSession');
    expect(readAuthSession()).toBe('{"token":"remembered-123"}');
    expect(sessionStorage.getItem('userInfo')).toBe('{"token":"remembered-123"}');
  });

  test('TC-3: writeAuthSession with remember=false keeps session tab-scoped', () => {
    const { writeAuthSession } = require('../src/utils/authSession');
    writeAuthSession({ token: 't3', username: 'nikhil' }, { remember: false });
    expect(sessionStorage.getItem('userInfo')).toContain('t3');
    expect(localStorage.getItem('userInfo')).toBeNull();
  });

  test('TC-4: writeAuthSession with remember=true persists & clears on logout', () => {
    const { writeAuthSession } = require('../src/utils/authSession');
    writeAuthSession({ token: 't4' }, { remember: true });
    expect(localStorage.getItem('userInfo')).toContain('t4');
    writeAuthSession(null);
    expect(localStorage.getItem('userInfo')).toBeNull();
  });

  test('TC-5: falls back to in-memory store when Web Storage throws', () => {
    const getSpy = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    const setSpy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    const { writeAuthSession, readAuthSession } = require('../src/utils/authSession');
    writeAuthSession({ token: 'mem-only' });
    expect(readAuthSession()).toContain('mem-only');
    getSpy.mockRestore();
    setSpy.mockRestore();
  });
});
