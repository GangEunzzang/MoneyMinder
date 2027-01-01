import type * as React from 'react';

import { portfolioParts, project, refund } from '@/features/invest/model/calc';
import { faqOf, pensionRules, portfolioRule, textOf } from '@/features/invest/model/content';
import { emergencyProgress, room } from '@/features/invest/model/plan';
import { contribution } from '@/features/invest/model/policy';
import { averageLabel, balance } from '@/features/invest/model/surplus';

import { Phone } from '../phone';
import {
  addToAllocation,
  amounts,
  flow,
  invest,
  investOn,
  investPhone,
  investSettled,
  monthsAgo,
  openInvest,
  phoneWithSurplus,
  PROFILE,
  readiness,
  saveAllocation,
  saveEmergency,
  slices,
  THIS_YEAR,
  withInvest,
} from './helpers';

// react-native 는 그릴 때마다 모듈을 새로 찾는다. 폰 안팎이 같은 react 를 쓰지 않으면 화면이 그려지지 않는다.
jest.mock('react', () => {
  const shared = globalThis as { __react?: unknown };

  return (shared.__react ??= jest.requireActual('react'));
});
jest.mock('react-native-reanimated', () => ({ ...jest.requireActual('react-native-reanimated/mock'), useReducedMotion: () => true }));
jest.mock('expo-router', () => ({
  router: { push: () => undefined, back: () => undefined },
  useFocusEffect: () => undefined,
  Stack: { Screen: () => null },
}));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

type Shown = { text: () => string; press: (label: string) => void; pick: (value: string) => void };
type Node = { props: Record<string, unknown>; children: (Node | string)[] };

/* eslint-disable @typescript-eslint/no-require-imports */
const SCREENS: Record<'tab' | 'refund' | 'compare', () => { default: React.ComponentType }> = {
  tab: () => require('@/app/(tabs)/invest'),
  refund: () => require('@/app/invest/refund'),
  compare: () => require('@/app/invest/compare'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

const drawn: { unmount: () => void }[] = [];

/** 이 폰의 저장소로 실제 화면을 그려 글자를 읽는다. */
function withScreen(phone: Phone, name: keyof typeof SCREENS): void {
  phone.extras[name] = () => {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const react = require('react') as typeof import('react');
    const renderer = require('react-test-renderer') as {
      act: (run: () => void) => void;
      create: (e: unknown) => { root: Node & { findAll: (f: (n: Node) => boolean) => Node[] }; unmount: () => void };
    };
    /* eslint-enable @typescript-eslint/no-require-imports */
    const Screen = SCREENS[name]().default;

    return (): Shown => {
      const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
      const acting = (run: () => void) => {
        env.IS_REACT_ACT_ENVIRONMENT = true;
        renderer.act(run);
        env.IS_REACT_ACT_ENVIRONMENT = false;
      };
      let tree!: ReturnType<typeof renderer.create>;
      acting(() => {
        tree = renderer.create(react.createElement(Screen));
      });
      drawn.push({ unmount: () => acting(() => tree.unmount()) });
      const read = (node: Node | string): string => (typeof node === 'string' ? node : node.children.map(read).join(' '));

      return {
        text: () => read(tree.root),
        pick: (value) =>
          acting(() => (tree.root.findAll((n) => Array.isArray(n.props.items) && !!n.props.onChange)[0].props.onChange as (v: string) => void)(value)),
        press: (label) =>
          acting(() => (tree.root.findAll((n) => n.props.label === label && !!n.props.onPress)[0].props.onPress as () => void)()),
      };
    };
  };
}

afterEach(() => drawn.splice(0).forEach((screen) => screen.unmount()));

const show = (phone: Phone, name: keyof typeof SCREENS) => phone.extra<() => Shown>(name)();

describe('투자 — 기본 흐름', () => {
  describe('남는 돈', () => {
    it('지난 두 달에 적은 수입과 지출의 달 평균 차이가 매달 남는 돈으로 나온다', async () => {
      const phone = await investPhone();
      await flow(phone, monthsAgo(1), 3_000_000, 1_800_000);
      await flow(phone, monthsAgo(2), 2_600_000, 1_200_000);
      await openInvest(phone);
      const { source, surplus } = invest(phone);

      expect(source).toBe('server');
      expect(surplus).toMatchObject({ income: 2_800_000, expense: 1_500_000, average: 1_300_000, enough: true, recorded: 2 });
      expect(averageLabel(surplus!)).toBe('기록이 있는 2개월 평균');
    });

    it('지난달 기록을 고치거나 지우면 앱을 다시 켰을 때 남는 돈도 따라 바뀐다', async () => {
      const phone = await phoneWithSurplus();
      const { update } = phone.app.ledger.useLedger.getState();
      const [older, newer] = phone.records.filter((t) => t.merchant === '생활비');

      update(older.id, { amount: 1_000_000 });
      await phone.quiet();
      await openInvest(phone);
      expect(invest(phone).surplus!.average).toBe(1_600_000);

      phone.app.ledger.useLedger.getState().remove(newer.id);
      await phone.quiet();
      await openInvest(phone);
      expect(invest(phone).surplus!.average).toBe(2_500_000);
    });

    it('지난달 기록을 더하면 앱을 다시 켜지 않아도 남는 돈이 바뀐다 (#322)', async () => {
      const phone = await phoneWithSurplus();
      withScreen(phone, 'tab');
      await openInvest(phone);
      await flow(phone, monthsAgo(1), 1_000_000, 0);
      show(phone, 'tab');
      await phone.quiet();

      expect(invest(phone).surplus!.average).toBe(1_700_000);
    });

    it('두 달만 기록했으면 생활비 확인 줄도 최근 3개월이 아니라 기록이 있는 2개월 평균이라고 쓴다 (#318)', async () => {
      const phone = await phoneWithSurplus();
      withScreen(phone, 'tab');
      await openInvest(phone);
      const text = show(phone, 'tab').text();

      expect(text).toContain('기록이 있는 2개월 평균');
      expect(text).toContain('1,800,000원');
      expect(text).not.toContain('최근 3개월');
    });
  });

  describe('내 조건', () => {
    it('저장한 나이 · 총급여 · 일하는 형태 · 무주택이 서버에 남고, 고친 뒤 다시 켜도 고친 값이다', async () => {
      const phone = await investPhone();
      expect(invest(phone).profile).toBeNull();

      await invest(phone).saveProfile(PROFILE);
      expect((await investOn(phone.guest()!)).profile).toMatchObject({
        birthYear: THIS_YEAR - 27,
        annualSalary: 30_000_000,
        workType: 'SME',
        homeless: true,
      });

      const edited = { age: 41, salary: 72_000_000, work: 'self', homeless: false } as const;
      await invest(phone).saveProfile(edited);
      await openInvest(phone);

      expect(invest(phone).profile).toEqual(edited);
      expect(invest(phone).unsynced).toBe(false);
    });

    it('일하는 형태 네 가지가 모두 고른 그대로 돌아온다', async () => {
      const phone = await investPhone();
      const back: string[] = [];

      for (const work of ['employee', 'sme', 'self', 'none'] as const) {
        await invest(phone).saveProfile({ ...PROFILE, work });
        await openInvest(phone);
        back.push(invest(phone).profile!.work);
      }

      expect(back).toEqual(['employee', 'sme', 'self', 'none']);
    });
  });

  describe('청년미래적금', () => {
    it('조건을 넣기 전에는 입력이 필요하다고 하고, 넣으면 바로 내 유형과 기여금으로 바뀐다', async () => {
      const phone = await investPhone();
      expect(invest(phone).policy).toMatchObject({ age: 'needInput', income: 'needInput', type: 'unknown', monthlyLimit: 500_000, months: 36 });

      await invest(phone).saveProfile(PROFILE);
      const preferred = invest(phone).policy!;
      expect(preferred).toMatchObject({ age: 'met', income: 'met', household: 'selfCheck', type: 'preferred', rate: 0.12 });
      expect(contribution(500_000, preferred.months, preferred.rate)).toBe(2_160_000);

      await invest(phone).saveProfile({ ...PROFILE, work: 'employee' });
      const general = invest(phone).policy!;
      expect(general).toMatchObject({ type: 'general', rate: 0.06 });
      expect(contribution(300_000, general.months, general.rate)).toBe(648_000);
    });

    it('나이나 소득이 맞지 않으면 맞지 않는 쪽만 알려 주고 기여금은 0원이다', async () => {
      const phone = await investPhone();

      await invest(phone).saveProfile({ ...PROFILE, age: 45 });
      expect(invest(phone).policy).toMatchObject({ age: 'notMet', income: 'met', type: 'ineligible', rate: 0 });

      await invest(phone).saveProfile({ ...PROFILE, salary: 90_000_000 });
      expect(invest(phone).policy).toMatchObject({ age: 'met', income: 'notMet', type: 'ineligible', rate: 0 });
    });
  });

  describe('비상금', () => {
    it('6개월 · 모은 돈 300만 · 매달 30만이면 780만원 남고 26개월 걸리며, 다시 켜도 그대로다', async () => {
      const phone = await phoneWithSurplus();
      await saveEmergency(phone, 6, 3_000_000, 300_000);
      await openInvest(phone);
      const { plan, surplus } = invest(phone);

      expect(plan).toMatchObject({ emergencyMonths: 6, emergencySaved: 3_000_000 });
      expect(slices(phone)).toEqual({ emergency: 300_000 });
      expect(
        emergencyProgress({ expense: surplus!.expense, months: 6, saved: 3_000_000, monthly: 300_000 }),
      ).toEqual({ target: 10_800_000, left: 7_800_000, filled: false, monthsToFill: 26 });
      expect(room(surplus!.average, plan.allocation).left).toBe(900_000);
    });

    it('비상금을 다시 정해도 배분에 비상금 줄은 하나고 다른 종류는 그대로다', async () => {
      const phone = await phoneWithSurplus();
      await saveEmergency(phone, 3, 0, 100_000);
      await addToAllocation(phone, 'isa');
      await saveAllocation(phone, { isa: 200_000 });
      await saveEmergency(phone, 12, 500_000, 400_000);

      expect(amounts((await investOn(phone.guest()!)).plan)).toEqual({ emergency: 400_000, isa: 200_000 });
    });
  });

  describe('내 배분', () => {
    it('투자 종류를 넣고 금액을 정하면 나누지 않은 돈이 그만큼 줄고, 0원으로 바꾸면 빠진다', async () => {
      const phone = await phoneWithSurplus();
      await saveEmergency(phone, 3, 0, 300_000);
      await addToAllocation(phone, 'isa');
      await addToAllocation(phone, 'etf-global');
      expect(invest(phone).plan.allocation.map((s) => s.label)).toEqual(['비상금', 'ISA', '해외 지수 ETF']);

      await saveAllocation(phone, { isa: 300_000, 'etf-global': 100_000 });
      await openInvest(phone);
      expect(slices(phone)).toEqual({ emergency: 300_000, isa: 300_000, 'etf-global': 100_000 });
      expect(room(invest(phone).surplus!.average, invest(phone).plan.allocation)).toMatchObject({ total: 700_000, left: 500_000, over: 0 });

      await saveAllocation(phone, { isa: 0 });
      await openInvest(phone);
      expect(slices(phone)).toEqual({ emergency: 300_000, 'etf-global': 100_000 });
    });

    it('배분 화면에 처음부터 있는 「저축」 · 「투자」 줄에 금액을 적어도 서버에 저장된다 (#321)', async () => {
      const phone = await phoneWithSurplus();
      await saveAllocation(phone, { emergency: 300_000, saving: 400_000, invest: 200_000 });

      expect(phone.refused).toEqual([]);
      expect(amounts((await investOn(phone.guest()!)).plan)).toEqual({ emergency: 300_000, saving: 400_000, invest: 200_000 });
    });

    it('「저축」 줄에 금액을 적은 뒤에 고친 비상금 계획도 서버에 저장된다 (#321)', async () => {
      const phone = await phoneWithSurplus();
      await saveAllocation(phone, { saving: 400_000 });
      await saveEmergency(phone, 6, 1_000_000, 100_000);
      await openInvest(phone);

      expect((await investOn(phone.guest()!)).plan).toMatchObject({ emergencyMonths: 6, emergencySaved: 1_000_000 });
    });
  });

  describe('세액공제 환급', () => {
    it('올해 넣은 돈을 저장하면 다시 켜도 남고, 총급여 5,500만원까지 16.5% · 넘으면 13.2%로 계산한다', async () => {
      const phone = await investPhone();
      await invest(phone).savePlan({ pensionPaid: 6_000_000 });
      await openInvest(phone);
      const { content, plan } = invest(phone);
      const rules = pensionRules(content);

      expect(plan).toMatchObject({ pensionPaid: 6_000_000, pensionYear: THIS_YEAR });
      expect(refund(plan.pensionPaid, 55_000_000, rules)).toEqual({ rate: 0.165, amount: 990_000 });
      expect(refund(plan.pensionPaid, 55_000_001, rules)).toEqual({ rate: 0.132, amount: 792_000 });
      expect(rules).toMatchObject({ savingsLimit: 6_000_000, totalLimit: 9_000_000 });
    });

    it('환급 계산을 저장하면 절세 계좌 비교에 넣은 돈과 돌려받을 돈이 나온다', async () => {
      const phone = withInvest(new Phone());
      withScreen(phone, 'compare');
      await openInvest(phone);
      await invest(phone).saveProfile(PROFILE);
      await invest(phone).savePlan({ pensionPaid: 6_000_000 });

      expect(show(phone, 'compare').text()).toContain('올해 넣은 돈 600만원 · 돌려받을 돈 99만원');
    });

    it('환급 저장 안내가 약속한 남은 한도가 절세 계좌 비교에 있다 (#318)', async () => {
      const phone = withInvest(new Phone());
      withScreen(phone, 'refund');
      withScreen(phone, 'compare');
      await openInvest(phone);
      const calculator = show(phone, 'refund');
      calculator.press('올해 넣은 돈으로 저장');
      const compared = show(phone, 'compare').text();

      expect(calculator.text()).toContain('올해 넣은 돈을 저장했어요');
      expect(compared).toContain('절세 계좌 비교');
      expect({ promised: calculator.text().includes('남은 한도를 볼 수 있어요'), shown: compared.includes('남은 한도') }).not.toEqual({
        promised: true,
        shown: false,
      });
    });

    it('내 조건 없이 「초과」 구간을 고르면 절세 계좌 비교도 13.2%로 계산하고, 다시 켜도 그대로다 (#322)', async () => {
      const phone = withInvest(new Phone());
      withScreen(phone, 'refund');
      withScreen(phone, 'compare');
      await openInvest(phone);
      await invest(phone).savePlan({ pensionPaid: 6_000_000 });
      show(phone, 'refund').pick('high');
      await openInvest(phone);
      const compared = show(phone, 'compare').text();

      expect(compared).toContain('돌려받을 돈 79만원');
      expect(compared).toMatch(/올해 남은 한도\s+300만원/);
    });
  });

  describe('적립 시뮬레이션', () => {
    it('내 기준으로 고른 유형이 다시 켜도 남고, 어느 유형이든 구성 비율의 합은 100%다', async () => {
      const phone = await investPhone();
      expect(invest(phone).plan.portfolio).toBe('balanced');

      await invest(phone).savePlan({ portfolio: 'growth' });
      await openInvest(phone);
      const { content, plan } = invest(phone);
      const sums = (['stable', 'balanced', 'growth'] as const).map((kind) =>
        portfolioParts(portfolioRule(content, kind).shares).reduce((sum, p) => sum + p.ratio, 0),
      );

      expect(plan.portfolio).toBe('growth');
      expect(sums).toEqual([100, 100, 100]);
    });

    it('기간을 늘리면 넣은 원금은 달 수만큼 늘고, 성장형의 가정 범위가 안정형보다 넓다', async () => {
      const phone = await investPhone();
      const { content } = invest(phone);
      const spread = (kind: 'stable' | 'growth') => {
        const { low, high } = portfolioRule(content, kind);
        const result = project(200_000, 10, low, high);

        return result.high[10] - result.low[10];
      };

      expect(project(200_000, 5, 0, 0)).toMatchObject({ principal: [0, 2_400_000, 4_800_000, 7_200_000, 9_600_000, 12_000_000] });
      expect(spread('growth')).toBeGreaterThan(spread('stable'));
    });
  });

  describe('투자 정보', () => {
    it('투자 종류 14가지가 모두 묶음에 들어 있고 상세가 빠짐없이 열린다', async () => {
      const phone = await investPhone();
      const { content, products } = invest(phone);
      const groups = content.groups.map((g) => g.id);

      for (const { id } of products) await invest(phone).loadProduct(id);
      const { details } = invest(phone);

      expect(products).toHaveLength(14);
      expect(products.filter((p) => !groups.includes(p.group))).toEqual([]);
      expect(products.filter((p) => !details[p.id]?.source || details[p.id]?.name !== p.name)).toEqual([]);
      expect(products.filter((p) => p.route).map((p) => p.id)).toEqual(['youth']);
      expect(products.filter((p) => !p.route && details[p.id]!.facts.length === 0)).toEqual([]);
    });

    it('용어 풀이에 빈 뜻이 없고, 화면 문구의 숫자 자리가 모두 채워진다', async () => {
      const phone = await investPhone();
      const { content } = invest(phone);
      const terms = content.glossary.flatMap((g) => g.items);

      expect(terms.length).toBeGreaterThanOrEqual(15);
      expect(terms.filter((t) => !t.term.trim() || !t.text.trim())).toEqual([]);
      expect(Object.keys(content.texts).filter((key) => /^$|[{}]/.test(textOf(content, key)))).toEqual([]);
      expect(faqOf(content, 'policy.youth.faq')).toHaveLength(3);
    });

    it('시장 지표는 금리를 발표일과 함께 보여 주고, 시세를 못 받으면 지어내지 않는다', async () => {
      const phone = await investPhone();
      await invest(phone).loadMarket();
      const { quotes, rates } = invest(phone).market!;

      expect(rates.map((r) => r.label)).toEqual(['한국은행 기준금리', '신규 정기예금 평균']);
      expect(rates.filter((r) => !(r.value > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(r.asOf))).toEqual([]);
      expect(quotes).toEqual([]);
    });

    it('투자 정보가 그대로면 다시 켤 때 내용을 또 내려받지 않는다', async () => {
      const phone = await investPhone();
      const downloads = () => phone.requests.filter((r) => r.path === '/api/v1/invest-contents').length;
      expect(downloads()).toBe(1);

      await openInvest(phone);
      await openInvest(phone);

      expect(downloads()).toBe(1);
    });
  });

  it('투자 준비에서 확인한 생활비와 빚은 앱을 다시 켜도 확인한 채다', async () => {
    const phone = await phoneWithSurplus();
    readiness(phone).checkExpense();
    readiness(phone).setDebt('has');
    await phone.quiet();
    await openInvest(phone);

    expect(readiness(phone)).toMatchObject({ expenseChecked: true, debt: 'has' });
    expect(balance(invest(phone).surplus!.average)).toMatchObject({ kind: 'surplus', spendable: 1_200_000 });
  });

  it('저장 단추를 빠르게 여러 번 눌러도 마지막에 고른 값이 서버에 남는다', async () => {
    const phone = await investPhone();
    const { savePlan } = invest(phone);
    await Promise.all([1, 6, 3, 12, 9].map((emergencyMonths) => savePlan({ emergencyMonths })));
    await investSettled(phone);

    expect((await investOn(phone.guest()!)).plan.emergencyMonths).toBe(9);
    expect(invest(phone)).toMatchObject({ unsynced: false, plan: { emergencyMonths: 9 } });
  });
});
