import { dateFull, dateHeading, toDateKey } from '@/shared/lib/format';

import { after, linesOf, show } from '../report/helpers';
import { asset, assetsOf, assetsOn, enterAmount, fillNew, newPhone, today } from './helpers';

it('자산을 추가하면 그 자산 화면으로 가고, 목록과 전체 탭에 개수 · 합계가 보인다', async () => {
  const phone = await newPhone();
  await assetsOf(phone).create(asset({ name: '현금', amount: 50_000 }));
  const screen = await fillNew(phone, ' 파킹통장 ', 3_000_000);
  expect(screen.lines).toContain('3,000,000원');
  await screen.press('저장');
  const { assets } = await assetsOf(phone).list();
  expect(screen.went).toEqual([`/assets/${assets[1].assetId}`]);
  screen.close();

  expect(assets[1]).toMatchObject({ name: '파킹통장', amount: 3_000_000, asOf: today() });
  const detail = await linesOf(phone, 'asset', { id: String(assets[1].assetId) });
  expect(detail).toEqual(expect.arrayContaining(['파킹통장', '3,000,000원', `${dateFull(today())} 기준`]));
  const list = await linesOf(phone, 'assets');
  expect(after(list, '자산 합계')).toBe('3,050,000원');
  expect(list.filter((t) => ['현금', '파킹통장', '2개'].includes(t))).toEqual(['2개', '현금', '파킹통장']);
  expect(await linesOf(phone, 'settings')).toContain('2개 · 3,050,000원');
});

it('전체 탭에서 자산이 있는 것을 보고 「자산」을 눌러도 목록이 열린다 (#330)', async () => {
  const phone = await newPhone();
  await assetsOf(phone).create(asset());
  const settings = await show(phone, 'settings');
  await settings.pressRow('자산');
  expect(settings.went).toEqual(['/assets']);
  settings.close();

  expect(await linesOf(phone, 'assets')).toContain('비상금');
});

it('기준일을 어제로 고르면 어제 기준으로 저장된다', async () => {
  const phone = await newPhone();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const screen = await fillNew(phone, '적금', 10_000);
  await screen.press('어제');
  await screen.press('저장');
  screen.close();

  expect((await assetsOf(phone).list()).assets).toMatchObject([{ asOf: toDateKey(yesterday) }]);
  expect(await linesOf(phone, 'assets')).toContain(`${dateHeading(toDateKey(yesterday))} 기준`);
});

it('금액을 고치면 이름은 그대로고 기준일이 오늘로 바뀌며 합계가 따라온다', async () => {
  const phone = await newPhone();
  const { assetId } = await assetsOf(phone).create(asset({ asOf: '2026-01-31', kind: 'SAVINGS' }));
  await assetsOf(phone).create(asset({ name: '현금', amount: 1_000 }));
  const screen = await show(phone, 'asset', { id: String(assetId) });
  expect(screen.lines).toContain('1월 31일 토요일 기준');
  await screen.press('금액 고치기');
  await enterAmount(screen, 2_500_000);

  expect(screen.lines).toEqual(expect.arrayContaining(['금액을 고쳤어요', '2,500,000원', `${dateFull(today())} 기준`]));
  screen.close();
  expect((await assetsOf(phone).list()).assets[0]).toEqual({ assetId, ...asset({ amount: 2_500_000, kind: 'SAVINGS' }) });
  expect(after(await linesOf(phone, 'assets'), '자산 합계')).toBe('2,501,000원');
});

it('삭제를 확인하면 목록 · 합계에서 빠지고, 취소하면 남는다', async () => {
  const phone = await newPhone();
  const { assetId } = await assetsOf(phone).create(asset());
  await assetsOf(phone).create(asset({ name: '현금', amount: 1_000 }));
  const screen = await show(phone, 'asset', { id: String(assetId) });
  await screen.press('자산 삭제');
  await screen.press('취소');
  expect((await assetsOf(phone).list()).assets).toHaveLength(2);
  await screen.press('자산 삭제');
  expect(screen.lines).toContain('비상금을 삭제할까요?');
  await screen.press('삭제');
  expect(screen.backs).toBe(1);
  screen.close();

  const list = await linesOf(phone, 'assets');
  expect(list).not.toContain('비상금');
  expect(after(list, '자산 합계')).toBe('1,000원');
  expect(await assetsOn(phone.guest()!)).toEqual(['현금 1000']);
});

it('자산은 가계부와 따로라, 추가해도 이번 달 지출 · 수입 · 기록이 바뀌지 않는다', async () => {
  const phone = await newPhone();
  await phone.record({ amount: 4_500, merchant: '카페' });
  const written = () => phone.records.filter((t) => t.source !== 'recurring');
  const before = written();
  await assetsOf(phone).create(asset());
  await phone.open();

  expect(before).toHaveLength(1);
  expect(written()).toEqual(before);
});
