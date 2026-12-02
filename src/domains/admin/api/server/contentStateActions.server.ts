import 'server-only';

import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import type { ActionResult } from '../../lib/actionResult';
import { type ContentTable, purgeRow, setTrashed } from './contentState.server';
import { permittedInput } from './permittedInput.server';
const idSchema = z.object({ id: z.uuid() });

/**
 * 휴지통 · 복구 · 완전 삭제의 Server Action 몸통 — 메뉴 하나가 표 하나를 쓰는 콘텐츠(주보 · 교회앨범 · 설교 시트지).
 * 휴지통 · 복구는 «삭제» 권한 · 공개 화면도 갱신(changed), 완전 삭제는 «완전 삭제» 권한 · 휴지통 목록만 갱신(공개 화면엔 이미 없다).
 * 주일광고 · 성복의 뜰은 입력의 메뉴로 권한을 보므로(한 표를 두 메뉴가 나눠 씀) 따로 쓴다.
 * 'use server' 파일이 아니라 화면에서 바로 부를 수 없다 — 각 액션 파일이 감싸서 내보낸다.
 */
export const contentStateActions = ({
  table,
  menuKey,
  adminPath,
  changed,
  duplicate,
}: {
  table: ContentTable;
  menuKey: string;
  /** 관리자 목록 · 상세 — 완전 삭제 뒤 다시 그린다 */
  adminPath: string;
  /** 휴지통 · 복구 뒤 — 관리자 화면 + 공개 화면 태그 */
  changed: () => void;
  /** 복구할 때 같은 값(날짜 · 주소 번호)이 이미 있으면 알리는 문장 */
  duplicate: string;
}) => {
  const trashOrRestore = async (raw: unknown, trashed: boolean): Promise<ActionResult> => {
    const input = await permittedInput(menuKey, 'DELETE', idSchema, raw);
    if (!input.ok) return input;
    const client = await createSupabaseServerClient();
    const res = await setTrashed(client, table, input.data.id, trashed, {}, duplicate);
    if (res.ok) changed();
    return res;
  };
  return {
    trash: (raw: unknown) => trashOrRestore(raw, true),
    restore: (raw: unknown) => trashOrRestore(raw, false),
    purge: async (raw: unknown): Promise<ActionResult> => {
      const input = await permittedInput(menuKey, 'PURGE', idSchema, raw);
      if (!input.ok) return input;
      const res = await purgeRow(await createSupabaseServerClient(), table, input.data.id, {});
      if (res.ok) revalidatePath(adminPath, 'layout');
      return res;
    },
  };
};
