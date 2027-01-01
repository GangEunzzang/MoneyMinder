import { ApiError } from './api';

/** 앱이 만든 것의 이름표. 같은 키로 다시 보내면 서버가 만들어 둔 것을 돌려준다. */
export function newClientKey(): string {
  const part = () => Math.random().toString(36).slice(2, 12);

  return `${Date.now().toString(36)}-${part()}${part()}`;
}

/** 같은 키가 동시에 닿으면 서버는 하나만 만들고 나머지에 409 를 준다. 한 번 더 보내면 만들어진 것이 온다. */
export async function createWithKey<T>(create: () => Promise<T>): Promise<T> {
  try {
    return await create();
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 409) throw error;

    return create();
  }
}
