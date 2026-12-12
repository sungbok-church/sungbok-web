'use client';

// 콘텐츠 폼(주보 · 교회앨범 · 주일광고 · 성복의 뜰 · 설교 시트지 · 홈 히어로 · 다음세대 부서)의 저장 흐름 — 폼마다 손으로 붙이던
// 접착 코드를 한곳에. 폼은 TanStack Form 의 useForm 을 직접 만들고(칸 · 검사 · onSubmit 은 폼마다 다르다) 이 훅에 넘긴다.
//   · 두 번 보내기 막기 — 저장 중(isSubmitting)이거나 저장하고 다른 화면으로 가는 중(done)이면 다시 보내지 않는다
//   · 다시 낼 때 남은 서버 칸 오류를 지운다(clearAllSubmitErrors — 지우지 않으면 아무 반응 없이 막힌다)
//   · 저장할 수 있는 때(canSave) — 올리는 중이 아니고, 바뀐 것이 있어야 하는 폼(공개된 글 · 부서 · 히어로)은 바뀌었을 때만
//   · Ctrl/⌘+S · 칸에서 Enter = 지금 상태 그대로 저장(saveAsIs), 단추 = 상태를 정해 저장(submitAs)
//   · 나가기 확인(바뀐 것 · 올리는 중), 쓰던 내용 임시 보관 — 수정 화면은 내가 바꾼 칸만(남이 그사이 저장한 칸을 덮지 않게)
//   · 저장 성공 뒤(finish) — 보관을 지우고, 폼을 저장한 값으로 맞추고(나가기 확인이 풀리게), 다른 화면으로
// 사용자 · 그룹 · 새 사용자 · 새 그룹 · 새가족 · 로고 · 예배 시간표 폼은 저장 모양이 달라(권한 묶음 · 단계 · 보관 없음) 쓰지 않는다.
import { clearAllSubmitErrors } from '@/domains/admin/components/features/AdminForm';
import { useResetAfterSave } from '@/domains/admin/components/features/ResetAfterSave';
import { changedFields } from '@/domains/admin/lib/draftChanges';
import { type AnyFormApi, useStore } from '@tanstack/react-form';
import { useRef, useState } from 'react';

import { useAdminNavigate } from './useAdminNavigate';
import { useFormDraft, useSaveShortcut, useUnsavedGuard } from './useFormGuards';

type Options<V> = {
  form: AnyFormApi;
  userId: string;
  /** 임시 보관 칸 — «bulletin:<id 또는 new>» */
  formKey: string;
  /** 수정 화면 — 보관은 연 때와 달라진 칸만 */
  editing: boolean;
  /** 보관을 켤 때(사용자를 받은 뒤 · 서버가 정한 값을 채운 뒤 — useFormDraft 의 enabled) */
  draftEnabled: boolean;
  /** 보관에 늘 함께 담을 값(부서 — 연 때의 예배 줄) */
  draftExtra?: (values: V) => Partial<V>;
  /** 파일을 올리는 · 만드는 중 — 저장을 막고 떠날 때 묻는다 */
  busy?: boolean;
  /** 바뀐 것이 있어야 저장한다(공개된 글 — 그대로 다시 저장할 까닭이 없다 · 늘 수정 화면인 부서 · 히어로) */
  requireChange: boolean;
};

export const useContentFormLifecycle = <V extends Record<string, unknown>>({
  form,
  userId,
  formKey,
  editing,
  draftEnabled,
  draftExtra,
  busy = false,
  requireChange,
}: Options<V>) => {
  const navigate = useAdminNavigate();
  const markSaved = useResetAfterSave();
  const values = useStore(form.store, s => s.values) as V;
  const dirty = useStore(form.store, s => s.isDirty);
  const isSubmitting = useStore(form.store, s => s.isSubmitting);
  const attempted = useStore(form.store, s => s.submissionAttempts > 0);

  // 저장해 다른 화면으로 가는 중 — 화면이 바뀌기 전에 다시 눌러 같은 글이 또 생기지 않게(isSubmitting 은 그 전에 풀린다).
  // 막기는 ref 로(같은 틱의 두 번째 누름까지 바로 막는다), 단추의 «저장 중» 표시는 state 로(그리는 중에는 ref 를 읽지 않는다)
  const done = useRef(false);
  const [finished, setFinished] = useState(false);
  const [seen] = useState(() => form.state.values as V);
  const draft = useFormDraft<Partial<V>>({
    userId,
    formKey,
    values: { ...(editing ? changedFields(seen, values) : values), ...draftExtra?.(values) },
    dirty,
    enabled: draftEnabled,
  });
  useUnsavedGuard(dirty || busy);

  const canSave = !busy && (!requireChange || dirty);
  // 상태는 그리는 값이 아니라 지금 값을 읽는다 — 같은 틱에 두 번 눌러도 두 번째는 막힌다
  const blocked = () => form.state.isSubmitting || done.current;
  /**
   * 단추([임시저장] · [공개]) — 이번 제출의 상태를 { status } 로 함께 넘긴다(폼의 onSubmitMeta). 남겨 두는 값(ref)이 아니라
   * 제출에 실어 보내야, 검사에 걸려 멈춘 뒤 다음 Ctrl/⌘+S 가 «공개» 를 이어받지 않는다. 올리는 중 · 바뀐 것 없음은 단추가 꺼져 막는다
   */
  const submitAs = (status: 'DRAFT' | 'PUBLISHED') => {
    if (blocked()) return;
    clearAllSubmitErrors(form);
    void form.handleSubmit({ status });
  };
  /** 칸에서 Enter · Ctrl/⌘+S — 지금 상태 그대로, 단추와 같은 조건일 때만 */
  const saveAsIs = () => {
    if (!canSave || blocked()) return;
    clearAllSubmitErrors(form);
    void form.handleSubmit();
  };
  useSaveShortcut(saveAsIs);

  /**
   * 저장 성공 뒤 — 보관을 지우고, 폼을 저장한 값으로 맞춘 뒤(나가기 확인이 풀린다) 옮긴다. 옮기는 동안 다시 보내지 않는다.
   * 새로 만들기 화면은 떠나면 다음에 올 때 빈 폼으로 시작한다(ResetAfterSave — 숨겨 둔 화면에 «다시 보내지 않음» 이 남지 않게)
   */
  const finish = (saved: V, href: string) => {
    draft.clear();
    form.reset(saved);
    done.current = true;
    setFinished(true);
    markSaved();
    navigate(href);
  };

  /** 보관된 글 불러오기 — 기본은 폼에 있는 칸 가운데 보관된 칸만 되살린다. 폼마다 규칙이 있으면 apply 로 */
  const restore = (apply?: (saved: Partial<V>) => void) =>
    draft.restore(
      apply ??
        (saved => {
          for (const k of Object.keys(seen))
            if (saved[k] !== undefined) form.setFieldValue(k, saved[k] as never);
        })
    );

  return {
    values,
    dirty,
    attempted,
    /** 저장 중이거나 저장하고 옮기는 중 — 단추를 «저장 중» 으로 */
    submitting: isSubmitting || finished,
    canSave,
    submitAs,
    saveAsIs,
    finish,
    draft: { available: draft.available, discard: draft.discard, restore },
  };
};
