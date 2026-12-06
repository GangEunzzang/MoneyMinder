import { protectCaptureLink, readSharedText } from './shared-text';

const SMS = '[Web발신]\nKB국민카드1*2*승인\n홍*동님\n12,000원 일시불\n12/06 14:30\n스타벅스\n누적34,000원';

const SMS_BASE64 =
  'W1dlYuuwnOyLoF0KS0Lqta3rr7zsubTrk5wxKjIq7Iq57J24Cu2ZjSrrj5nri5gKMTIsMDAw7JuQIOydvOyLnOu2iAoxMi8wNiAxNDozMArsiqTtg4DrsoXsiqQK64iE7KCBMzQsMDAw7JuQ';

describe('readSharedText', () => {
  it('라우터가 이미 푼 글은 그대로 둔다', () => {
    expect(readSharedText({ text: SMS })).toBe(SMS);
  });

  it('두 번 감싼 글은 한 번 더 푼다', () => {
    expect(readSharedText({ text: encodeURIComponent(SMS) })).toBe(SMS);
  });

  it('글자로 적힌 \\n 을 줄바꿈으로 바꾼다', () => {
    expect(readSharedText({ text: SMS.replace(/\n/g, '\\n') })).toBe(SMS);
  });

  it('CRLF 와 줄 구분 문자를 줄바꿈으로 맞춘다', () => {
    expect(readSharedText({ text: SMS.replace(/\n/g, '\r\n') })).toBe(SMS);
    expect(readSharedText({ text: SMS.replace(/\n/g, String.fromCharCode(0x2028)) })).toBe(SMS);
  });

  it('공백 없이 + 로 이은 한 줄은 공백으로 바꾼다', () => {
    const line = '신한카드(1234)승인 홍*동 12,000원(일시불)12/06 14:30 스타벅스';

    expect(readSharedText({ text: line.replace(/ /g, '+') })).toBe(line);
  });

  it('공백이 있는 글의 + 는 건드리지 않는다', () => {
    expect(readSharedText({ text: '삼성카드 A+마트 12,000원 결제' })).toBe('삼성카드 A+마트 12,000원 결제');
  });

  it('base64 와 base64url 을 푼다', () => {
    const plain = SMS_BASE64;
    const urlSafe = plain.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

    expect(readSharedText({ b64: plain })).toBe(SMS);
    expect(readSharedText({ b64: urlSafe })).toBe(SMS);
  });

  it('깨진 base64 는 text 로 돌아간다', () => {
    expect(readSharedText({ b64: '%%%', text: SMS })).toBe(SMS);
    expect(readSharedText({ b64: '/w==' })).toBe('');
  });

  it('깨진 퍼센트 글은 받은 그대로 둔다', () => {
    expect(readSharedText({ text: '할인 50%EC 12,000원' })).toBe('할인 50%EC 12,000원');
  });

  it('없으면 빈 글이다', () => {
    expect(readSharedText({})).toBe('');
  });
});

describe('protectCaptureLink', () => {
  const through = (path: string): string => {
    const link = protectCaptureLink(path);
    const query = link.slice(link.indexOf('?') + 1).split('&');
    const b64 = query.find((pair) => pair.startsWith('b64='))?.slice(4);

    return readSharedText({ b64 });
  };

  it('퍼센트로 감싼 여러 줄 글을 그대로 살린다', () => {
    const sent = `moneyminder://capture/paste?text=${encodeURIComponent(SMS)}&auto=1`;

    expect(protectCaptureLink(sent)).toMatch(/^moneyminder:\/\/capture\/paste\?b64=[A-Za-z0-9_-]+&auto=1$/);
    expect(through(sent)).toBe(SMS);
  });

  it('줄바꿈을 감싸지 않고 보낸 글도 살린다', () => {
    expect(through(`moneyminder://capture/paste?text=${SMS}`)).toBe(SMS);
  });

  it('+ 는 공백으로, %2B 는 + 로 읽는다', () => {
    expect(through('moneyminder://capture/paste?text=A%2B+12,000%EC%9B%90%0A%EA%B2%B0%EC%A0%9C')).toBe(
      'A+ 12,000원\n결제',
    );
  });

  it('JSON 으로 싼 글에서 본문을 꺼낸다', () => {
    const json = JSON.stringify({ sms: SMS, number: '15881688' });

    expect(through(`moneyminder://capture/paste?text=${encodeURIComponent(json)}`)).toBe(SMS);
  });

  it('깨진 퍼센트 글도 버리지 않는다', () => {
    expect(through('/capture/paste?text=50%EC+할인')).toBe('50%EC 할인');
  });

  it('다른 화면의 링크와 글 없는 링크는 건드리지 않는다', () => {
    expect(protectCaptureLink('moneyminder://capture/inbox?text=a%0Ab')).toBe('moneyminder://capture/inbox?text=a%0Ab');
    expect(protectCaptureLink('moneyminder://capture/paste')).toBe('moneyminder://capture/paste');
    expect(protectCaptureLink('moneyminder://capture/paste?text=')).toBe('moneyminder://capture/paste?text=');
    expect(protectCaptureLink('moneyminder:///')).toBe('moneyminder:///');
  });
});
