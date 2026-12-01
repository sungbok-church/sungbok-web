'use server';

import { HOME_HERO_TAG } from '@/domains/home/api/homeTags';
import { fail } from '@/shared/api/result';
import { createSupabaseServerClient } from '@/shared/api/supabase/serverClient.server';
import { revalidatePath, updateTag } from 'next/cache';

import { type ActionResult, parseInput } from '../../lib/actionResult';
import { homeHeroSaveSchema } from '../../lib/input/homeHeroInput';
import { actionPermission, NO_PERMISSION } from '../server/adminContext.server';
import { writeFileList } from '../server/fileList.server';
import { updateVersioned } from '../server/versionedUpdate.server';

// 홈 히어로 저장(패키지 C2, 설계 6.12) — 설정이라 저장하면 바로 공개된다. 같은 줄의 LP 영상(홈 턴테이블 — 영상 · 위 글자 · 채널 칩)도 함께 고친다. 대표 사진은 저장마다 새 묶음에 적고(폭별 파일 포함),
// 한 줄뿐인 설정 행(옮기기 스크립트가 만든다)을 고친다. 화면을 연 뒤 바뀌었으면 «충돌».

export const saveHomeHero = async (raw: unknown): Promise<ActionResult<{ updatedAt: string }>> => {
  if (!(await actionPermission('home-hero', 'UPDATE'))) return NO_PERMISSION;
  const input = parseInput(homeHeroSaveSchema, raw);
  if (!input.ok) return input;
  const { kind, photo, videoId, youthVideoId, youthEyebrow, youthTitle, youthChannel, updatedAt } =
    input.data;
  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase.from('home_hero').select('id').maybeSingle();
  if (!row) return fail('NOT_FOUND');
  const list = await writeFileList(supabase, 'home-hero', photo);
  if (!list.ok || !list.data) return list.ok ? fail('INTERNAL') : list;
  const res = await updateVersioned(supabase, 'home_hero', row.id, updatedAt, {
    kind,
    photo_list_id: list.data.listId,
    youtube_video_id: videoId,
    youth_video_id: youthVideoId,
    youth_eyebrow: youthEyebrow,
    youth_title: youthTitle,
    youth_channel_label: youthChannel?.label ?? null,
    youth_channel_href: youthChannel?.href ?? null,
  });
  if (res.ok) {
    revalidatePath('/admin/home-hero');
    updateTag(HOME_HERO_TAG);
  }
  return res;
};
