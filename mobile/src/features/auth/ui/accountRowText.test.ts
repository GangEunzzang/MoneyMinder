import { accountRowText } from './accountRowText';

describe('accountRowText', () => {
  it('게스트에게는 로그인하지 않으면 무엇을 잃는지 정확히 말한다', () => {
    expect(accountRowText({ kind: 'guest' })).toEqual({
      title: '로그인하면 기록을 안전하게 보관해요',
      subtitle: '로그인 안 하면 앱 삭제 · 폰 교체 때 기록이 사라져요',
    });
  });

  it('로그인한 사람에게는 줄을 그리지 않는다', () => {
    expect(accountRowText({ kind: 'social', provider: 'kakao', name: '별명', email: null })).toBeNull();
  });

  it.each(['unknown', 'expired', 'signedOut'] as const)('%s 상태에서도 줄을 그리지 않는다', (kind) => {
    expect(accountRowText({ kind })).toBeNull();
  });
});
