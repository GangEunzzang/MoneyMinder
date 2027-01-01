import { randomToken } from '@/entities/session/guestCredential';
import { api, ApiError, type ServerShareGroupSummary } from '@/shared/lib/api';

let asked: { name: string; key: string } | null = null;

/** 답을 못 받은 만들기는 이미 만들어졌을 수 있다. 성공할 때까지 같은 이름은 같은 열쇠로 보낸다. */
export async function createGroup(name: string): Promise<ServerShareGroupSummary> {
  if (asked?.name !== name) asked = { name, key: randomToken(32) };

  const { key } = asked;
  const send = () => api.sharing.create(name, key);
  const group = await send().catch((error: unknown) => {
    if (error instanceof ApiError) throw error;

    return send();
  });

  asked = null;

  return group;
}
