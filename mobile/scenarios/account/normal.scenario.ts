import type * as Options from '@/features/auth/ui/useLoginOptions';
import { accountRowText } from '@/features/auth/ui/accountRowText';
import { conflictCopy, guestChoice, signedInFlash } from '@/features/auth/ui/loginCopy';

import { Person, Phone } from '../phone';
import { savedOn, signInTo } from '../server';
import { book, expectSameAsServer, furnish, joinedGroup, newPhone, nicknameIn, personWith, signups } from './helpers';

describe('계정 · 기본', () => {
  it('새 폰은 게스트로 시작하고, 적은 기록은 껐다 켜도 그대로다', async () => {
    const phone = new Phone();
    await phone.open();
    await phone.record({ amount: 4500, merchant: '카페' });
    await phone.open();

    expect(phone.account.kind).toBe('guest');
    expect(phone.merchants).toEqual(['카페']);
    expect((await savedOn(phone.guest()!)).records).toHaveLength(1);
    expect(phone.refused).toEqual([]);
  });

  it.each(['kakao', 'google', 'apple'] as const)('%s 로그인은 앱을 껐다 켜도 이어진다', async (provider) => {
    const phone = new Phone();
    const person = new Person();
    await phone.open();
    await phone.record({ amount: 4500, merchant: '카페' });
    await phone.login(person, provider);
    await phone.open();

    expect(phone.account).toMatchObject({ kind: 'social', provider });
    expect(phone.merchants).toEqual(['카페']);
    expect(phone.requests.filter((r) => r.path === '/api/v1/users/signup')).toHaveLength(1);
  });

  it('기록 · 결제수단 · 고정지출 · 예산 · 미션 · 직접 만든 카테고리가 이어지고 다른 폰에서도 보인다', async () => {
    const phone = await newPhone('카페');
    const person = new Person();
    await furnish(phone, '나');
    const before = book(phone);

    expect(await phone.login(person)).toEqual({ kind: 'signedIn', link: 'LINKED' });
    expect(book(phone)).toEqual(before);
    await phone.open();
    expect(book(phone)).toEqual(before);
    await expectSameAsServer(phone, person.account!);

    const second = await newPhone();
    await second.login(person);
    expect(book(second)).toEqual(before);
    expect(before).toMatchObject({ budget: 777_000, customCategories: ['나취미'] });
    expect(before.records).toContain('나책방|12000|나취미|나카드');
    expect(phone.refused).toEqual([]);
  });

  it('같은 계정으로 돌아오면 가계부가 모두 돌아온다', async () => {
    const phone = await newPhone();
    const person = new Person();
    await furnish(phone, '나');
    await phone.login(person);
    const before = book(phone);
    expect(await phone.logout()).toBe(0);
    expect(phone.merchants).toEqual([]);
    await phone.login(person);

    expect(book(phone)).toEqual(before);
    await expectSameAsServer(phone, person.account!);
  });

  it('껐다 켜도 로그아웃한 채이고 게스트 계정이 새로 생기지 않는다', async () => {
    const phone = await newPhone('카페');
    const person = new Person();
    await phone.login(person);
    await phone.logout();
    const before = signups(phone);
    await phone.open();
    await phone.open();

    expect(phone.account).toEqual({ kind: 'signedOut', provider: 'kakao' });
    expect(phone.guest()).toBeNull();
    expect(signups(phone)).toBe(before);
    expect(phone.merchants).toEqual([]);
    await phone.login(person);
    expect(phone.merchants).toEqual(['카페']);
  });

  it('게스트가 탈퇴하면 서버에서 지워지고, 새 게스트로 빈 가계부에서 시작한다', async () => {
    const phone = await newPhone();
    await furnish(phone, '나');
    const old = phone.guest()!;
    await phone.withdraw();
    expect(await signInTo(old)).toBeNull();
    await phone.open();
    await phone.record({ amount: 100, merchant: '새가게' });
    await phone.open();

    expect(phone.guest()!.email).not.toBe(old.email);
    expect(phone.merchants).toEqual(['새가게']);
    expect(book(phone)).toMatchObject({ budget: 1_200_000, customCategories: [] });
    await expectSameAsServer(phone, phone.guest()!);
  });

  it('로그인 권유와 게스트로 쓰는 길은 게스트 · 로그인 · 로그아웃 상태마다 맞게 바뀐다', async () => {
    const phone = await newPhone('카페');
    const seen = () => [accountRowText(phone.account) != null, guestChoice(true, phone.account.kind)?.action ?? null];
    expect(seen()).toEqual([true, 'close']);
    await phone.login(new Person());
    expect(accountRowText(phone.account)).toBeNull();
    await phone.logout();
    expect(seen()).toEqual([false, 'startOver']);
    await phone.startOverAsGuest();
    expect(seen()).toEqual([true, 'close']);
  });

  it('기록이 있는 계정으로 로그인하면 계정과 폰의 기록 수를 맞게 알려 주고 묻는다', async () => {
    const person = await personWith('하나', '둘');
    const phone = await newPhone('폰가게');
    phone.app.recurring.useRecurring.setState({ items: [] });
    phone.app.ledger.useLedger.setState((s) => ({ transactions: s.transactions.filter((t) => t.source !== 'recurring') }));
    const account = await savedOn(person.account!);
    const total = account.records.length + account.autoRecords.length;
    const result = await phone.login(person, 'kakao', 'phone');

    expect(result).toMatchObject({ kind: 'conflict', accountRecords: total, phoneRecords: 1 });
    expect(conflictCopy(total, 1).message).toBe(`계정의 기록 ${total}건을 불러와요.\n이 폰의 기록 1건은 지워져요.`);
  });

  it('새 계정에 연결하면 연결했다고, 쓰던 계정으로 돌아오면 로그인했다고 말한다', async () => {
    const phone = await newPhone('카페');
    const person = new Person();
    const flash = async () => {
      const result = await phone.login(person);

      return result.kind === 'signedIn' ? signedInFlash('카카오', result.link === 'LINKED') : result.kind;
    };

    expect(await flash()).toBe('기록을 카카오 계정에 연결했어요');
    await phone.logout();
    expect(await flash()).toBe('카카오로 로그인했어요');
  });

  it('로그인 화면에는 서버가 켜 둔 로그인만 보이고 검수 전인 네이버는 보이지 않는다', async () => {
    const phone = new Phone();
    phone.extras.options = () => {
      /* eslint-disable @typescript-eslint/no-require-imports */
      const React = require('react') as typeof import('react');
      const renderer = require('react-test-renderer') as { create: (e: unknown) => { unmount: () => void } };
      const { useLoginOptions } = require('@/features/auth/ui/useLoginOptions') as typeof Options;
      /* eslint-enable @typescript-eslint/no-require-imports */
      const seen: string[][] = [];
      const Screen = () => {
        seen.push(useLoginOptions());

        return null;
      };

      return { seen, show: () => renderer.create(React.createElement(Screen)) };
    };
    await phone.open();
    const { seen, show } = phone.extra<{ seen: string[][]; show: () => { unmount: () => void } }>('options');
    const screen = show();
    await phone.quiet();
    screen.unmount();

    expect(phone.requests).toContainEqual({ method: 'GET', path: '/api/v1/auth/providers', status: 200 });
    expect(seen.at(-1)!.filter((name) => name !== 'apple')).toEqual(['kakao', 'google']);
  });

  it('닉네임을 바꾸면 껐다 켜도 남고 공유 그룹 멤버에게 그 이름으로 보인다', async () => {
    const phone = await newPhone();
    const group = await joinedGroup(phone);
    phone.app.app.useAppState.getState().editProfile({ nickname: '짠순이' });
    await phone.quiet();
    await phone.open();

    expect(phone.app.app.useAppState.getState().nickname).toBe('짠순이');
    expect(await nicknameIn(phone, group)).toBe('짠순이');
  });

  it('이메일 · 한 줄 소개는 이 기기에만 남고 서버로 나가지 않는다', async () => {
    const phone = await newPhone();
    const sent: string[] = [];
    const request = phone.request.bind(phone);
    phone.request = (method, path, init) => {
      sent.push(String(init?.body ?? ''));

      return request(method, path, init);
    };
    phone.app.app.useAppState.getState().editProfile({ nickname: '짠순이', email: 'only-here@example.test', bio: '이 폰에만 있는 소개' });
    await phone.quiet();
    await phone.open();

    expect(phone.app.app.useAppState.getState()).toMatchObject({ email: 'only-here@example.test', bio: '이 폰에만 있는 소개' });
    expect(sent.some((body) => body.includes('짠순이'))).toBe(true);
    expect(sent.filter((body) => body.includes('only-here') || body.includes('이 폰에만'))).toEqual([]);
  });
});
