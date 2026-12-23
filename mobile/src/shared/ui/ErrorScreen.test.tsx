import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { ErrorScreen } from './ErrorScreen';

let broken = true;

function Asset() {
  if (broken) throw new Error('그리다 멈췄다');

  return <Text>비상금</Text>;
}

it('화면 하나가 그려지지 않으면 그 화면만 오류로 바뀌고, 다시 시도하거나 뒤로 갈 수 있다', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  await renderRouter({
    _layout: { default: () => <Stack />, unstable_settings: { screenErrorBoundary: ErrorScreen } },
    index: () => <Text>홈</Text>,
    assets: Asset,
  });
  await act(async () => router.push('/assets'));
  expect(screen.getByText('화면을 열지 못했어요')).toBeTruthy();

  broken = false;
  await fireEvent.press(screen.getByText('다시 시도'));
  expect(await screen.findByText('비상금')).toBeTruthy();

  broken = true;
  await act(async () => router.back());
  await act(async () => router.push('/assets'));
  await fireEvent.press(screen.getByLabelText('뒤로'));
  expect(screen.getByText('홈')).toBeTruthy();
});
