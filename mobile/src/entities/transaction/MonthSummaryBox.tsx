import { won } from '@/shared/lib/format';
import { ProgressBar, Stat, StatBox, Text } from '@/shared/ui';

import type { MonthSummaryFooter } from './monthSummary';

/** 내역 탭과 달력이 같이 쓰는 한 달 요약. 수입은 이름표와 색이 뜻을 전하니 부호를 붙이지 않는다. */
export function MonthSummaryBox({
  spend,
  income,
  footer,
}: {
  spend: number;
  income: number;
  footer: MonthSummaryFooter | null;
}) {
  const over = footer?.bar?.over ?? false;

  return (
    <StatBox
      filled
      footer={
        footer ? (
          <>
            {footer.bar ? (
              <ProgressBar value={footer.bar.ratio} height={4} color={over ? 'negative' : 'ink'} />
            ) : null}
            <Text variant="caption1" color="inkMuted">
              {footer.share ? (
                <Text variant="caption1" color={over ? 'negative' : 'inkMuted'}>
                  {footer.share}
                </Text>
              ) : null}
              {footer.share && footer.noSpend ? ' · ' : null}
              {footer.noSpend}
            </Text>
          </>
        ) : undefined
      }
    >
      <Stat label="지출" value={`${won(spend)}원`} />
      <Stat label="수입" value={`${won(income)}원`} tone="positive" />
    </StatBox>
  );
}
