import { monthHeading, monthKey, shiftMonth } from '../lib/format';
import { useColors } from '../theme';
import { IconButton } from './Button';
import { Row } from './layout';
import { IconChevronLeft, IconChevronRight } from './montage-icons';
import { Text } from './Text';

/** 앞으로 갈 수 있는 끝은 이번 달이다. 아직 오지 않은 달은 보여줄 것이 없다. */
export function MonthPager({ ym, onChange }: { ym: string; onChange: (next: string) => void }) {
  const c = useColors();
  const atNow = ym >= monthKey(new Date());

  return (
    <Row between center>
      <IconButton label="이전 달" onPress={() => onChange(shiftMonth(ym, -1))}>
        <IconChevronLeft size={20} color={c.inkMuted} />
      </IconButton>
      <Text variant="headline2" weight="bold">
        {monthHeading(ym)}
      </Text>
      <IconButton label="다음 달" onPress={atNow ? undefined : () => onChange(shiftMonth(ym, 1))}>
        <IconChevronRight size={20} color={atNow ? c.disabledInk : c.inkMuted} />
      </IconButton>
    </Row>
  );
}
