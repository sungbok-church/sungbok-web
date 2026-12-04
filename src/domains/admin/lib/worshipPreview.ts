// 예배 영상 [미리보기] — 받아 둔 영상에 저장 전에 넣은 재생목록의 영상을 더한다(ADR 0034). 같은 영상은 한 줄로, 든 재생목록만
// 늘린다(공개 화면이 재생목록으로 카테고리를 가른다). 값(순서 · 제목 · 설명)은 받아 둔 줄을 그대로 쓴다.
import type { VideoRow } from '@/domains/worship-video/api/videoRows';

export const mergePreviewRows = (
  base: readonly VideoRow[],
  extra: readonly VideoRow[]
): VideoRow[] => {
  const byId = new Map(base.map(r => [r.video_id, r]));
  for (const r of extra) {
    const cur = byId.get(r.video_id);
    byId.set(
      r.video_id,
      cur ? { ...cur, playlist_ids: [...new Set([...cur.playlist_ids, ...r.playlist_ids])] } : r
    );
  }
  return [...byId.values()];
};
