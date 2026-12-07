-- 투자 화면의 상품 묶음 · 용어 풀이 · 계산 기준값 · 안내 문구. 앱에 담겨 있던 값을 2026-12-06 기준 그대로 옮긴다.

insert into invest_group (code, label, hint, sort_order, create_time, update_time)
values
    ('SAFE', '원금 지키기', '곧 쓸 돈과 비상금을 두는 곳', 1, now(), now()),
    ('POLICY', '정부 지원', '조건이 맞으면 정부가 보태 주는 상품', 2, now(), now()),
    ('TAX', '절세 계좌', '세금을 돌려받거나 덜 내는 계좌', 3, now(), now()),
    ('MARKET', '시장 투자', '값이 오르내리고 원금을 잃을 수 있어요', 4, now(), now());

insert into invest_glossary_term (group_name, group_order, term, description, sort_order, create_time, update_time)
values
    ('세금', 1, '세액공제', '내야 할 세금에서 바로 빼 주는 거예요. 연금저축에 600만원을 넣고 16.5%를 공제받으면 세금 99만원이 줄어요.', 1, now(), now()),
    ('세금', 1, '소득공제', '세금을 매기는 소득을 줄여 주는 거예요. 줄어드는 세금은 내 세율에 따라 달라요.', 2, now(), now()),
    ('세금', 1, '비과세', '그 수익에는 세금을 아예 매기지 않아요.', 3, now(), now()),
    ('세금', 1, '분리과세', '다른 소득과 합치지 않고 정해진 세율로 따로 내고 끝내요. ISA 에서 한도를 넘는 수익은 9.9%로 분리과세해요.', 4, now(), now()),
    ('세금', 1, '총급여', '세전 연봉에서 식대 같은 비과세 수당을 뺀 금액이에요. 연말정산 서류에 적혀 있어요.', 5, now(), now()),
    ('세금', 1, '금융소득종합과세', '이자와 배당이 한 해 2,000만원을 넘으면 넘는 만큼을 다른 소득과 합쳐 세금을 매겨요.', 6, now(), now()),
    ('상품', 2, 'ETF (상장지수펀드)', '지수를 따라가도록 여러 주식 · 채권을 묶은 펀드예요. 주식처럼 증권 계좌에서 사고팔아요.', 1, now(), now()),
    ('상품', 2, '분배금', 'ETF 가 받은 배당 · 이자를 나눠 주는 돈이에요. 주식의 배당과 같아요.', 2, now(), now()),
    ('상품', 2, '운용 보수', '펀드를 굴려 주는 값으로 해마다 빠지는 돈이에요. 값에 이미 반영돼 따로 내지는 않아요.', 3, now(), now()),
    ('상품', 2, '만기', '약속한 기간이 끝나 원금과 이자를 돌려받는 날이에요.', 4, now(), now()),
    ('위험', 3, '예금자보호', '금융회사가 무너져도 한 곳마다 원금과 이자를 합쳐 1억원까지 돌려받는 제도예요. 펀드 · 주식 · 가상자산은 대상이 아니에요.', 1, now(), now()),
    ('위험', 3, '위험등급', '금융투자상품에 붙는 6단계 등급이에요. 1등급이 가장 위험하고 6등급이 가장 덜 위험해요.', 2, now(), now()),
    ('위험', 3, '원금 손실', '넣은 돈보다 적게 돌려받는 거예요. 값이 내렸을 때 팔면 생겨요.', 3, now(), now()),
    ('위험', 3, '분산 투자', '한 곳에 몰지 않고 여러 자산에 나눠 담는 거예요. 하나가 크게 내려도 전체는 덜 흔들려요.', 4, now(), now()),
    ('위험', 3, '복리', '이자에도 다시 이자가 붙는 거예요. 기간이 길수록 차이가 커져요.', 5, now(), now());

insert into invest_parameter (param_key, value_type, number_value, text_value, min_value, max_value, unit, label, as_of, source, sort_order, create_time, update_time)
values
    ('pension.credit.limit.savings', 'MONEY', 6000000, null, 1000000, 100000000, '원', '연금저축 세액공제 한도 (연)', '2026-12-06', '국세청', 1, now(), now()),
    ('pension.credit.limit.total', 'MONEY', 9000000, null, 1000000, 100000000, '원', '연금저축 + IRP 세액공제 한도 (연)', '2026-12-06', '국세청', 2, now(), now()),
    ('pension.credit.income.line', 'MONEY', 55000000, null, 10000000, 500000000, '원', '공제율이 갈리는 총급여', '2026-12-06', '국세청', 3, now(), now()),
    ('pension.credit.rate.low-income', 'RATE', 0.165, null, 0, 0.5, '비율', '총급여가 기준 이하일 때 공제율', '2026-12-06', '국세청', 4, now(), now()),
    ('pension.credit.rate.high-income', 'RATE', 0.132, null, 0, 0.5, '비율', '총급여가 기준을 넘을 때 공제율', '2026-12-06', '국세청', 5, now(), now()),
    ('portfolio.stable.return.low', 'RATE', 0.01, null, -0.5, 0.5, '비율', '안정형 가정 수익률 하한 (연)', '2026-12-06', null, 6, now(), now()),
    ('portfolio.stable.return.high', 'RATE', 0.04, null, -0.5, 0.5, '비율', '안정형 가정 수익률 상한 (연)', '2026-12-06', null, 7, now(), now()),
    ('portfolio.stable.share.deposit', 'NUMBER', 60, null, 0, 100, '%', '안정형 예·적금 비중', '2026-12-06', null, 8, now(), now()),
    ('portfolio.stable.share.global', 'NUMBER', 15, null, 0, 100, '%', '안정형 해외 주식 비중', '2026-12-06', null, 9, now(), now()),
    ('portfolio.stable.share.domestic', 'NUMBER', 10, null, 0, 100, '%', '안정형 국내 주식 비중', '2026-12-06', null, 10, now(), now()),
    ('portfolio.stable.share.bond', 'NUMBER', 15, null, 0, 100, '%', '안정형 채권 비중', '2026-12-06', null, 11, now(), now()),
    ('portfolio.balanced.return.low', 'RATE', 0.01, null, -0.5, 0.5, '비율', '균형형 가정 수익률 하한 (연)', '2026-12-06', null, 12, now(), now()),
    ('portfolio.balanced.return.high', 'RATE', 0.07, null, -0.5, 0.5, '비율', '균형형 가정 수익률 상한 (연)', '2026-12-06', null, 13, now(), now()),
    ('portfolio.balanced.share.deposit', 'NUMBER', 40, null, 0, 100, '%', '균형형 예·적금 비중', '2026-12-06', null, 14, now(), now()),
    ('portfolio.balanced.share.global', 'NUMBER', 30, null, 0, 100, '%', '균형형 해외 주식 비중', '2026-12-06', null, 15, now(), now()),
    ('portfolio.balanced.share.domestic', 'NUMBER', 20, null, 0, 100, '%', '균형형 국내 주식 비중', '2026-12-06', null, 16, now(), now()),
    ('portfolio.balanced.share.bond', 'NUMBER', 10, null, 0, 100, '%', '균형형 채권 비중', '2026-12-06', null, 17, now(), now()),
    ('portfolio.growth.return.low', 'RATE', -0.01, null, -0.5, 0.5, '비율', '성장형 가정 수익률 하한 (연)', '2026-12-06', null, 18, now(), now()),
    ('portfolio.growth.return.high', 'RATE', 0.1, null, -0.5, 0.5, '비율', '성장형 가정 수익률 상한 (연)', '2026-12-06', null, 19, now(), now()),
    ('portfolio.growth.share.deposit', 'NUMBER', 20, null, 0, 100, '%', '성장형 예·적금 비중', '2026-12-06', null, 20, now(), now()),
    ('portfolio.growth.share.global', 'NUMBER', 45, null, 0, 100, '%', '성장형 해외 주식 비중', '2026-12-06', null, 21, now(), now()),
    ('portfolio.growth.share.domestic', 'NUMBER', 25, null, 0, 100, '%', '성장형 국내 주식 비중', '2026-12-06', null, 22, now(), now()),
    ('portfolio.growth.share.bond', 'NUMBER', 10, null, 0, 100, '%', '성장형 채권 비중', '2026-12-06', null, 23, now(), now());

insert into invest_text (text_key, content, create_time, update_time)
values
    ('home.order.note', '위에서부터 채우는 걸 권하는 일반 원칙이에요. 사람마다 사정에 따라 달라요.', now(), now()),
    ('home.note', '일반 정보이고 투자 권유가 아니에요.
원금을 잃을 수 있고, 지난 수익률이 앞으로를 보장하지 않아요.', now(), now()),
    ('types.note', '위험등급은 금융투자상품 6단계 기준이에요. 1등급이 가장 위험해요.
종류마다 흔한 등급을 적었고, 실제 등급은 상품마다 달라요.', now(), now()),
    ('type.note', '일반 정보이고 투자 권유가 아니에요. 가입은 각 금융회사에서 해요.', now(), now()),
    ('type.refund.example', '연 600만원을 넣으면 총급여 5,500만원 이하는 99만원, 그 밖에는 79만 2천원을 돌려받아요.', now(), now()),
    ('type.range.note', '실제 수익은 이 범위를 벗어날 수 있고 원금을 잃을 수 있어요.', now(), now()),
    ('policy.youth.note', '1 · 2차 모집 기준이에요. 일반 정보이고 가입 권유가 아니에요.', now(), now()),
    ('policy.youth.age.hint', '병역 기간은 빼고 세요', now(), now()),
    ('policy.youth.household.hint', '중위소득 200% 이하 · 맞벌이 2인 250%', now(), now()),
    ('policy.youth.general.hint', '연매출 3억원 이하 소상공인', now(), now()),
    ('policy.youth.preferred.hint', '중소기업 새 재직자', now(), now()),
    ('policy.youth.out.title', '조건에 맞지 않아도 다른 길이 있어요', now(), now()),
    ('policy.youth.out.body', '연금저축 · ISA 는 나이와 소득 제한이 거의 없어요. 절세 계좌 비교에서 볼 수 있어요.', now(), now()),
    ('policy.youth.interest', '은행마다 달라요 · 세금 없음', now(), now()),
    ('policy.youth.faq.1.q', '청년도약계좌가 있는데 갈아탈 수 있나요?', now(), now()),
    ('policy.youth.faq.1.a', '둘을 함께 가질 수는 없어요. 미래적금 승인을 받고 계좌를 연 뒤 도약계좌를 특별중도해지하면 그동안의 기여금과 비과세는 유지돼요. 5년 만기를 다 채운 사람은 가입할 수 없어요.', now(), now()),
    ('policy.youth.faq.2.q', '2027년에 달라지는 게 있나요?', now(), now()),
    ('policy.youth.faq.2.a', '12월 2일 통과된 예산에서 우대형이 12%에서 15%로 오르고 대상이 넓어진다고 보도됐어요. 정부 공고가 나오면 반영할게요.', now(), now()),
    ('policy.youth.faq.3.q', '어디서 가입하나요?', now(), now()),
    ('policy.youth.faq.3.a', '기업 · 농협 · 신한 · 우리 · 하나 · 국민 · iM · 부산 · 경남 · 광주 · 전북 · 수협 · 카카오뱅크 · 우체국 앱에서 모집 기간에 신청해요. 심사는 서민금융진흥원이 해요.', now(), now()),
    ('market.note', '금리는 한국은행 발표 기준이에요.
일반 정보이고 투자 권유가 아니에요.', now(), now()),
    ('glossary.note', '2026년 12월 6일 기준이에요. 세법이 바뀌면 숫자가 달라질 수 있어요.', now(), now()),
    ('emergency.note', '생활비 3~6개월치를 먼저 두는 건 널리 쓰이는 일반 원칙이에요.
소득이 들쭉날쭉하면 더 길게 잡는 편이 좋아요.', now(), now()),
    ('allocation.note', '여기서 정한 금액은 계획이에요. 실제 이체는 각 금융회사 앱에서 해요.', now(), now()),
    ('portfolio.note', '구성은 모든 사용자에게 같은 예시이고 유형은 직접 골라요. 원금을 잃을 수 있어요.', now(), now()),
    ('refund.early.title', '만 55세 전에 해지하면 16.5%를 내요', now(), now()),
    ('refund.early.body', '돌려받은 세금보다 더 낼 수 있어요. 그때까지 쓰지 않을 돈만 넣어요.', now(), now()),
    ('refund.note', '낸 세금이 없으면 돌려받을 것도 없어요. 실제 환급액은 다른 공제에 따라 달라져요.', now(), now()),
    ('compare.lead.title', '빨리 쓸 돈이면 ISA, 노후까지 둘 돈이면 연금 계좌예요', now(), now()),
    ('compare.lead.body', '연금 계좌는 넣을 때 세금을 돌려받고, ISA 는 불어난 돈에 붙는 세금을 줄여요.', now(), now()),
    ('compare.benefit.pension', '넣은 돈의 13.2~16.5% 환급', now(), now()),
    ('compare.benefit.isa', '수익 200만원까지 세금 없음', now(), now()),
    ('compare.limit.pension', '{pension.credit.limit.total}', now(), now()),
    ('compare.limit.isa', '2,000만원', now(), now()),
    ('compare.lock.pension', '만 55세까지', now(), now()),
    ('compare.lock.isa', '3년', now(), now()),
    ('compare.withdraw.pension', '16.5% 세금', now(), now()),
    ('compare.withdraw.isa', '넣은 원금은 뺄 수 있어요', now(), now()),
    ('compare.who.pension', '소득이 있는 사람', now(), now()),
    ('compare.who.isa', '만 19세 이상', now(), now()),
    ('compare.full.hint', '12월 31일까지 넣은 돈만 올해 몫이에요', now(), now()),
    ('compare.pick.pension', '연 {pension.credit.limit.savings}까지 · 누구나 · 일부만 뺄 수 있어요', now(), now()),
    ('compare.pick.irp', '연금저축과 합쳐 {pension.credit.limit.total} · 위험자산 70%까지', now(), now()),
    ('compare.pick.isa', '서민형은 400만원까지 세금 없음 · 넘으면 9.9%', now(), now()),
    ('compare.source', '국세청 · 조세특례제한법', now(), now()),
    ('compare.note', '다른 금융회사에 넣은 돈은 직접 적어야 반영돼요. 세법이 바뀌면 달라질 수 있어요.', now(), now());
