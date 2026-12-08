import { conflictCopy, guestChoice, noticeFor } from './loginCopy';

describe('noticeFor', () => {
  it('브라우저를 닫았거나 로그인됐으면 아무 말도 하지 않는다', () => {
    expect(noticeFor({ kind: 'cancelled' })).toBeNull();
    expect(noticeFor({ kind: 'signedIn', link: 'NONE' })).toBeNull();
  });

  it('서버에 닿지 못한 것과 로그인이 거절된 것을 다르게 말한다', () => {
    expect(noticeFor({ kind: 'failed', reason: 'x', offline: true })?.heading).toBe('연결할 수 없어요');
    expect(noticeFor({ kind: 'failed', reason: 'x', offline: false })?.heading).toBe('로그인하지 못했어요');
  });

  it('다른 방법으로 가입한 이메일이나 이메일 미동의는 풀 방법을 말한다', () => {
    expect(
      noticeFor({ kind: 'failed', reason: 'EMAIL_REGISTERED_WITH_OTHER_LOGIN', offline: false })?.heading,
    ).toBe('다른 방법으로 가입한 이메일이에요');
    expect(noticeFor({ kind: 'failed', reason: 'OAUTH2_PROFILE_INCOMPLETE', offline: false })?.heading).toBe(
      '이메일을 받지 못했어요',
    );
  });
});

describe('conflictCopy', () => {
  it('양쪽의 실제 건수를 넣는다', () => {
    expect(conflictCopy(1215, 48)).toEqual({
      title: '이 계정에 이미 기록이 있어요',
      message: '계정의 기록 1,215건을 쓰고, 이 폰의 기록 48건은 지워져요.',
    });
  });

  it('계정이 비어 있으면 잃는 것만 말한다', () => {
    expect(conflictCopy(0, 3)).toEqual({
      title: '이미 가입한 계정이에요',
      message: '계정에는 기록이 없어요. 이 계정으로 들어가면 이 폰의 기록 3건은 지워져요.',
    });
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
