import { IntentLink as Link } from '@/domains/admin/components/features/IntentLink';
import { MENU_ICONS } from '@/domains/admin/components/features/MenuIcon';
import {
  type AdminNavGroup,
  type NavSection,
  navRows,
  navSection,
} from '@/domains/admin/lib/adminNav';
import { sections as siteSections } from '@/shared/config/siteNav';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { ChevronRightIcon, CircleIcon } from 'lucide-react';

/** 고칠 화면이 없는 홈페이지 메뉴 — 무엇이 채우는지만 흐리게(예배 영상은 유튜브 재생목록에서 온다) */
const AUTO_ROWS: Readonly<Record<string, readonly { label: string; source: string }[]>> = {
  'site-worship': (siteSections.find(s => s.slug === 'worship')?.children ?? []).map(c => ({
    label: c.label,
    source: '유튜브',
  })),
};

const TITLES: Record<Exclude<NavSection, 'top'>, string> = { site: '홈페이지', manage: '관리' };

/**
 * 대시보드의 홈페이지 지도(2026-12-07 ADR 0035) — 왼쪽 메뉴와 같은 묶음을 칸으로. «홈페이지» 칸은 홈페이지 메뉴와 같은 이름 · 순서,
 * 아래 «관리» 칸은 홈페이지에 없는 것. 왼쪽 메뉴처럼 권한 있는 메뉴만(nav 가 이미 거른 것) 보인다.
 */
export const NavMap = ({ nav }: { nav: readonly AdminNavGroup[] }) => (
  <>
    {(['site', 'manage'] as const).map(section => {
      const groups = nav.filter(g => navSection(g) === section);
      if (groups.length === 0) return null;
      return (
        <section key={section} aria-labelledby={`map-${section}`} className="flex flex-col gap-3">
          <h2 id={`map-${section}`} className="m-0 text-base font-medium">
            {TITLES[section]}
          </h2>
          <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 xl:grid-cols-4">
            {groups.map(group => (
              <li key={group.key}>
                <GroupCard group={group} />
              </li>
            ))}
          </ul>
        </section>
      );
    })}
  </>
);

const ROW =
  'hover:bg-muted focus-visible:ring-ring/50 flex min-h-9 items-center gap-2 rounded-md px-2.5 py-1.5 text-sm no-underline outline-none focus-visible:ring-[3px]';

const GroupCard = ({ group }: { group: AdminNavGroup }) => {
  // 묶음 밖의 화면(홈)은 칸 제목 자체가 그 화면
  const leaf = !group.label ? group.items[0] : null;
  const Icon = MENU_ICONS[leaf?.key ?? group.key] ?? CircleIcon;
  const rows = leaf ? [] : navRows(group);
  const auto = leaf ? [] : (AUTO_ROWS[group.key] ?? []);
  return (
    // 묶음 밖 화면(홈)은 한 줄짜리 칸 — 옆 칸 높이만큼 늘이지 않는다
    <Card size="sm" className={cn(!leaf && 'h-full')}>
      <CardHeader>
        <CardTitle role="heading" aria-level={3}>
          {leaf ? (
            <Link href={leaf.href} className={cn(ROW, '-mx-2.5')}>
              <Icon aria-hidden className="text-muted-foreground size-4" />
              {leaf.label}
              <ChevronRightIcon aria-hidden className="text-muted-foreground ml-auto size-4" />
            </Link>
          ) : (
            <span className="flex items-center gap-2">
              <Icon aria-hidden className="text-muted-foreground size-4" />
              {group.label}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      {rows.length + auto.length > 0 && (
        <CardContent>
          <ul className="m-0 -mx-2.5 flex list-none flex-col p-0">
            {rows.map(row => (
              <li key={row.key}>
                <Link href={row.href} className={ROW}>
                  {row.label}
                  {row.badge ? (
                    <Badge className="tabular-nums">
                      <span className="sr-only">처리할 것 </span>
                      {row.badge}
                      <span className="sr-only">건</span>
                    </Badge>
                  ) : null}
                  <ChevronRightIcon aria-hidden className="text-muted-foreground ml-auto size-4" />
                </Link>
              </li>
            ))}
            {auto.map(a => (
              <li
                key={a.label}
                className="text-muted-foreground flex min-h-9 items-center gap-2 px-2.5 py-1.5 text-sm"
              >
                {a.label}
                <span className="ml-auto text-xs">{a.source}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      )}
    </Card>
  );
};
