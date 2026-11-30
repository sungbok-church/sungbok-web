'use client';

import { saveWorship } from '@/domains/admin/api/actions/worshipActions';
import type { WorshipEditRow } from '@/domains/admin/api/server/worship.server';
import {
  type WorshipEditorRow,
  WorshipRowsEditor,
} from '@/domains/admin/components/widgets/WorshipRowsEditor';
import { useUnsavedGuard } from '@/domains/admin/hooks/useFormGuards';
import { worshipSaveSchema } from '@/domains/admin/lib/input/worshipInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import type { DepartmentSlug } from '@/domains/next-generation/config/departmentSlug';
import { Button } from '@/shared/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';
import { Spinner } from '@/shared/components/ui/spinner';
import { useState, useTransition } from 'react';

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

/**
 * 예배 시간표의 무리 하나(장년 · 부서) — 줄을 고치고 [저장] 으로 무리를 통째로 바꾼다(저장하면 바로 공개). 화면을 연 뒤 다른
 * 사람이 같은 무리를 저장했으면 저장하지 않는다(충돌). 무리마다 따로 저장한다.
 * 서버 값이 새로 오면(저장 뒤 · 다른 카드 저장으로 다시 그려질 때) 고치는 중이 아닐 때만 받는다 — 고치는 중이면 그 값을 지키고,
 * 연 때의 목록(seen)도 그대로 두어 다음 저장이 충돌로 걸러지게 한다.
 */
const WorshipGroupCard = ({ group }: { group: WorshipGroup }) => {
  const [base, setBase] = useState(() => ({
    source: group.rows,
    rows: toEditor(group.rows),
    seen: seenOf(group.rows),
  }));
  const [rows, setRows] = useState(base.rows);
  const [showErrors, setShowErrors] = useState(false);
  const [pending, startTransition] = useTransition();
  const dirty = !same(rows, base.rows);
  if (group.rows !== base.source && !dirty) {
    const next = { source: group.rows, rows: toEditor(group.rows), seen: seenOf(group.rows) };
    setBase(next);
    setRows(next.rows);
  }
  useUnsavedGuard(dirty);

  const save = () => {
    const input = { department: group.department, seen: base.seen, rows: strip(rows) };
    if (!worshipSaveSchema.safeParse(input).success) {
      setShowErrors(true);
      return;
    }
    startTransition(async () => {
      const result = await saveWorship(input);
      notifyResult(result);
      // 저장했으면 지금 값이 기준 — 서버가 새 값(수정 시각)을 보내면 위에서 받는다(액션이 이 화면을 다시 그린다).
      // 충돌이면 고친 값을 그대로 둔다(알림이 새로고침을 권한다)
      if (result.ok) {
        setBase(b => ({ ...b, rows }));
        setShowErrors(false);
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{group.title}</CardTitle>
        <CardDescription>{rows.length}개</CardDescription>
      </CardHeader>
      <CardContent>
        <WorshipRowsEditor
          idPrefix={`worship-${group.department ?? 'adult'}`}
          caption={group.title}
          rows={rows}
          onChange={setRows}
          showErrors={showErrors}
          disabled={pending}
          newName={group.department ? group.title.replace(/ 예배$/, '') : ''}
        />
      </CardContent>
      <CardFooter className="justify-end gap-2">
        {dirty && (
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              setRows(base.rows);
              setShowErrors(false);
            }}
          >
            되돌리기
          </Button>
        )}
        <Button type="button" disabled={!dirty || pending} onClick={save}>
          {pending && <Spinner data-icon="inline-start" />}
          저장
        </Button>
      </CardFooter>
    </Card>
  );
};

/** 예배 시간표 화면 — 장년 · 부서 무리마다 카드 하나 */
export const WorshipScheduleForm = ({ groups }: { groups: WorshipGroup[] }) => (
  <div className="flex flex-col gap-6">
    {groups.map(g => (
      <WorshipGroupCard key={g.department ?? 'adult'} group={g} />
    ))}
  </div>
);
