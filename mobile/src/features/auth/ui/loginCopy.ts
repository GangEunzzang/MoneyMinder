import type { AccountKind } from '@/entities/session/store';
import { withParticle } from '@/shared/lib/format';

import type { SignInResult } from '../application/session';

export type LoginNotice = { heading: string; description: string };

/** 서버가 돌려보낸 error 값 중 사용자가 스스로 풀 수 있는 것. */
const REFUSED: Record<string, LoginNotice> = {
  EMAIL_REGISTERED_WITH_OTHER_LOGIN: {
    heading: '이미 다른 방법으로 가입한 이메일이에요',
    description: '처음 가입한 방법으로 로그인해 주세요',
  },
  OAUTH2_PROFILE_INCOMPLETE: {
    heading: '이메일을 받지 못했어요',
    description: '이메일 제공에 동의하고 다시 로그인해 주세요',
  },
};

/** 브라우저를 닫은 것은 실패가 아니다. 아무 말도 하지 않는다. */
export function noticeFor(result: SignInResult): LoginNotice | null {
  if (result.kind !== 'failed') return null;

  if (result.offline) {
    return { heading: '서버에 연결하지 못했어요', description: '인터넷 연결을 확인해 주세요' };
  }

  return REFUSED[result.reason] ?? { heading: '로그인하지 못했어요', description: '잠시 뒤 다시 시도해 주세요' };
}

export function conflictCopy(
  accountRecords: number,
  phoneRecords: number,
  phoneAssets = 0,
): { title: string; message: string; confirm: string } {
  const mine = [
    ...(phoneRecords > 0 ? [`기록 ${phoneRecords.toLocaleString('ko-KR')}건`] : []),
    ...(phoneAssets > 0 ? [`자산 ${phoneAssets.toLocaleString('ko-KR')}개`] : []),
  ].join(' · ');

  if (accountRecords === 0) {
    return {
      title: '이미 가입한 계정이에요',
      message: `이 폰의 ${withParticle(mine, '이', '가')} 지워져요.\n계정에는 기록이 없어요.`,
      confirm: '로그인',
    };
  }

  return {
    title: '이 계정에 이미 기록이 있어요',
    message: `계정의 기록 ${accountRecords.toLocaleString('ko-KR')}건을 불러와요.\n이 폰의 ${withParticle(mine, '은', '는')} 지워져요.`,
    confirm: '불러오기',
  };
}

export type GuestChoice = { label: string; action: 'start' | 'startOver' | 'close' } | null;

/**
 * 세션이 끝난 기기에는 게스트 문을 열지 않는다. 폰에 남은 기록이 새 게스트 계정으로 올라가 둘로 갈린다.
 */
export function guestChoice(onboarded: boolean, account: AccountKind): GuestChoice {
  if (account === 'expired') return null;
  if (account === 'signedOut') return { label: '로그인 없이 시작하기', action: 'startOver' };
  if (onboarded) return { label: '로그인 없이 계속 쓰기', action: 'close' };

  return { label: '로그인 없이 시작하기', action: 'start' };
}

/** 로그인 직후 한 번 띄우는 토스트. 계정에 붙었으면 그것을, 아니면 로그인한 것을 말한다. */
export function signedInFlash(name: string, linked: boolean): string {
  return linked ? `기록을 ${name} 계정에 연결했어요` : `${name}로 로그인했어요`;
}
