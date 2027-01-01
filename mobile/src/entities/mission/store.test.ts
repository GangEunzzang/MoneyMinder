import { api } from '@/shared/lib/api';

import { useMissions } from './store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@/shared/lib/api', () => ({
  ...jest.requireActual('@/shared/lib/api'),
  api: {
    missions: { start: jest.fn(), update: jest.fn(), stop: jest.fn() },
    missionReminders: { save: jest.fn() },
  },
}));

const missions = jest.mocked(api.missions);

beforeEach(() => {
  jest.clearAllMocks();
  missions.update.mockResolvedValue(undefined as never);
  useMissions.setState(useMissions.getInitialState(), true);
});

describe('주 목표일과 무지출 미션의 목표는 같은 값이다', () => {
  it('설정에서 주 목표일을 바꾸면 무지출 미션의 목표도 바뀌고 서버에 올라간다', () => {
    useMissions.setState({ serverIds: { 'no-spend': 7 } });

    useMissions.getState().configure({ weeklyGoal: 6 });

    expect(useMissions.getState().active.find((m) => m.id === 'no-spend')?.target).toBe(6);
    expect(missions.update).toHaveBeenCalledWith(7, 6, 'FOREVER', [
      expect.objectContaining({ target: 4 }),
      expect.objectContaining({ target: 6 }),
    ]);
  });

  it('무지출 미션의 목표를 바꾸면 주 목표일도 바뀐다', () => {
    useMissions.getState().update('no-spend', { target: 5 });

    expect(useMissions.getState().weeklyGoal).toBe(5);
  });

  it('다른 미션의 목표는 주 목표일을 건드리지 않는다', () => {
    useMissions.setState((s) => ({
      active: [...s.active, { id: 'cafe-diet', target: 2, period: 'week', startedOn: '2026-12-01' }],
    }));

    useMissions.getState().update('cafe-diet', { target: 1 });

    expect(useMissions.getState().weeklyGoal).toBe(4);
  });

  it('리마인더 시간만 바꾸면 미션은 그대로다', () => {
    useMissions.getState().configure({ remindHour: 20 });

    expect(missions.update).not.toHaveBeenCalled();
    expect(useMissions.getState().weeklyGoal).toBe(4);
  });
});
