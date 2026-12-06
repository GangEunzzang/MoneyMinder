import { aliasHolder } from './model';

const methods = [
  { id: 'a', captureAlias: '신한 1234' },
  { id: 'b', captureAlias: null },
  { id: 'c' },
];

describe('aliasHolder', () => {
  it('같은 표시를 쥔 다른 수단을 찾는다', () => {
    expect(aliasHolder(methods, '신한 1234', 'b')?.id).toBe('a');
  });

  it('띄어쓰기와 대소문자가 달라도 같은 표시다', () => {
    expect(aliasHolder([{ id: 'a', captureAlias: 'KB 12' }], ' kb12 ')?.id).toBe('a');
  });

  it('자기 자신은 세지 않는다', () => {
    expect(aliasHolder(methods, '신한 1234', 'a')).toBeUndefined();
  });

  it('빈 표시와 아무도 안 쥔 표시는 없다고 답한다', () => {
    expect(aliasHolder(methods, '  ')).toBeUndefined();
    expect(aliasHolder(methods, '현대 9999')).toBeUndefined();
  });
});
