export type UpdateStatus = 'OK' | 'RECOMMEND' | 'FORCE';

export type UpdateCheck = {
  status: UpdateStatus;
  latestVersion: string | null;
  storeUrl: string | null;
  message: string | null;
};

export type UpdatePrompt =
  | { kind: 'none' }
  | {
      kind: 'recommend';
      latestVersion: string;
      storeUrl: string;
      message: string;
    }
  | { kind: 'force'; storeUrl: string | null; message: string };

/** 앱을 오갈 때마다 묻지는 않는다. 길게 잡으면 켜 둔 앱에 강제 업데이트가 그만큼 늦게 닿는다. */
export const CHECK_INTERVAL_MS = 10 * 60 * 1000;

export const DEFAULT_FORCE_MESSAGE =
  '지금 버전은 더 이상 쓸 수 없어요.\n최신 버전으로 업데이트해 주세요';
export const DEFAULT_RECOMMEND_MESSAGE = '더 편해진 머니마인더를 만나보세요';

const STATUSES: readonly string[] = ['OK', 'RECOMMEND', 'FORCE'];

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

/** 스토어 주소만 연다. 서버 값이 틀려도 앱 안의 다른 스킴이 열리지 않게 한다. */
function storeUrl(value: unknown): string | null {
  const url = text(value);

  return url && /^(https|itms-apps|market):\/\//i.test(url) ? url : null;
}

/** 모양이 다른 응답은 없는 것으로 친다. 서버 실수로 앱이 잠기면 안 된다. */
export function parseCheck(raw: unknown): UpdateCheck | null {
  if (typeof raw !== 'object' || raw === null) return null;

  const body = raw as Record<string, unknown>;

  if (typeof body.status !== 'string' || !STATUSES.includes(body.status)) return null;

  return {
    status: body.status as UpdateStatus,
    latestVersion: text(body.latestVersion),
    storeUrl: storeUrl(body.storeUrl),
    message: text(body.message),
  };
}

export function decide(check: UpdateCheck | null, dismissedVersion: string | null): UpdatePrompt {
  if (!check || check.status === 'OK') return { kind: 'none' };

  if (check.status === 'FORCE') {
    return {
      kind: 'force',
      storeUrl: check.storeUrl,
      message: check.message ?? DEFAULT_FORCE_MESSAGE,
    };
  }

  // 갈 곳이 없는 권고는 띄우지 않는다. 닫기밖에 못 하는 창이 된다.
  if (!check.latestVersion || !check.storeUrl) return { kind: 'none' };
  if (check.latestVersion === dismissedVersion) return { kind: 'none' };

  return {
    kind: 'recommend',
    latestVersion: check.latestVersion,
    storeUrl: check.storeUrl,
    message: check.message ?? DEFAULT_RECOMMEND_MESSAGE,
  };
}

/**
 * 서버와 주고받아도 되는가. 첫 확인이 끝나기 전에는 기다린다 — 먼저 보내면 막아야 할 버전이 이미 올린 뒤다.
 * 확인에 실패했으면 연다. 서버가 없을 때 앱이 멈추면 안 된다.
 */
export function syncAllowed(check: UpdateCheck | null, asked: boolean): boolean {
  if (check?.status === 'FORCE') return false;

  return asked || check !== null;
}

/** 강제 화면에 갇힌 사람은 정책이 풀렸는지 돌아올 때마다 다시 묻는다. */
export function shouldCheck(
  lastCheckedAt: number | null,
  now: number,
  current: UpdateCheck | null,
): boolean {
  if (lastCheckedAt === null) return true;
  if (current?.status === 'FORCE') return true;

  return now - lastCheckedAt >= CHECK_INTERVAL_MS;
}
