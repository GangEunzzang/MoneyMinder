import { BackHandler } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ConfirmDialog } from './ConfirmDialog';

const hasModal = () => JSON.stringify(screen.toJSON()).includes('"type":"Modal"');

const props = {
  title: '이미 가입한 계정이에요',
  message: '이 폰의 기록 6건이 지워져요.',
  confirmLabel: '로그인',
};

describe('ConfirmDialog', () => {
  it('기본은 네이티브 모달로 띄운다', async () => {
    await render(<ConfirmDialog visible {...props} onCancel={jest.fn()} onConfirm={jest.fn()} />);

    expect(hasModal()).toBe(true);
  });

  // 브라우저 로그인 시트가 닫히는 중에 네이티브 모달을 띄우면 iOS 가 거절하고 로그인 화면 터치가 모두 막혔다.
  it('inline 이면 네이티브 모달 없이 화면 안에 그린다', async () => {
    const onConfirm = jest.fn();
    await render(<ConfirmDialog inline visible {...props} onCancel={jest.fn()} onConfirm={onConfirm} />);

    expect(hasModal()).toBe(false);

    await fireEvent.press(screen.getByText('로그인'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('inline 이고 닫혀 있으면 아무것도 그리지 않는다', async () => {
    await render(<ConfirmDialog inline visible={false} {...props} onCancel={jest.fn()} onConfirm={jest.fn()} />);

    expect(screen.queryByText(props.title)).toBeNull();
  });

  it('inline 이면 안드로이드 뒤로 가기가 취소로 닫는다', async () => {
    const remove = jest.fn();
    let handler: (() => boolean) | undefined;
    const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, h) => {
      handler = h as () => boolean;

      return { remove };
    });
    const onCancel = jest.fn();

    await render(<ConfirmDialog inline visible {...props} onCancel={onCancel} onConfirm={jest.fn()} />);

    expect(handler?.()).toBe(true);
    expect(onCancel).toHaveBeenCalledTimes(1);

    spy.mockRestore();
  });
});
