const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const escape = (text: string) => text.replace(/[&<>"']/g, (it) => ESCAPES[it]);

/**
 * 단톡방에 링크를 붙였을 때 보일 미리보기를 넣는다.
 * 방 이름은 사람이 적은 글이라 그대로 넣으면 안 된다.
 */
export function fillPage(
  page: string,
  { roomName, origin }: { roomName?: string; origin?: string },
): string {
  const tags = {
    'og:type': 'website',
    'og:site_name': '우리 양떼',
    'og:title': roomName ?? '우리 양떼',
    'og:description': roomName
      ? '눌러서 내 양을 데려가세요'
      : '안 지키면 내 양만 꼬질꼬질해진다',
    ...(origin && {
      'og:image': `${origin}/og.jpg`,
      'og:image:width': '1200',
      'og:image:height': '630',
    }),
  };
  const head = Object.entries(tags)
    .map(
      ([key, value]) => `<meta property="${key}" content="${escape(value)}" />`,
    )
    .join('\n    ');
  // 바꿀 글을 함수로 줘야 방 이름에 든 $&가 다른 뜻이 되지 않는다
  return page.replace('</head>', () => `  ${head}\n  </head>`);
}
