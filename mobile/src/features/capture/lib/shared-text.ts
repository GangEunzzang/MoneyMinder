/**
 * 단축어 · 링크로 넘어온 결제 문자를 원래 글로 되돌린다.
 * 보내는 쪽마다 줄바꿈과 공백을 다르게 싣는다. 받는 쪽에서 다 받아준다.
 */
export interface SharedParams {
  text?: string | string[];
  b64?: string | string[];
}

const LINE_SEPARATORS = new RegExp(`[${String.fromCharCode(0x2028, 0x2029)}]`, 'g');
const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

function decodeBase64(input: string): string | null {
  const clean = input.replace(/-/g, '+').replace(/_/g, '/').replace(/[\s=]/g, '');
  if (clean === '' || /[^A-Za-z0-9+/]/.test(clean) || clean.length % 4 === 1) return null;

  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;

  for (const char of clean) {
    buffer = (buffer << 6) | BASE64.indexOf(char);
    bits += 6;

    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }

  try {
    return decodeURIComponent(bytes.map((byte) => `%${byte.toString(16).padStart(2, '0')}`).join(''));
  } catch {
    return null;
  }
}

function decodePercent(text: string): string {
  if (!/%[0-9A-Fa-f]{2}/.test(text)) return text;

  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

function encodeBase64Url(text: string): string {
  const bytes = encodeURIComponent(text)
    .split(/(%[0-9A-F]{2})/)
    .flatMap((part) => (part.startsWith('%') ? [parseInt(part.slice(1), 16)] : [...part].map((c) => c.charCodeAt(0))));
  let out = '';

  for (let i = 0; i < bytes.length; i += 3) {
    const chunk = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const size = Math.min(3, bytes.length - i) + 1;

    out += [18, 12, 6, 0]
      .slice(0, size)
      .map((shift) => BASE64[(chunk >> shift) & 63])
      .join('');
  }

  return out.replace(/\+/g, '-').replace(/\//g, '_');
}

function unwrapJson(text: string): string {
  if (!text.startsWith('{')) return text;

  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed == null || typeof parsed !== 'object') return text;

    const fields = parsed as Record<string, unknown>;
    const body = fields.text ?? fields.sms ?? fields.body ?? fields.message;

    return typeof body === 'string' ? body : text;
  } catch {
    return text;
  }
}

/**
 * 라우터는 주소를 풀면서 줄바꿈을 버리고 `%2B` 를 공백으로 바꾼다.
 * 결제 문자 링크는 라우터에 닿기 전에 글을 base64 로 옮겨 싣는다.
 */
export function protectCaptureLink(path: string): string {
  const match = /^([^?#]*capture\/paste)\?([^#]*)/.exec(path);
  if (!match) return path;

  const kept: string[] = [];
  let text: string | null = null;

  for (const pair of match[2].split('&')) {
    const cut = pair.indexOf('=');
    const key = cut < 0 ? pair : pair.slice(0, cut);

    if (key === 'text' && cut >= 0) text = decodePercent(pair.slice(cut + 1).replace(/\+/g, ' '));
    else if (pair !== '') kept.push(pair);
  }

  if (text == null || text.trim() === '') return path;

  return `${match[1]}?${[`b64=${encodeBase64Url(text)}`, ...kept].join('&')}`;
}

export function readSharedText(params: SharedParams): string {
  const encoded = first(params.b64);
  const fromBase64 = encoded ? decodeBase64(encoded) : null;
  // 라우터가 한 번 풀어 준다. 두 번 감싸 보낸 것은 한 번 더 푼다.
  let text = fromBase64 ?? decodePercent(first(params.text));

  // 공백이 하나도 없이 `+` 만 있으면 폼 방식으로 감싼 글이다.
  if (fromBase64 == null && !/\s/.test(text) && text.includes('+')) text = text.replace(/\+/g, ' ');

  return unwrapJson(text.trim())
    .replace(/\\r\\n|\\n|\\r/g, '\n')
    .replace(/\r\n?/g, '\n')
    .replace(LINE_SEPARATORS, '\n')
    .trim();
}
