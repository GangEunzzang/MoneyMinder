import { accountRowText } from './accountRowText';

describe('accountRowText', () => {
  it('게스트에게는 로그인하지 않으면 무엇을 잃는지 정확히 말한다', () => {
    const text = accountRowText({ kind: 'guest' });

    expect(text?.title).toBe('로그인하면 기록을 안전하게 보관해요');
    expect(text?.subtitle).toBe('지금은 앱을 지우거나 폰을 바꾸면 기록을 되찾을 수 없어요');
    expect(text?.subtitle).not.toContain('이 폰에서만');
  });

  it('로그인한 사람에게는 어느 제공자의 어느 계정인지 보여 준다', () => {
    expect(accountRowText({ kind: 'social', provider: 'kakao', name: '별명', email: null })).toEqual({
      title: '카카오 계정으로 로그인했어요',
      subtitle: '별명 · 기록을 계정에 보관하고 있어요',
    });
    expect(accountRowText({ kind: 'social', provider: 'google', name: '이름', email: 'someone@example.com' })?.subtitle)
      .toBe('someone@example.com · 기록을 계정에 보관하고 있어요');
  });

  it('이름도 이메일도 모르면 제공자만 말한다', () => {
    expect(accountRowText({ kind: 'social', provider: 'naver' })).toEqual({
      title: '네이버 계정으로 로그인했어요',
      subtitle: '기록을 계정에 보관하고 있어요',
    });
  });

  it.each(['unknown', 'expired', 'signedOut'] as const)('%s 상태에서는 줄을 그리지 않는다', (kind) => {
    expect(accountRowText({ kind })).toBeNull();
  });
});
