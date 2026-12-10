// 변경 이력 한 줄을 사람이 읽는 «칸: 이전 → 이후» 목록으로(설계 6.7).
// changes 모양: 등록 = 새 값, 삭제 = 지워진 값, 수정 = {칸: [이전, 이후]}, 개인정보 칸 = null(값 숨김), 엑셀 = {count}.
import { formatAdminTime } from './adminTime';
import {
  ACTION_NAMES,
  FIELD_LABELS,
  TABLE_FIELD_LABELS,
  MASKED_FIELDS,
  REFERENCE_FIELDS,
  TABLE_LABELS,
} from './auditLabels';
import { ACTION_LABELS } from './permissionMatrix';
import { DEPARTMENTS } from './departments';
import { NOTIFICATION_KINDS } from './notifications';
import { WORSHIP_DAY_LABEL } from '@/domains/home/api/worshipSchedule';

export type ChangeLine = { field: string; before: string; after: string };
type AuditRow = { table_name: string; action: string; changes: unknown };

/** 값을 남기지 않는 개인정보 칸의 표시(historyRows 도 이 값으로 «바뀜» 을 가린다) */
export const HIDDEN = '(값 숨김)';
const SKIP = new Set(['id']);

export const tableLabel = (table: string) => TABLE_LABELS[table] ?? table;
export const actionLabel = (action: string) => ACTION_NAMES[action] ?? action;
const fieldLabel = (table: string, field: string) =>
  TABLE_FIELD_LABELS[table]?.[field] ?? FIELD_LABELS[field] ?? field;

/** id → 이름(메뉴 · 그룹 · 사용자 등). 화면이 읽어서 넘긴다 */
export type NameLookup = Readonly<Record<string, string>>;

const DEPARTMENT_LABELS: Record<string, string> = Object.fromEntries(
  DEPARTMENTS.map(d => [d.value, d.label])
);
/** 콘텐츠 상태(content_status) */
const CONTENT_STATUS_LABELS: Record<string, string> = { DRAFT: '임시저장', PUBLISHED: '공개' };

const VALUE_LABELS: Record<string, Record<string, string>> = {
  action: ACTION_LABELS,
  actions: ACTION_LABELS,
  department: DEPARTMENT_LABELS,
  status: CONTENT_STATUS_LABELS,
  feed: { ANNOUNCEMENTS: '주일광고', GARDEN: '성복의 뜰' },
  date_from: { EVENT: '행사 날짜', UPLOAD: '유튜브 업로드' },
  favicon_from: { LOGO: '로고와 같게', OWN: '따로 올리기' },
  day: WORSHIP_DAY_LABEL,
  // 메뉴(ADR 0034) — 분류 종류 · 영역
  kind: { BUILTIN: '기본 페이지', VIDEO: '영상' },
  child_kinds: { BUILTIN: '기본 페이지', VIDEO: '영상' },
  area: { ADMIN: '관리자', SITE: '홈페이지' },
  // 사용자의 알림 메일(ADR 0038)
  notify_kinds: Object.fromEntries(NOTIFICATION_KINDS.map(n => [n.kind, n.label])),
};

/** 이름이 _at 으로 끝나도 날짜 없는 시각인 칸(예배 시각 «11:00:00») — «시:분» 으로 */
const TIME_OF_DAY_FIELDS = new Set(['starts_at']);

/** 등록 때는 늘 비어 있어 보일 것이 없는 칸(휴지통) */
const EMPTY_ON_INSERT = new Set(['deleted_at', 'deleted_by']);

/** 비어 있을 때의 뜻이 정해진 칸 — 부서 범위가 비면 «모든 부서»(설계 6.4) */
const EMPTY_LABELS: Record<string, string> = {
  department: '모든 부서',
  // 메뉴 이름을 비우면 기본 이름(default_label)을 쓴다
  label: '(기본 이름)',
  // 알림 메일 — 받을 주소가 비면 로그인 이메일로, 켠 알림이 없으면 받지 않는다
  notify_email: '(로그인 이메일)',
  notify_kinds: '받지 않음',
};

/** 줄 목록 칸(새가족 안내의 절차 · 과정 · 섬기는 이들 · 양육·훈련 — jsonb)의 한 줄 — «제목(이름) — 설명». 없으면 JSON 그대로 */
/** 설명은 앞 20자 — 설명만 바꿔도 앞뒤가 다르게 보이게, 줄이 너무 길지 않게 */
const SNIPPET = 20;
const snippet = (t: string) => (t.length > SNIPPET ? `${t.slice(0, SNIPPET)}…` : t);

/** 양육·훈련 과정 한 줄 — «이름 N주 — 설명 앞 20자» */
const courseItem = (c: Record<string, unknown>): string => {
  const head = `${String(c.name)} ${String(c.weeks)}주`;
  return typeof c.description === 'string' && c.description
    ? `${head} — ${snippet(c.description)}`
    : head;
};

/**
 * 섬기는 이들의 옛 기록(2026-12-08 전 — 직분이 코드 값 role)의 이름. 지금은 공통코드 id(role_id)라 이름표(names)로 읽는다
 * (staff.ts 의 기본 직분과 같은 이름 — 그 파일은 사진을 함께 불러 여기서 가져오지 않는다)
 */
const OLD_STAFF_ROLE_LABELS: Record<string, string> = {
  PASTOR: '목사',
  EVANGELIST: '전도사',
  COORDINATOR: '간사',
};

/** 섬기는 이들 한 사람의 직분 이름 — role_id 는 이름표(없으면 id 그대로 — 다른 참조 칸과 같게), 옛 role 은 그때의 이름 */
const staffRoleOf = (o: Record<string, unknown>, names: NameLookup): string | null => {
  if (typeof o.role_id === 'string') return names[o.role_id] ?? o.role_id;
  if (typeof o.role === 'string') return OLD_STAFF_ROLE_LABELS[o.role] ?? o.role;
  return null;
};

const listItem = (o: Record<string, unknown>, names: NameLookup): string => {
  // 섬기는 이들은 이름 직분(담당), 양육·훈련 코스는 제목(과정 · 주), 나머지는 제목 — 설명. 직분 · 담당 · 주만 바꿔도 앞뒤가 다르게
  const title = typeof o.title === 'string' ? o.title : typeof o.name === 'string' ? o.name : null;
  if (title === null) return JSON.stringify(o);
  const role = staffRoleOf(o, names);
  const name = role ? `${title} ${role}` : title;
  const inner = Array.isArray(o.duties)
    ? o.duties.filter(d => typeof d === 'string' && d).join(' · ')
    : Array.isArray(o.courses)
      ? o.courses
          .map(c => (c && typeof c === 'object' ? courseItem(c as Record<string, unknown>) : ''))
          .filter(Boolean)
          .join(', ')
      : '';
  if (inner) return `${name}(${inner})`;
  return typeof o.desc === 'string' && o.desc ? `${name} — ${o.desc}` : name;
};

const show = (value: unknown, field = '', names: NameLookup = {}): string => {
  if (value === null || value === undefined) return EMPTY_LABELS[field] ?? '(없음)';
  if (typeof value === 'boolean') return value ? '예' : '아니오';
  if (Array.isArray(value))
    return value.length === 0 && EMPTY_LABELS[field]
      ? EMPTY_LABELS[field]
      : value.map(v => show(v, field, names)).join(', ');
  if (typeof value === 'object') return listItem(value as Record<string, unknown>, names);
  const text = String(value);
  if (REFERENCE_FIELDS.has(field)) return names[text] ?? text;
  if (TIME_OF_DAY_FIELDS.has(field)) return text.slice(0, 5);
  // 시각 칸(…_at)은 서울 시각으로
  if (field.endsWith('_at')) return formatAdminTime(text);
  return VALUE_LABELS[field]?.[text] ?? text;
};

export const formatChanges = (
  { table_name, action, changes }: AuditRow,
  names: NameLookup = {}
): ChangeLine[] => {
  const masked = new Set(MASKED_FIELDS[table_name] ?? []);
  const entries = Object.entries(
    changes && typeof changes === 'object' ? (changes as Record<string, unknown>) : {}
  ).filter(
    ([field, value]) =>
      !SKIP.has(field) && !(action === 'INSERT' && value === null && EMPTY_ON_INSERT.has(field))
  );

  if (action === 'EXPORT') {
    const count = (changes as { count?: unknown } | null)?.count;
    return [{ field: '엑셀로 받기', before: '', after: `${show(count)}건` }];
  }
  return entries.map(([field, value]) => {
    const name = fieldLabel(table_name, field);
    const hidden = value === null && masked.has(field);
    if (hidden && action === 'UPDATE') return { field: name, before: HIDDEN, after: HIDDEN };
    if (action === 'UPDATE' && Array.isArray(value) && value.length === 2) {
      return {
        field: name,
        before: show(value[0], field, names),
        after: show(value[1], field, names),
      };
    }
    const shown = hidden ? HIDDEN : show(value, field, names);
    return action === 'DELETE'
      ? { field: name, before: shown, after: '' }
      : { field: name, before: '', after: shown };
  });
};

/** 예배 줄 하나의 이름(변경 이력에서 어느 줄인지) — 부서가 비면 장년 */
export const worshipRowLabel = ({
  department,
  name,
}: {
  department: string | null;
  name: string;
}) => `${department ? (DEPARTMENT_LABELS[department] ?? department) : '장년'} ${name}`;

const SUBJECT_FIELDS = ['name', 'label', 'title'];

/** 이력 한 줄의 대상 이름(«사용자 · 홍길동» 의 뒷부분) — 바뀐 값에 이름 칸이 있을 때만. 수정이면 바뀐 뒤의 이름. */
export const subjectOf = ({ changes }: AuditRow): string | null => {
  if (!changes || typeof changes !== 'object') return null;
  const record = changes as Record<string, unknown>;
  for (const field of SUBJECT_FIELDS) {
    const value = record[field];
    const shown = Array.isArray(value) && value.length === 2 ? value[1] : value;
    if (typeof shown === 'string' && shown) return shown;
  }
  return null;
};
