// 로고 · 파비콘 그림(2026-12-01) — 관리자가 올린 원본을 쓰는 크기의 PNG 로 줄여 준다. 브라우저 탭(icon/32) · 휴대폰 바로가기
// (icon/180, iOS 는 PNG 만 받는다) · 홈페이지 머리 · 관리자 왼쪽 위 · 로그인(logo/96 — 높이, 가로는 비율대로).
// 주소의 판(?v=)이 지금 설정의 판일 때만 그림을 만들어 오래 캐시한다 — 다른 판(옛 주소 · 아무 값)은 지금 주소로 보내고 캐시하지
// 않는다(판을 바꿔 가며 불러 줄이기를 계속 시키거나, 옛 그림이 새 주소에 붙지 않게). 파비콘을 올리지 않았으면 레포의 기본
// 파비콘(public/default-favicon.png)으로 보낸다.
import { brandAssetPath, brandVersionTag } from '@/shared/api/brand';
import { loadBrand } from '@/shared/api/brandLoad.server';
import sharp from 'sharp';

// logo/192 는 홈의 교회 구조화 데이터(JSON-LD)용 — 구글이 로고로 읽는 최소 크기(112px)를 넘게
const SIZES: Record<string, readonly number[]> = { icon: [32, 180], logo: [96, 192] };
const NO_STORE = { 'Cache-Control': 'no-store' };
// 지금 판의 주소에 대한 답 — 설정을 바꾸면 주소가 바뀌므로 오래 둔다
const LONG = { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000' };
// 상대 주소로 보낸다 — 서버가 듣는 주소(0.0.0.0 등)가 아니라 방문자가 연 주소 그대로 따라가게
const redirect = (path: string, cache: Record<string, string> = NO_STORE) =>
  new Response(null, { status: 307, headers: { Location: path, ...cache } });

export const GET = async (
  request: Request,
  { params }: { params: Promise<{ kind: string; size: string }> }
) => {
  const { kind, size: rawSize } = await params;
  const size = Number(rawSize);
  if (!SIZES[kind]?.includes(size)) return new Response(null, { status: 404, headers: NO_STORE });
  const brand = await loadBrand();
  // 판(v) 하나만 받는다 — 다른 값을 덧붙여 캐시를 피해 가며 줄이기를 시키지 못하게
  const search = new URL(request.url).searchParams;
  if ([...search.keys()].some(k => k !== 'v') || search.get('v') !== brandVersionTag(brand.version))
    return redirect(brandAssetPath(kind as 'icon' | 'logo', size, brand.version));
  const source = kind === 'icon' ? brand.faviconUrl : brand.logoUrl;
  if (!source) {
    if (kind === 'logo') return new Response(null, { status: 404, headers: NO_STORE });
    // 판이 맞으면 이 판에서는 늘 같은 답 — 탭 아이콘 요청마다 서버 함수가 돌지 않게 CDN 에 둔다(2026-12-01 리뷰)
    return redirect('/default-favicon.png', LONG);
  }
  try {
    const res = await fetch(source, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return new Response(null, { status: 502, headers: NO_STORE });
    const image = sharp(Buffer.from(await res.arrayBuffer())).rotate();
    const body = await (
      kind === 'icon'
        ? // 파비콘은 정사각형 — 가로로 긴 로고(«로고와 같게»)도 자르지 않고 투명 바탕에 담는다
          image.resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        : // 로고는 높이를 맞추고 가로는 비율대로(가로로 긴 로고도 또렷하게 — 머리 높이 32px 의 3배)
          image.resize({ height: size, width: size * 4, fit: 'inside', withoutEnlargement: true })
    )
      .png()
      .toBuffer();
    return new Response(new Uint8Array(body), {
      headers: {
        'Content-Type': 'image/png',
        ...LONG,
      },
    });
  } catch {
    return new Response(null, { status: 502, headers: NO_STORE });
  }
};
