import { monthHeading, monthKey, monthShort, shiftMonth } from '../lib/format';
import { useColors } from '../theme';
import { IconButton } from './Button';
import { Row } from './layout';
import { IconChevronLeft, IconChevronRight } from './solar-icons';
import { Text } from './Text';

/**
 * 앞으로 갈 수 있는 끝은 이번 달이다. 아직 오지 않은 달은 보여줄 것이 없다.
 * `inline` 은 화면 제목 자리에 놓는 한 줄짜리다.
 */
export function MonthPager({
  ym,
  onChange,
  inline,
  screen,
}: {
  ym: string;
  onChange: (next: string) => void;
  inline?: boolean;
  /** 제목 자리에 놓일 때 달 앞에 붙여 읽어 줄 화면 이름. */
  screen?: string;
}) {
  const c = useColors();
  const atNow = ym >= monthKey(new Date());

  return (
    <Row between={!inline} center gap={inline ? 'xs' : undefined}>
      <IconButton label="이전 달" onPress={() => onChange(shiftMonth(ym, -1))}>
        <IconChevronLeft size={20} color={c.inkMuted} />
      </IconButton>
      <Text
        variant="headline2"
        weight="bold"
        color={inline ? 'inkStrong' : 'ink'}
        accessibilityRole={screen ? 'header' : undefined}
        accessibilityLabel={screen ? `${screen} ${monthHeading(ym)}` : monthHeading(ym)}
      >
        {inline ? monthShort(ym) : monthHeading(ym)}
      </Text>
      <IconButton label="다음 달" onPress={atNow ? undefined : () => onChange(shiftMonth(ym, 1))}>
        <IconChevronRight size={20} color={atNow ? c.disabledInk : c.inkMuted} />
      </IconButton>
    </Row>
  );
}
