import { fillPage } from './page.js';

const page = '<html><head><title>우리 양떼</title></head><body></body></html>';

describe('링크 미리보기', () => {
  it('방 이름과 그림 주소를 넣는다', () => {
    const html = fillPage(page, {
      roomName: '이번엔 진짜 하는 방',
      origin: 'https://ewe.example',
    });
    expect(html).toContain('property="og:title" content="이번엔 진짜 하는 방"');
    expect(html).toContain('content="https://ewe.example/og.jpg"');
  });

  it('방이 없으면 서비스 이름을 넣는다', () => {
    const html = fillPage(page, {});
    expect(html).toContain('property="og:title" content="우리 양떼"');
    expect(html).not.toContain('og:image');
  });

  it('방 이름으로 태그를 넣을 수 없다', () => {
    const html = fillPage(page, { roomName: `"><script>$&'</script>` });
    expect(html).not.toContain('<script>');
    expect(html).toContain(
      '&quot;&gt;&lt;script&gt;$&amp;&#39;&lt;/script&gt;',
    );
  });
});
