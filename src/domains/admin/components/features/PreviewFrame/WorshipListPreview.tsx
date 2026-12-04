'use client';

import { loadVideoRows } from '@/domains/admin/api/actions/worshipVideoActions';
import type { WorshipVideoPreviewValues } from '@/domains/admin/lib/preview';
import { mergePreviewRows } from '@/domains/admin/lib/worshipPreview';
import { rowsToLibrary, type VideoRow } from '@/domains/worship-video/api/videoRows';
import { SermonListPage } from '@/domains/worship-video/components/features/SermonListPage';
import { useEffect, useMemo, useState } from 'react';

/**
 * 예배 영상 [미리보기] — 공개 «설교 목록» 부품 그대로, 저장 전 카테고리로. 받아 둔 영상은 틀이 한 번 읽고(분류마다),
 * 넣었지만 아직 받지 않은 재생목록의 영상(extra)을 더한다.
 */
export const WorshipListPreview = ({ values }: { values: WorshipVideoPreviewValues }) => {
  const [loaded, setLoaded] = useState<{ page: string; rows: VideoRow[] } | null>(null);
  useEffect(() => {
    let live = true;
    // 못 읽으면 받아 둔 영상 없이(넣은 재생목록의 영상만) 그린다
    void loadVideoRows(values.page)
      .catch(() => [])
      .then(rows => live && setLoaded({ page: values.page, rows }));
    return () => {
      live = false;
    };
  }, [values.page]);

  const base = loaded?.page === values.page ? loaded.rows : null;
  const sermons = useMemo(
    () =>
      base ? rowsToLibrary(mergePreviewRows(base, values.extra), values.categories).sermons : null,
    [base, values.extra, values.categories]
  );
  const order = useMemo(() => values.categories.map(c => c.name), [values.categories]);
  if (!sermons) return null;
  return <SermonListPage page={values.page} sermons={sermons} chipOrder={order} />;
};
