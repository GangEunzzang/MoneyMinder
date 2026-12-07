import type { Account } from '@/entities/session/store';

import type { Provider } from '../port/AuthGateway';
import { PROVIDER_NAME } from './providerBrand';

function providerName(provider?: string): string {
  return PROVIDER_NAME[provider as Provider] ?? '소셜';
}

export function accountRowText(account: Account): { title: string; subtitle: string } | null {
  if (account.kind === 'guest') {
    return {
      title: '로그인하면 기록을 안전하게 보관해요',
      subtitle: '지금은 앱을 지우거나 폰을 바꾸면 기록을 되찾을 수 없어요',
    };
  }

  if (account.kind === 'social') {
    const who = account.email ?? account.name;

    return {
      title: `${providerName(account.provider)} 계정으로 로그인했어요`,
      subtitle: who ? `${who} · 기록을 계정에 보관하고 있어요` : '기록을 계정에 보관하고 있어요',
    };
  }

  return null;
}
