// 예배 영상 미리보기 — 카테고리에 드는 영상 고르기(ADR 0034). 공개 화면과 같은 규칙: 영상이 카테고리의 재생목록 중 하나에
// 들면 그 카테고리에 보이고, 두 카테고리에 든 영상은 «전체» 에 한 번만.

type Row = { video_id: string; playlist_ids: readonly string[]; published_at: string | null };

export const inCategory = (r: Pick<Row, 'playlist_ids'>, c: { playlists: readonly string[] }) =>
  r.playlist_ids.some(id => c.playlists.includes(id));

/** 카테고리들의 영상 — 같은 영상은 한 번, 최근순(날짜 없는 영상은 맨 뒤) */
export const videosOf = <R extends Row>(
  rows: readonly R[],
  cats: readonly { playlists: readonly string[] }[]
): R[] => {
  const seen = new Set<string>();
  return rows
    .filter(r => cats.some(c => inCategory(r, c)))
    .filter(r => (seen.has(r.video_id) ? false : (seen.add(r.video_id), true)))
    .sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? ''));
};
