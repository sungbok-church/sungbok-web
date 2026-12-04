// 올리기 전 그림 줄이기(설계 6.8) — 긴 변 2000px(확대해서 읽는 그림은 3000px) 안팎, WebP(못 만드는 브라우저는 JPEG).
// 한도 안의 WebP · JPEG 는 그대로.
// 그리기(캔버스)는 브라우저에서만 되므로 deps 로 받는다 — 시험에서는 가짜를 넣는다.
import {
  DEFAULT_IMAGE_LIMITS,
  fitLongEdge,
  IMAGE_QUALITY,
  type ImageLimits,
  keepAsIs,
  variantSizes,
} from '@/domains/admin/lib/fileUpload';

export type PreparedImage = {
  blob: Blob;
  type: 'image/webp' | 'image/jpeg' | 'image/png';
  width: number;
  height: number;
  /** 줄였는가(크기를 바꿨을 때만 — 알림용) */
  resized: boolean;
};

type Deps = {
  readSize: (file: File) => Promise<{ width: number; height: number }>;
  encode: (
    file: File,
    width: number,
    height: number,
    type: string,
    quality: number
  ) => Promise<Blob>;
};

// 사진의 회전 정보(EXIF)를 반영해 읽는다 — 휴대폰 세로 사진이 눕지 않게
const bitmapOf = (file: File) => createImageBitmap(file, { imageOrientation: 'from-image' });

export const browserDeps: Deps = {
  readSize: async file => {
    const bitmap = await bitmapOf(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  },
  encode: async (file, width, height, type, quality) => {
    const bitmap = await bitmapOf(file);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // 줄일 때 고화질로 — 기본(low)은 2배 넘게 줄이면 계단이 생기고 주보의 가는 글자 획이 끊긴다
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, width, height);
    }
    bitmap.close();
    // 끝나면 캔버스 메모리를 바로 돌려준다 — 휴대폰 Safari 는 한도가 작아 여러 장을 한 번에 줄이면 toBlob 이 null 을 준다
    return new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        b => {
          canvas.width = canvas.height = 0;
          if (b) resolve(b);
          else reject(new Error('encode'));
        },
        type,
        quality
      )
    );
  },
};

export const prepareImage = async (
  file: File,
  deps: Deps = browserDeps,
  { maxEdge, quality }: ImageLimits = DEFAULT_IMAGE_LIMITS
): Promise<PreparedImage> => {
  const size = await deps.readSize(file);
  if (keepAsIs(file.type, size.width, size.height, maxEdge))
    return { blob: file, type: file.type as PreparedImage['type'], ...size, resized: false };
  const { width, height } = fitLongEdge(size.width, size.height, maxEdge);
  const resized = width !== size.width || height !== size.height;
  const webp = await deps.encode(file, width, height, 'image/webp', quality);
  // 지원하지 않는 형식을 달라고 하면 브라우저는 PNG 를 준다
  if (webp.type === 'image/webp') return { blob: webp, type: 'image/webp', width, height, resized };
  // PNG(로고 등 투명한 그림)는 PNG 로 — JPEG 로 바꾸면 투명한 곳이 검게 된다
  if (file.type === 'image/png') {
    const png = await deps.encode(file, width, height, 'image/png', quality);
    return { blob: png, type: 'image/png', width, height, resized };
  }
  const jpeg = await deps.encode(file, width, height, 'image/jpeg', quality);
  return { blob: jpeg, type: 'image/jpeg', width, height, resized };
};

export type ImageVariant = {
  width: number;
  height: number;
  /** 실제로 만든 형식 — 줄인 그림과 같게 만들되, 브라우저가 못 만들면(Safari 의 WebP) JPEG */
  type: PreparedImage['type'];
  blob: Blob;
};

/**
 * 폭별 파일 — 줄인 그림(base)보다 좁은 폭마다 원본에서 다시 그린다(홈 히어로 · 부서 · 주보 · 앨범 · 시트지 쪽 그림).
 * 하나씩 차례로 만든다(휴대폰 Safari 의 캔버스 메모리 한도).
 */
export const makeVariants = async (
  file: File,
  base: { width: number; height: number; type: PreparedImage['type'] },
  deps: Deps = browserDeps
): Promise<ImageVariant[]> => {
  const out: ImageVariant[] = [];
  for (const { width, height } of variantSizes(base.width, base.height)) {
    // 지원하지 않는 형식을 달라고 하면 브라우저는 PNG 를 준다 — 그러면 JPEG 로
    const blob = await deps.encode(file, width, height, base.type, IMAGE_QUALITY);
    out.push(
      blob.type === base.type
        ? { width, height, type: base.type, blob }
        : {
            width,
            height,
            type: 'image/jpeg',
            blob: await deps.encode(file, width, height, 'image/jpeg', IMAGE_QUALITY),
          }
    );
  }
  return out;
};
