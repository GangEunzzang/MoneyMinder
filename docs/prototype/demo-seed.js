(() => {
  const SEEDED = 'moneyminder.demo.seeded';
  const KEYS = /^moneyminder\./;
  // 예시 데이터를 바꾸면 올린다. 전에 왔던 브라우저도 새 예시로 다시 채운다.
  const VERSION = '3';
  const KEEP_DAYS = 7;

  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  function build(today) {
    let s = 20261207;
    const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const between = (a, b, step = 100) => Math.round((a + rnd() * (b - a)) / step) * step;
    const rows = [];
    const add = (date, amount, categoryId, merchant, paymentMethodId = 'shinhan', type = 'expense') =>
      rows.push({ date, amount, categoryId, merchant, paymentMethodId, type });
    const thisMonth = (d) => d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth();
    const noSpend = new Set([1, 2, 3].map((n) => ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - n + 1))));
    noSpend.add(ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 5)));

    const start = new Date(today.getFullYear(), today.getMonth() - 3, 1);
    for (let d = start; d <= today; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      const day = d.getDate();
      const dow = d.getDay();
      const current = thisMonth(d);
      if (day === 25) add(d, 3_200_000, 'salary', '(주)넥스트랩 급여', 'kakao', 'income');
      if (day === 5 && !current) add(d, 17_000, 'subscription', '넷플릭스');
      if (day === 12) add(d, 14_900, 'subscription', '유튜브 프리미엄', 'kb');
      if (day === 25 && !current) add(d, 55_000, 'telecom', 'SKT 통신비', 'kb');
      if (noSpend.has(ymd(d))) continue;
      if (!current && rnd() < 0.12) continue;
      if (dow > 0 && dow < 6) {
        add(d, 1_450, 'transport', '지하철');
        add(d, between(8_000, 12_000, 500), 'food', pick(['한솥도시락', '김밥천국', '본죽', '서브웨이', '맘스터치']));
        if (rnd() < 0.55) add(d, between(2_000, 6_500, 500), 'cafe', pick(['스타벅스', '메가커피', '투썸플레이스', '컴포즈커피']));
      } else {
        if (rnd() < 0.5) add(d, between(18_000, 32_000, 1_000), 'food', pick(['배달의민족', '쿠팡이츠', '요기요']), 'kb');
        if (rnd() < 0.3) add(d, pick([15_000, 28_000]), 'culture', pick(['CGV', '메가박스', '교보문고']), 'kb');
        if (rnd() < 0.35) add(d, between(25_000, 90_000, 1_000), 'food', pick(['이마트', '홈플러스', '마켓컬리']), 'kb');
      }
      if (rnd() < 0.18) add(d, between(12_000, 70_000, 100), 'shopping', pick(['쿠팡', '무신사', '올리브영', '다이소']), 'kb');
      if (rnd() < 0.2) add(d, between(1_500, 6_000, 100), 'living', pick(['GS25', 'CU', '세븐일레븐']));
      if (rnd() < 0.04) add(d, between(4_000, 15_000, 500), 'health', '온누리약국');
    }

    const ledger = {
      state: {
        transactions: rows.map((r, i) => ({
          id: `demo-${i + 1}`,
          type: r.type,
          amount: r.amount,
          categoryId: r.categoryId,
          paymentMethodId: r.paymentMethodId,
          merchant: r.merchant,
          memo: '',
          date: ymd(r.date),
          autoRecorded: false,
          source: 'manual',
          captureKey: null,
          occurredAt: null,
          needsReview: false,
        })),
        budget: 1_500_000,
        categoryBudgets: { food: 450_000, cafe: 80_000, shopping: 200_000 },
        budgetIds: {},
      },
      version: 2,
    };
    const startedOn = ymd(start);
    const app = {
      state: {
        onboarded: true,
        budgetAlerted: [],
        nickname: '머니',
        email: '',
        bio: '',
        notify: { noSpendRemind: true, missionDone: true, badge: true, budgetOver: true, weekly: false, bigSpend: false, marketing: false },
      },
      version: 0,
    };
    const missions = {
      state: {
        active: [
          { id: 'no-spend', target: 2, period: 'week', startedOn },
          { id: 'cafe-diet', target: 5, period: 'week', startedOn },
          { id: 'delivery-cut', target: 2, period: 'week', startedOn },
        ],
        celebrated: [],
        seenBadges: [],
        weeklyGoal: 2,
        remindHour: 21,
        serverIds: {},
      },
      version: 0,
    };

    const bill = (id, name, amount, cycleDay, categoryId, paymentMethodId, autoRecord) => ({
      id, name, amount, cycleDay, categoryId, paymentMethodId, autoRecord, remindBeforeDays: 3, lastRecordedMonth: null,
    });
    const recurring = {
      state: {
        items: [
          bill('netflix', '넷플릭스', 17_000, 5, 'subscription', 'shinhan', true),
          bill('skt', 'SKT 통신비', 55_000, 25, 'telecom', 'kb', true),
          bill('gym', '헬스장', 99_000, 1, 'etc', 'kakao', false),
        ],
      },
      version: 0,
    };

    return {
      'moneyminder.app.v1': JSON.stringify(app),
      'moneyminder.ledger.v2': JSON.stringify(ledger),
      'moneyminder.missions.v1': JSON.stringify(missions),
      'moneyminder.recurring.v1': JSON.stringify(recurring),
    };
  }

  function clear() {
    Object.keys(localStorage).filter((k) => KEYS.test(k)).forEach((k) => localStorage.removeItem(k));
  }

  function fresh() {
    const [version, date] = (localStorage.getItem(SEEDED) ?? '').split('|');

    return version === VERSION && (Date.now() - new Date(date).getTime()) / 86_400_000 < KEEP_DAYS;
  }

  function seed(force) {
    try {
      if (!force && fresh()) return;
      clear();
      Object.entries(build(new Date())).forEach(([k, v]) => localStorage.setItem(k, v));
      localStorage.setItem(SEEDED, `${VERSION}|${ymd(new Date())}`);
    } catch {
      // 저장소가 막힌 브라우저에서는 빈 가계부로 시작한다.
    }
  }

  window.MoneyMinderDemo = { seed };
})();
