import {
  checkedKeys,
  hasExport,
  type Level,
  LEVEL_LABELS,
  type MatrixRow,
  permissionKey,
  rowLevel,
  rowLevels,
  setAllLevels,
  setExport,
  setRowLevel,
} from '@/domains/admin/lib/permissionMatrix';
import { Checkbox } from '@/shared/components/ui/checkbox';
import { Field, FieldLabel } from '@/shared/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/shared/components/ui/radio-group';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import { CheckIcon } from 'lucide-react';
import { Fragment } from 'react';

interface Props {
  rows: MatrixRow[];
  /** 켜진 칸(permissionKey). 주지 않으면 rows 의 처음 상태 */
  checked?: ReadonlySet<string>;
  /** 주면 고칠 수 있는 표(그룹 등록 · 수정 — «전체 관리» 만), 없으면 보기 전용(그룹 상세). 새 칸 집합을 넘긴다 — 저장은 폼이 한다 */
  onChange?: (next: Set<string>) => void;
}

const LEVELS = Object.keys(LEVEL_LABELS) as Level[];
const EXPORT_LABEL = '엑셀로 받기';

/** 단계 고르기 — 없음 · 보기 · 관리(그 메뉴에 없는 단계는 그리지 않는다). 무엇의 권한인지는 묶음 이름(«주보 권한»)이 알린다 */
const LevelPicker = ({
  id,
  name,
  levels,
  value,
  onPick,
}: {
  id: string;
  name: string;
  levels: readonly Level[];
  value: string;
  onPick: (level: Level) => void;
}) => (
  <RadioGroup
    value={value}
    onValueChange={v => onPick(v as Level)}
    aria-label={`${name} 권한`}
    className="flex w-auto gap-4"
  >
    {levels.map(level => (
      <Field key={level} orientation="horizontal" className="w-auto">
        <RadioGroupItem value={level} id={`perm-${id}-${level}`} />
        <FieldLabel htmlFor={`perm-${id}-${level}`} className="font-normal">
          {LEVEL_LABELS[level]}
        </FieldLabel>
      </Field>
    ))}
  </RadioGroup>
);

/**
 * 그룹 권한 표(2026-12-07 ADR 0035) — 줄은 메뉴(대메뉴로 묶음, 왼쪽 메뉴와 같은 순서), 칸은 «없음 / 보기 / 관리» 와 엑셀.
 * DB 의 기능 7개는 그대로 — 보기 = 조회 · 이력, 관리 = 보기 + 등록 · 수정 · 삭제 · 영구 삭제(permissionMatrix). 칸마다 따로 고른
 * 예전 그룹은 «일부» 로 보이고, 단계를 고르면 맞춰진다. 맨 위 «모든 메뉴» 로 한꺼번에.
 */
export const PermissionMatrix = ({ rows, checked, onChange }: Props) => {
  const current = checked ?? new Set(checkedKeys(rows));
  // 이어진 줄끼리 묶는다 — 묶음 밖 메뉴(홈 · 찾아오시는 길)가 맨 위 한 덩어리로 모이지 않고 왼쪽 메뉴의 제자리에 서게
  const groups = rows.reduce<{ label: string; rows: MatrixRow[] }[]>((acc, row) => {
    const last = acc.at(-1);
    if (last && last.label === row.groupLabel) last.rows.push(row);
    else acc.push({ label: row.groupLabel, rows: [row] });
    return acc;
  }, []);
  const exportCol = rows.some(hasExport);
  const levels = rows.map(r => rowLevel(r, current));
  const allSame = levels.every(l => l === levels[0]) && levels[0] !== 'partial' ? levels[0] : '';

  return (
    <div className="flex flex-col gap-3">
      {/* 단계가 무엇을 여는지 — «관리» 는 완전히 지우기까지 열린다 */}
      <p className="text-muted-foreground m-0 text-sm">
        보기: 내용과 변경 이력을 봅니다. 관리: 보기에 더해 만들고 · 고치고 · 지웁니다(완전히
        지우기까지).
      </p>
      {/* 표가 카드 폭을 밀어내지 않게(옆으로 밀리는 것은 표 안에서만) 폭 계산에서 내용을 뺀다 */}
      <div className="overflow-hidden rounded-lg border contain-inline-size">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="bg-muted sticky left-0 z-10 min-w-32">메뉴</TableHead>
              <TableHead>권한</TableHead>
              {exportCol && <TableHead className="text-center">{EXPORT_LABEL}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {onChange && (
              <TableRow className="hover:bg-transparent">
                <TableCell className="bg-card sticky left-0 z-10 font-medium">모든 메뉴</TableCell>
                <TableCell colSpan={exportCol ? 2 : 1}>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <LevelPicker
                      id="all"
                      name="모든 메뉴"
                      levels={LEVELS}
                      value={allSame}
                      onPick={level => onChange(setAllLevels(rows, current, level))}
                    />
                    {!allSame && <span className="text-muted-foreground text-xs">일부</span>}
                  </div>
                </TableCell>
              </TableRow>
            )}
            {groups.map(({ label, rows: groupRows }, gi) => (
              <Fragment key={`${gi}-${label}`}>
                {label && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell
                      colSpan={exportCol ? 3 : 2}
                      className="text-muted-foreground text-xs font-medium"
                    >
                      <span className="sticky left-2">{label}</span>
                    </TableCell>
                  </TableRow>
                )}
                {groupRows.map(row => {
                  const level = rowLevel(row, current);
                  const exportOn = current.has(permissionKey(row.menuKey, 'EXPORT'));
                  return (
                    <TableRow key={row.menuKey}>
                      <TableCell className="bg-card sticky left-0 z-10 font-medium">
                        {row.label}
                      </TableCell>
                      <TableCell>
                        {onChange ? (
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                            <LevelPicker
                              id={row.menuKey}
                              name={row.label}
                              levels={rowLevels(row)}
                              value={level === 'partial' ? '' : level}
                              onPick={l => onChange(setRowLevel(rows, current, row.menuKey, l))}
                            />
                            {level === 'partial' && (
                              <span className="text-muted-foreground text-xs">일부</span>
                            )}
                          </div>
                        ) : (
                          <span className={level === 'none' ? 'text-muted-foreground' : undefined}>
                            {level === 'partial' ? '일부' : LEVEL_LABELS[level]}
                          </span>
                        )}
                      </TableCell>
                      {exportCol && (
                        <TableCell>
                          <div className="flex justify-center">
                            {!hasExport(row) ? null : onChange ? (
                              <Checkbox
                                aria-label={`${row.label} ${EXPORT_LABEL}`}
                                checked={exportOn}
                                onCheckedChange={on =>
                                  onChange(setExport(rows, current, row.menuKey, on))
                                }
                              />
                            ) : exportOn ? (
                              <CheckIcon aria-label={`${EXPORT_LABEL} 있음`} className="size-4" />
                            ) : (
                              <span className="sr-only">{EXPORT_LABEL} 없음</span>
                            )}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};
