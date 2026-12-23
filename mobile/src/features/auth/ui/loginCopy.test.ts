import { conflictCopy, guestChoice, noticeFor, signedInFlash } from './loginCopy';

describe('noticeFor', () => {
  it('브라우저를 닫았거나 로그인됐으면 아무 말도 하지 않는다', () => {
    expect(noticeFor({ kind: 'cancelled' })).toBeNull();
    expect(noticeFor({ kind: 'signedIn', link: 'NONE' })).toBeNull();
  });

  it('서버에 닿지 못한 것과 로그인이 거절된 것을 다르게 말한다', () => {
    expect(noticeFor({ kind: 'failed', reason: 'x', offline: true })?.heading).toBe('서버에 연결하지 못했어요');
    expect(noticeFor({ kind: 'failed', reason: 'x', offline: false })?.heading).toBe('로그인하지 못했어요');
  });

  it('다른 방법으로 가입한 이메일이나 이메일 미동의는 풀 방법을 말한다', () => {
    expect(
      noticeFor({ kind: 'failed', reason: 'EMAIL_REGISTERED_WITH_OTHER_LOGIN', offline: false })?.heading,
    ).toBe('이미 다른 방법으로 가입한 이메일이에요');
    expect(noticeFor({ kind: 'failed', reason: 'OAUTH2_PROFILE_INCOMPLETE', offline: false })?.heading).toBe(
      '이메일을 받지 못했어요',
    );
  });
});

describe('conflictCopy', () => {
  it('양쪽의 실제 건수를 넣고, 일어날 일을 먼저 말한다', () => {
    expect(conflictCopy(1215, 48)).toEqual({
      title: '이 계정에 이미 기록이 있어요',
      message: '계정의 기록 1,215건을 불러와요.\n이 폰의 기록 48건은 지워져요.',
      confirm: '불러오기',
    });
  });

  it('지워지는 자산이 있으면 함께 말하고, 기록이 없으면 자산만 말한다', () => {
    expect(conflictCopy(0, 3, 1).message).toBe('이 폰의 기록 3건 · 자산 1개가 지워져요.\n계정에는 기록이 없어요.');
    expect(conflictCopy(5, 0, 2).message).toBe('계정의 기록 5건을 불러와요.\n이 폰의 자산 2개는 지워져요.');
  });

  it('계정이 비어 있으면 잃는 것을 먼저 말한다', () => {
    expect(conflictCopy(0, 3)).toEqual({
      title: '이미 가입한 계정이에요',
      message: '이 폰의 기록 3건이 지워져요.\n계정에는 기록이 없어요.',
      confirm: '로그인',
    });
  });
});

describe('signedInFlash', () => {
  it('계정에 붙었으면 연결한 것을, 아니면 로그인한 것을 말한다', () => {
    expect(signedInFlash('카카오', true)).toBe('기록을 카카오 계정에 연결했어요');
    expect(signedInFlash('카카오', false)).toBe('카카오로 로그인했어요');
  });
});

describe('guestChoice', () => {
  it('처음 쓰는 사람은 로그인 없이 시작할 수 있다', () => {
    expect(guestChoice(false, 'unknown')).toEqual({ label: '로그인 없이 시작하기', action: 'start' });
    expect(guestChoice(false, 'guest')).toEqual({ label: '로그인 없이 시작하기', action: 'start' });
  });

  it('메뉴에서 온 게스트는 닫고 돌아간다', () => {
    expect(guestChoice(true, 'guest')).toEqual({ label: '로그인 없이 계속 쓰기', action: 'close' });
  });

  it('로그아웃한 사람이 고르면 그때 게스트로 새로 시작한다', () => {
    expect(guestChoice(true, 'signedOut')).toEqual({ label: '로그인 없이 시작하기', action: 'startOver' });
  });

  it('세션이 끝난 기기에는 게스트 문이 없다', () => {
    expect(guestChoice(true, 'expired')).toBeNull();
  });
});
