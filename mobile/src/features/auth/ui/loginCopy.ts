import type { AccountKind } from '@/entities/session/store';

import type { SignInResult } from '../application/session';

export type LoginNotice = { heading: string; description: string };

/** 브라우저를 닫은 것은 실패가 아니다. 아무 말도 하지 않는다. */
export function noticeFor(result: SignInResult): LoginNotice | null {
  if (result.kind !== 'failed') return null;

  return result.offline
    ? { heading: '연결할 수 없어요', description: '인터넷 연결을 확인하고 다시 시도해 주세요' }
    : { heading: '로그인하지 못했어요', description: '잠시 뒤 다시 시도해 주세요' };
}

export function conflictCopy(accountRecords: number, phoneRecords: number): { title: string; message: string } {
  const phone = phoneRecords.toLocaleString('ko-KR');

  if (accountRecords === 0) {
    return {
      title: '이미 가입한 계정이에요',
      message: `계정에는 기록이 없어요. 이 계정으로 들어가면 이 폰의 기록 ${phone}건은 지워져요.`,
    };
  }

  return {
    title: '이 계정에 이미 기록이 있어요',
    message: `계정의 기록 ${accountRecords.toLocaleString('ko-KR')}건을 쓰고, 이 폰의 기록 ${phone}건은 지워져요.`,
  };
}

export type GuestChoice = { label: string; action: 'start' | 'startOver' | 'close' } | null;

/**
 * 세션이 끝난 기기에는 게스트 문을 열지 않는다. 폰에 남은 기록이 새 게스트 계정으로 올라가 둘로 갈린다.
 */
export function guestChoice(onboarded: boolean, account: AccountKind): GuestChoice {
  if (account === 'expired') return null;
  if (account === 'signedOut') return { label: '로그인 없이 쓰기', action: 'startOver' };
  if (onboarded) return { label: '나중에 하기', action: 'close' };

  return { label: '로그인 없이 쓰기', action: 'start' };
}

export const LINKED_FLASH = '기록을 계정에 이어 뒀어요';
