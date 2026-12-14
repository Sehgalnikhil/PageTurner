import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

const mockUseLiveRoom = jest.fn();
const mockUseActiveLiveRooms = jest.fn();
const mockUseSiteSettings = jest.fn();

jest.mock('../src/hooks/useLiveRoom', () => ({
  useLiveRoom: (...args) => mockUseLiveRoom(...args),
}));
jest.mock('../src/hooks/useActiveLiveRooms', () => ({
  useActiveLiveRooms: (...args) => mockUseActiveLiveRooms(...args),
}));
jest.mock('../src/context/useSiteSettings', () => ({
  useSiteSettings: () => mockUseSiteSettings(),
}));

import LiveReadingRoom from '../src/components/community/LiveReadingRoom.jsx';

const baseRoom = { slug: 'gothic-study', title: 'The Gothic Study' };

const renderRoom = (props) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <LiveReadingRoom {...props} />
    </MemoryRouter>
  );

describe('LiveReadingRoom.jsx', () => {
  beforeEach(() => {
    mockUseActiveLiveRooms.mockReturnValue({ data: [] });
    mockUseSiteSettings.mockReturnValue({ communityReadOnly: false });
    mockUseLiveRoom.mockReturnValue({
      session: null,
      participants: [],
      remote: {},
      media: { audio: false, video: false },
      messages: [],
      timer: null,
      joining: false,
      runFeature: jest.fn(),
      join: jest.fn(),
      leave: jest.fn(),
      toggleMedia: jest.fn(),
    });
  });

  test('TC-1: renders "Sign in to join" when user is logged out', () => {
    const html = renderRoom({ room: baseRoom, user: null, joined: false, pending: false, onJoinRoom: jest.fn() });
    expect(html).toContain('Sign in to join');
  });

  test('TC-2: renders "Join live call" when signed-in member already joined room', () => {
    const html = renderRoom({
      room: baseRoom,
      user: { username: 'nikhil', token: 'jwt' },
      joined: true,
      pending: false,
      onJoinRoom: jest.fn(),
    });
    expect(html).toContain('Ready to join?');
    expect(html).toContain('Join live call');
  });

  test('TC-3: disables join button and displays full capacity when room is 6/6', () => {
    mockUseActiveLiveRooms.mockReturnValue({ data: [{ count: 6, capacity: 6 }] });
    const html = renderRoom({
      room: baseRoom,
      user: { username: 'nikhil', token: 'jwt' },
      joined: true,
      pending: false,
      onJoinRoom: jest.fn(),
    });
    expect(html).toContain('This call is full');
    expect(html).toContain('6/6 in the call now');
    expect(html).toContain('disabled=""');
  });

  test('TC-4: active single-participant call shows waiting notice and controls', () => {
    mockUseLiveRoom.mockReturnValue({
      ...mockUseLiveRoom(),
      session: 's1',
      participants: [{ id: 's1', name: 'nikhil', hand: false }],
    });
    const html = renderRoom({
      room: baseRoom,
      user: { username: 'nikhil', token: 'jwt' },
      joined: true,
      pending: false,
      onJoinRoom: jest.fn(),
    });
    expect(html).toContain('1 in the call');
    expect(html).toContain('Waiting for another reader to join');
    expect(html).toContain('Turn on microphone');
    expect(html).toContain('Raise hand');
    expect(html).toContain('Leave call');
  });

  test('TC-5: renders remote participant tile with "Lower hand" when local hand is raised', () => {
    mockUseLiveRoom.mockReturnValue({
      ...mockUseLiveRoom(),
      session: 's1',
      participants: [
        { id: 's1', name: 'nikhil', hand: true },
        { id: 's2', name: 'krish', hand: false, mic: true, camera: false },
      ],
      remote: { s2: { state: 'connected' } },
    });
    const html = renderRoom({
      room: baseRoom,
      user: { username: 'nikhil', token: 'jwt' },
      joined: true,
      pending: false,
      onJoinRoom: jest.fn(),
    });
    expect(html).toContain('2 in the call');
    expect(html).toContain('krish');
    expect(html).toContain('Lower hand');
  });
});
