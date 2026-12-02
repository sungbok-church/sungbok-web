/** 한 사진의 미리 만든 크기 목록 — [가로 px, 파일 주소], 가로 오름차순. */
export type VariantLadder = readonly (readonly [width: number, url: string])[];

/**
 * 관리자에서 올린 사진(Storage) — 레포 사진(`StaticImageData`)과 같은 모양(src · width · height)에 폭별 파일 목록을
 * 더했다. 그래서 화면은 둘을 같은 칸에 받는다. `variants` 가 있으면 올린 사진이다(빈 목록이면 원본만).
 */
export type UploadedPhoto = {
  src: string;
  width: number;
  height: number;
  variants: VariantLadder;
};

/**
 * 요청 폭을 채울 수 있는 가장 작은 파일을 고른다. 없으면 원본.
 * 요청 폭보다 작은 파일은 주지 않는다(늘려 그리면 흐려진다).
 */
export const pickVariant = (
  ladder: VariantLadder | undefined,
  original: string,
  width: number
): string => ladder?.find(([w]) => w >= width)?.[1] ?? original;

/**
 * 레포 사진(정적 import)의 크기표 키 — 빌드가 붙인 주소 `/_next/static/media/<이름>.<해시>.<확장자>` 에서
 * 해시를 뗀 `<이름>.<확장자>`. 크기표(photoVariants.generated)가 원본을 import 하지 않고도 찾게 한다
 * (import 하면 사진마다 흐린 미리보기 데이터가 화면 JS 에 실린다). 이름이 겹치면 생성기가 실패한다.
 * 형식이 다르면 주소를 그대로 준다 — 크기표에 없으니 원본을 쓴다.
 */
export const staticPhotoKey = (src: string): string => {
  const m = /^(.+)\.[^./]+\.([^./]+)$/.exec(src.slice(src.lastIndexOf('/') + 1));
  return m ? `${m[1]}.${m[2]}` : src;
};
