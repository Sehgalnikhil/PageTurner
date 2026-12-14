import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const mockUseSiteSettings = jest.fn();

jest.mock('../src/context/useSiteSettings', () => ({
  useSiteSettings: () => mockUseSiteSettings(),
}));

import LiveCallTools from '../src/components/community/LiveCallTools.jsx';

const renderTools = (call) => renderToStaticMarkup(<LiveCallTools call={call} />);

describe('LiveCallTools.jsx', () => {
  beforeEach(() => {
    mockUseSiteSettings.mockReturnValue({ communityReadOnly: false });
  });

  test('TC-1: shows "No hands raised." when no participant has hand=true', () => {
    const html = renderTools({
      session: 's1',
      participants: [{ id: 's1', name: 'nikhil', hand: false }],
      messages: [],
      timer: null,
      runFeature: jest.fn(),
    });
    expect(html).toContain('No hands raised.');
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
      runFeature: jest.fn(),
    });
    expect(html).toContain('<li>You</li>');
    expect(html).toContain('<li>krish</li>');
  });

  test('TC-3: renders 5/10/15/25 min preset buttons when focus timer is idle', () => {
    const html = renderTools({
      session: 's1',
      participants: [],
      messages: [],
      timer: null,
      runFeature: jest.fn(),
    });
    [5, 10, 15, 25].forEach((m) => {
      expect(html).toContain(`${m} min`);
    });
  });

  test('TC-4: active timer allows starter to see "End timer" and hides it for others', () => {
    const future = Date.now() + 120_000;
    const starterHtml = renderTools({
      session: 's1',
      participants: [{ id: 's1', name: 'nikhil' }, { id: 's2', name: 'krish' }],
      messages: [],
      timer: { endsAt: future, startedBy: 's1', name: 'nikhil' },
      runFeature: jest.fn(),
    });
    expect(starterHtml).toContain('End timer');

    const viewerHtml = renderTools({
      session: 's2',
      participants: [{ id: 's1', name: 'nikhil' }, { id: 's2', name: 'krish' }],
      messages: [],
      timer: { endsAt: future, startedBy: 's1', name: 'nikhil' },
      runFeature: jest.fn(),
    });
    expect(viewerHtml).not.toContain('End timer');
  });

  test('TC-5: hides chat input and shows read-only notice when communityReadOnly=true', () => {
    mockUseSiteSettings.mockReturnValue({ communityReadOnly: true });
    const html = renderTools({
      session: 's1',
      participants: [],
      messages: [{ id: 'm1', sender: 's1', name: 'nikhil', text: 'Hello readers', sentAt: Date.now() }],
      timer: null,
      runFeature: jest.fn(),
    });
    expect(html).toContain('Hello readers');
    expect(html).toContain('Chat is temporarily read-only.');
    expect(html).not.toContain('Message the call…');
  });
});
