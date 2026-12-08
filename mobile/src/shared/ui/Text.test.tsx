import { render, screen } from '@testing-library/react-native';

import { MAX_FONT_SCALE, Text } from './Text';

describe('Text', () => {
  it('글씨 배율을 200% 까지만 키운다', async () => {
    await render(<Text>오늘 쓴 돈</Text>);

    expect(screen.getByText('오늘 쓴 돈').props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE);
    expect(MAX_FONT_SCALE).toBe(2);
  });

  it('화면마다 상한을 따로 줄 수 있다', async () => {
    await render(<Text maxFontSizeMultiplier={1.5}>오늘 쓴 돈</Text>);

    expect(screen.getByText('오늘 쓴 돈').props.maxFontSizeMultiplier).toBe(1.5);
  });
});
