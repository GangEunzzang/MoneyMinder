import { conflictMessage, guestChoice, noticeFor } from './loginCopy';

describe('noticeFor', () => {
  it('브라우저를 닫았거나 로그인됐으면 아무 말도 하지 않는다', () => {
    expect(noticeFor({ kind: 'cancelled' })).toBeNull();
    expect(noticeFor({ kind: 'signedIn', link: 'NONE' })).toBeNull();
  });

  it('서버에 닿지 못한 것과 로그인이 거절된 것을 다르게 말한다', () => {
    expect(noticeFor({ kind: 'failed', reason: 'x', offline: true })?.heading).toBe('연결할 수 없어요');
    expect(noticeFor({ kind: 'failed', reason: 'x', offline: false })?.heading).toBe('로그인하지 못했어요');
  });
});

describe('conflictMessage', () => {
  it('양쪽의 실제 건수를 넣는다', () => {
    expect(conflictMessage(1215, 48)).toBe('계정의 기록 1,215건을 쓰고, 이 폰의 기록 48건은 지워져요.');
  });
});

describe('guestChoice', () => {
  it('처음 쓰는 사람은 로그인 없이 시작할 수 있다', () => {
    expect(guestChoice(false, 'unknown')).toEqual({ label: '로그인 없이 쓰기', action: 'start' });
    expect(guestChoice(false, 'guest')).toEqual({ label: '로그인 없이 쓰기', action: 'start' });
  });

  it('메뉴에서 온 게스트는 닫고 돌아간다', () => {
    expect(guestChoice(true, 'guest')).toEqual({ label: '나중에 하기', action: 'close' });
  });

  it('로그아웃한 사람이 고르면 그때 게스트로 새로 시작한다', () => {
    expect(guestChoice(true, 'signedOut')).toEqual({ label: '로그인 없이 쓰기', action: 'startOver' });
  });

  it('세션이 끝난 기기에는 게스트 문이 없다', () => {
    expect(guestChoice(true, 'expired')).toBeNull();
  });
});
