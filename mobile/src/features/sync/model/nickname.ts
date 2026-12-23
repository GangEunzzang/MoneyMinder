import { NICKNAME_ID, useAppState } from '@/entities/app/store';
import { edited, era, keepsMine, moment } from '@/entities/unsent/store';
import { api } from '@/shared/lib/api';

/** 계정에 정해 둔 닉네임을 이 폰에 받는다. 계정에 없으면 이 폰에서 정한 것을 올린다. */
export async function matchNickname(): Promise<void> {
  const [started, since] = [era(), moment()];

  try {
    const { nickname } = await api.users.me();
    if (started !== era() || keepsMine('profile', NICKNAME_ID, since)) return;

    if (nickname) useAppState.setState({ nickname });
    else if (useAppState.getState().nickname !== useAppState.getInitialState().nickname) {
      await edited('profile', NICKNAME_ID);
    }
  } catch {
    // 다음에 맞출 때 다시 받는다
  }
}
