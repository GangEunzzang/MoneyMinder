import { execFileSync } from 'child_process';
import path from 'path';

import source from '../content/legal.json';
import { EFFECTIVE_PENDING, fill, findLegalDocument, LEGAL_DOCUMENTS } from './documents';

const operator = { name: '홍길동', email: 'a@b.c', app: '앱', effective: null };

describe('fill', () => {
  it('운영자 이름 · 이메일 · 앱 이름을 채운다', () => {
    expect(fill('{name}이 {app}을 운영합니다. 문의: {email}', operator)).toBe(
      '홍길동이 앱을 운영합니다. 문의: a@b.c',
    );
  });

  it('모르는 칸은 그대로 둔다', () => {
    expect(fill('{unknown}', operator)).toBe('{unknown}');
  });
});

describe('LEGAL_DOCUMENTS', () => {
  it('네 문서가 정해진 주소로 있다', () => {
    expect(LEGAL_DOCUMENTS.map((d) => d.slug)).toEqual(['privacy', 'terms', 'delete-account', 'support']);
  });

  it('채우지 않은 칸이 남지 않는다', () => {
    expect(JSON.stringify(LEGAL_DOCUMENTS)).not.toMatch(/\{(name|email|app)\}|<[^>]*>|법률 검토/);
  });

  it('시행일이 없으면 확정 전이라고 적는다', () => {
    const expected = source.operator.effective ?? EFFECTIVE_PENDING;

    expect(LEGAL_DOCUMENTS.every((d) => d.effective === expected)).toBe(true);
  });

  it('계정 삭제 안내에 앱 경로와 앱 없는 경로가 모두 있다', () => {
    const headings = findLegalDocument('delete-account')?.sections.map((s) => s.heading);

    expect(headings).toEqual(expect.arrayContaining(['앱에서 지우기', '앱 없이 요청하기', '지워지는 것']));
  });

  it('개인정보처리방침이 앱의 로그인 서비스를 모두 적는다', () => {
    const text = JSON.stringify(findLegalDocument('privacy'));

    expect(['카카오', '네이버', 'Google', 'Apple'].filter((name) => !text.includes(name))).toEqual([]);
  });

  it('개인정보처리방침이 공유 그룹 멤버에게 보이는 것을 적는다', () => {
    const headings = findLegalDocument('privacy')?.sections.map((s) => s.heading) ?? [];

    expect(headings.some((h) => h.includes('공유 그룹'))).toBe(true);
  });

  it('지원 페이지에 문의 · 계정 삭제 · 자주 묻는 것이 있다', () => {
    const headings = findLegalDocument('support')?.sections.map((s) => s.heading);

    expect(headings).toEqual(['문의', '계정 삭제', '자주 묻는 것']);
  });

  it('없는 주소는 찾지 못한다', () => {
    expect(findLegalDocument('nope')).toBeUndefined();
  });
});

describe('웹 페이지', () => {
  it('docs/legal 이 원본과 같다', () => {
    const script = path.resolve(__dirname, '../../../../scripts/generate-legal-pages.mjs');

    expect(() => execFileSync('node', [script, '--check'], { stdio: 'pipe' })).not.toThrow();
  });
});
