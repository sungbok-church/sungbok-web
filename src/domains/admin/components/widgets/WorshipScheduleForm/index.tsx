'use client';

import { saveWorship } from '@/domains/admin/api/actions/worshipActions';
import type { WorshipEditRow } from '@/domains/admin/api/server/worship.server';
import {
  type WorshipEditorRow,
  WorshipRowsEditor,
} from '@/domains/admin/components/widgets/WorshipRowsEditor';
import { worshipSaveSchema } from '@/domains/admin/lib/input/worshipInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import type { DepartmentSlug } from '@/domains/next-generation/config/departmentSlug';
import { FormActions } from '@/domains/admin/components/features/AdminForm';
import { useAdminNavigate } from '@/domains/admin/hooks/useAdminNavigate';
import { useSaveShortcut, useUnsavedGuard } from '@/domains/admin/hooks/useFormGuards';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';
import { toast } from '@/shared/components/ui/toast';
import { useRef, useState, useTransition } from 'react';

export type WorshipGroup = {
  /** 부서 무리면 그 부서, 장년은 null */
  department: DepartmentSlug | null;
  title: string;
  rows: WorshipEditRow[];
};

const toEditor = (rows: WorshipEditRow[]): WorshipEditorRow[] =>
  rows.map(r => ({
    key: r.id,
    id: r.id,
    day: r.day,
    name: r.name,
    startsAt: r.startsAt,
    place: r.place,
    note: r.note,
  }));
/** 저장되는 모양(앞뒤 빈칸은 서버 · DB 가 지운다 — 빈칸만 바꾼 것은 «바뀜» 이 아니다) */
const strip = (rows: WorshipEditorRow[]) =>
  rows.map(r => ({
    id: r.id,
    day: r.day,
    name: r.name.trim(),
    startsAt: r.startsAt,
    place: r.place.trim(),
    note: r.note.trim(),
  }));
const same = (a: WorshipEditorRow[], b: WorshipEditorRow[]) =>
  JSON.stringify(strip(a)) === JSON.stringify(strip(b));
const seenOf = (rows: WorshipEditRow[]) => rows.map(r => ({ id: r.id, updatedAt: r.updatedAt }));

type GroupState = {
  group: WorshipGroup;
  /** 이 상태를 만든 서버 값 — 새 값이 오면(저장 뒤 화면이 다시 그려질 때) 고치는 중이 아닌 무리만 받는다 */
  source: WorshipEditRow[];
  /** 연 때(또는 이 화면에서 저장한 뒤)의 줄 — «바뀜» 의 기준 */
  base: WorshipEditorRow[];
  rows: WorshipEditorRow[];
  /** 연 때의 수정 시각 — 그 뒤 다른 사람이 저장했으면 충돌 */
  seen: { id: string; updatedAt: string }[];
};

const keyOf = (g: WorshipGroup) => g.department ?? 'adult';
const inputOf = (s: GroupState) => ({
  department: s.group.department,
  seen: s.seen,
  rows: strip(s.rows),
});

/**
 * 예배 시간표 고치기(2026-12-01 사용자 — 홈 히어로 · 다음세대 부서와 같은 모양): 장년 · 부서 무리마다 카드 하나, 아래 막대의
 * [저장] 하나로 바뀐 무리를 모두 저장하고 보기 화면으로 돌아간다(저장하면 바로 공개). 저장은 무리마다 따로(save_worship) —
 * 하나가 막히면(충돌 · 오류) 거기서 멈추고, 앞에서 저장한 무리는 저장된 채로 알린다. [취소] 는 보기로.
 * 저장할 때마다 서버가 이 화면을 다시 그려 새 값(수정 시각)을 보낸다 — 고치는 중이 아닌 무리만 받고(저장한 무리는 새 «연 때»
 * 를 받아 다음 저장이 충돌로 막히지 않는다), 고치는 중인 무리(막힌 무리 · 그 뒤)는 고친 값과 연 때를 그대로 지킨다.
 */
export const WorshipScheduleForm = ({
  groups,
  cancelHref,
}: {
  groups: WorshipGroup[];
  cancelHref: string;
}) => {
  const navigate = useAdminNavigate();
  const fresh = (g: WorshipGroup): GroupState => {
    const rows = toEditor(g.rows);
    return { group: g, source: g.rows, base: rows, rows, seen: seenOf(g.rows) };
  };
  const [states, setStates] = useState<GroupState[]>(() => groups.map(fresh));
  // 서버 값이 새로 왔으면 고치는 중이 아닌 무리만 받는다(그리는 중에 맞춘다 — effect 로 맞추면 옛 값이 한 번 그려진다)
  const stale = groups.some(g => {
    const st = states.find(x => keyOf(x.group) === keyOf(g));
    return st && st.source !== g.rows && same(st.rows, st.base);
  });
  if (stale)
    setStates(list =>
      list.map(st => {
        const g = groups.find(x => keyOf(x) === keyOf(st.group));
        return g && st.source !== g.rows && same(st.rows, st.base) ? fresh(g) : st;
      })
    );
  const formRef = useRef<HTMLFormElement>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [pending, startTransition] = useTransition();
  const changed = states.filter(s => !same(s.rows, s.base));
  const dirty = changed.length > 0;
  useUnsavedGuard(dirty);

  const setRows = (key: string, rows: WorshipEditorRow[]) =>
    setStates(list => list.map(s => (keyOf(s.group) === key ? { ...s, rows } : s)));

  const save = () => {
    if (!dirty || pending) return;
    if (changed.some(s => !worshipSaveSchema.safeParse(inputOf(s)).success)) {
      setShowErrors(true);
      // 저장 막대는 맨 아래라 틀린 칸이 화면 밖일 수 있다 — 첫 틀린 칸으로 옮기고 알린다
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      );
      toast.add({ type: 'error', title: '고칠 칸이 있습니다. 표시된 칸을 확인해 주세요.' });
      return;
    }
    startTransition(async () => {
      const done: string[] = [];
      for (const s of changed) {
        const result = await saveWorship(inputOf(s));
        if (!result.ok) {
          // 앞에서 저장한 무리는 기준을 옮긴다(다시 보내지 않게) — 막힌 무리와 그 뒤는 고친 값 그대로
          setStates(list =>
            list.map(x => (done.includes(keyOf(x.group)) ? { ...x, base: x.rows } : x))
          );
          notifyResult({
            ...result,
            error: {
              ...result.error,
              message: `${done.length ? `${done.map(k => states.find(x => keyOf(x.group) === k)?.group.title).join(' · ')}는 저장했습니다. ` : ''}${s.group.title}: ${result.error.message}`,
            },
          });
          return;
        }
        done.push(keyOf(s.group));
      }
      setStates(list => list.map(x => ({ ...x, base: x.rows })));
      toast.add({ type: 'success', title: '저장했습니다.' });
      navigate(cancelHref);
    });
  };
  useSaveShortcut(save);

  return (
    <form
      ref={formRef}
      noValidate
      className="flex flex-col gap-6"
      onSubmit={e => {
        e.preventDefault();
        save();
      }}
    >
      {states.map(s => {
        const key = keyOf(s.group);
        return (
          <Card key={key}>
            <CardHeader>
              <CardTitle>{s.group.title}</CardTitle>
              <CardDescription>{s.rows.length}개</CardDescription>
            </CardHeader>
            <CardContent>
              <WorshipRowsEditor
                idPrefix={`worship-${key}`}
                caption={s.group.title}
                rows={s.rows}
                onChange={rows => setRows(key, rows)}
                showErrors={showErrors}
                disabled={pending}
                newName={s.group.department ? s.group.title.replace(/ 예배$/, '') : ''}
              />
            </CardContent>
          </Card>
        );
      })}
      <FormActions submitting={pending} canSubmit={dirty} cancelHref={cancelHref} />
    </form>
  );
};
