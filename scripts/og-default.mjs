// 링크 미리보기 기본 그림(public/og/default.png, 1200×630)을 만든다 — 카카오톡 · 페이스북 · X 가 페이지에 그림이 없을 때 보여 준다.
// 색은 globals.css 의 B1 토큰을 읽어 쓴다(하드코딩하지 않는다). 글꼴은 사이트와 같은 Pretendard.
// 문구 · 색을 바꾸면 `node scripts/og-default.mjs` 로 다시 만들고 그림을 커밋한다(배포 때 만들지 않는다 — 매번 같은 그림).
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createElement as h } from 'react';
import { ImageResponse } from 'next/og.js';

const root = new URL('..', import.meta.url);
const css = await readFile(new URL('src/app/globals.css', root), 'utf8');
const token = name => {
  const m = new RegExp(`--color-b1-${name}:\\s*(#[0-9a-fA-F]{3,8})`).exec(css);
  if (!m) throw new Error(`globals.css 에 --color-b1-${name} 이 없다`);
  return m[1];
};
const c = Object.fromEntries(
  ['bg', 'text', 'sub', 'accent', 'accent-soft', 'glow'].map(n => [n, token(n)])
);
const font = file => readFile(new URL(`node_modules/pretendard/dist/public/static/${file}`, root));

const image = new ImageResponse(
  h(
    'div',
    {
      style: {
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        // 가운데 — 카카오톡 작은 썸네일처럼 가운데 정사각형(630px)으로 자르는 곳에서도 이름 · 표어가 남게
        alignItems: 'center',
        textAlign: 'center',
        // 오른쪽 위 하늘색 빛(서브페이지 머리의 글로우와 같은 결)
        backgroundColor: c.bg,
        backgroundImage: `radial-gradient(circle at 50% 0%, ${c.glow} 0%, ${c['accent-soft']} 28%, ${c.bg} 58%)`,
        position: 'relative',
        fontFamily: 'Pretendard',
      },
    },
    h(
      'div',
      { style: { fontSize: 30, fontWeight: 600, color: c.accent, letterSpacing: 6 } },
      'SUNGBOK CHURCH'
    ),
    h(
      'div',
      {
        style: {
          marginTop: 20,
          fontSize: 132,
          fontWeight: 800,
          color: c.text,
          letterSpacing: -4,
          lineHeight: 1.1,
        },
      },
      '성복교회'
    ),
    h(
      'div',
      { style: { marginTop: 28, fontSize: 46, fontWeight: 600, color: c.sub, letterSpacing: -1 } },
      '삶에 기쁨과 소망을 주는 교회'
    )
  ),
  {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Pretendard', data: await font('Pretendard-SemiBold.otf'), weight: 600 },
      { name: 'Pretendard', data: await font('Pretendard-ExtraBold.otf'), weight: 800 },
    ],
  }
);

const out = new URL('public/og/default.png', root);
await mkdir(new URL('public/og/', root), { recursive: true });
await writeFile(out, Buffer.from(await image.arrayBuffer()));
console.log('wrote', out.pathname);
