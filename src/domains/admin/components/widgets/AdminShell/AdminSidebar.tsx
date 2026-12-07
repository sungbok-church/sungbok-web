'use client';

import {
  activeNavItem,
  activeNavLink,
  type AdminNavGroup,
  type AdminNavItem,
  flattenNav,
  type NavRow,
  navRows,
  type NavSection,
  navSection,
} from '@/domains/admin/lib/adminNav';
import type { AdminUser } from '@/domains/admin/api/server/session.server';
import { MENU_ICONS } from '@/domains/admin/components/features/MenuIcon';
import { IntentLink } from '@/domains/admin/components/features/IntentLink';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/shared/components/ui/collapsible';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from '@/shared/components/ui/sidebar';
import {
  AdminBrandIcon,
  AdminBrandMark,
  BrandName,
} from '@/shared/components/features/BrandProvider';
import { Badge } from '@/shared/components/ui/badge';
import { ChevronRightIcon, CircleIcon } from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { UserMenu } from './UserMenu';

interface Props {
  nav: AdminNavGroup[];
  user: AdminUser;
  /** 사용자 정보의 이름(없으면 이메일을 보여 준다) */
  userName: string;
}

/**
 * 관리자 왼쪽 메뉴 — 대시보드 / «홈페이지»(홈페이지 메뉴와 같은 이름 · 순서) / «관리» 구역(ADR 0034), 구역 안은 대메뉴 › 세부 메뉴
 * (스타터 `next-shadcn-dashboard-starter` 의 app-sidebar 와 같은 구조, ADR 0017). 펼친 상태: 대메뉴를 눌러 접고 펼친다(Collapsible). 아이콘만 남긴 상태: 대메뉴를 누르면
 * 세부 메뉴가 오른쪽에 뜬다(DropdownMenu). 지금 화면만 강조하고, 그 대메뉴는 글씨만 굵게(한 화면에 강조 하나).
 * md(768) 아래에서는 시트로 열린다(ui/sidebar — shadcn 원본).
 */
export const AdminSidebar = ({ nav, user, userName }: Props) => {
  const pathname = usePathname();
  const { isMobile, state, setOpenMobile } = useSidebar();
  const active = activeNavItem(pathname, flattenNav(nav));
  const collapsed = state === 'collapsed' && !isMobile;
  // 좁은 화면의 시트는 항목을 누르면 닫는다
  const closeSheet = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="대시보드"
              render={<IntentLink href="/admin" onClick={closeSheet} />}
            >
              {/* 올린 로고가 있으면 그 그림(«로고 · 파비콘», 2026-12-01) — 펼치면 높이에 맞춘 로고, 접으면(아이콘만) 정사각형 파비콘 */}
              <span className="flex shrink-0 group-data-[collapsible=icon]:hidden">
                <AdminBrandMark
                  tileClassName="aspect-square size-8 rounded-md"
                  logoClassName="h-8 max-w-24"
                />
              </span>
              <span className="hidden shrink-0 group-data-[collapsible=icon]:flex">
                <AdminBrandIcon className="aspect-square size-8 rounded-md" />
              </span>
              <span className="grid flex-1 text-left leading-tight">
                <BrandName className="truncate text-sm font-semibold" />
                <span className="text-sidebar-foreground/70 truncate text-xs">관리자</span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <nav aria-label="관리자 메뉴" className="contents">
          {/* 대시보드 → «홈페이지»(홈페이지 메뉴와 같은 이름 · 순서) → «관리»(홈페이지에 없는 것) — 2026-12-07 ADR 0034 */}
          {SECTIONS.map(section => {
            const groups = nav.filter(g => navSection(g) === section.key);
            if (groups.length === 0) return null;
            return (
              <SidebarGroup key={section.key}>
                {section.label && <SidebarGroupLabel>{section.label}</SidebarGroupLabel>}
                <SidebarMenu>
                  {groups.map(group => (
                    <NavGroup
                      key={group.key}
                      group={group}
                      activeKey={active?.key}
                      collapsed={collapsed}
                      onNavigate={closeSheet}
                    />
                  ))}
                </SidebarMenu>
              </SidebarGroup>
            );
          })}
        </nav>
      </SidebarContent>

      <SidebarFooter>
        <UserMenu user={user} name={userName} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
};

const SECTIONS: { key: NavSection; label: string }[] = [
  { key: 'top', label: '' },
  { key: 'site', label: '홈페이지' },
  { key: 'manage', label: '관리' },
];

const NavGroup = ({
  group,
  activeKey,
  collapsed,
  onNavigate,
}: {
  group: AdminNavGroup;
  activeKey: string | undefined;
  collapsed: boolean;
  onNavigate: () => void;
}) => {
  // 묶음 밖의 화면(대시보드 · 홈)은 바로 가는 항목
  if (!group.label) {
    return group.items.map(item => (
      <LeafItem
        key={item.key}
        item={item}
        active={item.key === activeKey}
        onNavigate={onNavigate}
      />
    ));
  }
  const Icon = MENU_ICONS[group.key] ?? CircleIcon;
  const hasActive = group.items.some(i => i.key === activeKey);
  const hasBadge = group.items.some(i => (i.badge ?? 0) > 0);
  const rows = navRows(group);
  if (collapsed) {
    return (
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                tooltip={group.label}
                className={hasActive ? 'font-medium' : undefined}
              />
            }
          >
            <Icon aria-hidden />
            <span>{group.label}</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="start" sideOffset={16} className="min-w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuGroup>
              {rows.map(row => {
                const RowIcon = row.link ? null : (MENU_ICONS[row.key] ?? CircleIcon);
                return (
                  <DropdownMenuItem key={row.key} render={<IntentLink href={row.href} />}>
                    {RowIcon && <RowIcon aria-hidden />}
                    {row.label}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    );
  }
  return (
    // 지금 화면이 속한 묶음과 처리할 건수(새가족 접수)가 있는 묶음만 펼친다 — 다른 묶음의 화면으로 가면 새로 그려 다시 정한다
    <Collapsible
      key={`${group.key}-${hasActive || hasBadge}`}
      defaultOpen={hasActive || hasBadge}
      render={<SidebarMenuItem />}
    >
      <CollapsibleTrigger
        render={
          <SidebarMenuButton
            tooltip={group.label}
            className={hasActive ? 'group/collapsible font-medium' : 'group/collapsible'}
          />
        }
      >
        <Icon aria-hidden />
        <span>{group.label}</span>
        <ChevronRightIcon
          aria-hidden
          className="ml-auto transition-transform duration-200 group-data-panel-open/collapsible:rotate-90"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <SidebarMenuSub>
          {rows.some(r => r.link) ? (
            // 링크가 켜졌는지는 주소의 조건(?section=…)까지 봐야 한다 — 그 값을 읽는 동안은 켜짐 없이 그린다
            <Suspense
              fallback={<SubRows rows={rows} activeHref={undefined} onNavigate={onNavigate} />}
            >
              <LinkRows rows={rows} onNavigate={onNavigate} />
            </Suspense>
          ) : (
            <SubRows
              rows={rows}
              activeHref={rows.find(r => r.key === activeKey)?.href}
              onNavigate={onNavigate}
            />
          )}
        </SidebarMenuSub>
      </CollapsibleContent>
    </Collapsible>
  );
};

const LinkRows = ({ rows, onNavigate }: { rows: NavRow[]; onNavigate: () => void }) => {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const hit = activeNavLink(pathname, search ? `?${search}` : '', rows);
  return <SubRows rows={rows} activeHref={hit?.href} onNavigate={onNavigate} />;
};

const SubRows = ({
  rows,
  activeHref,
  onNavigate,
}: {
  rows: NavRow[];
  activeHref: string | undefined;
  onNavigate: () => void;
}) =>
  rows.map(row => {
    const isActive = row.href === activeHref;
    return (
      <SidebarMenuSubItem key={row.key}>
        <SidebarMenuSubButton
          isActive={isActive}
          render={
            <IntentLink
              href={row.href}
              onClick={onNavigate}
              aria-current={isActive ? 'page' : undefined}
            />
          }
        >
          <span>{row.label}</span>
          <CountBadge count={row.badge} />
        </SidebarMenuSubButton>
      </SidebarMenuSubItem>
    );
  });

const LeafItem = ({
  item,
  active,
  onNavigate,
}: {
  item: AdminNavItem;
  active: boolean;
  onNavigate: () => void;
}) => {
  const Icon = MENU_ICONS[item.key] ?? CircleIcon;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={active}
        tooltip={item.label}
        render={
          <IntentLink
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
          />
        }
      >
        <Icon aria-hidden />
        <span>{item.label}</span>
      </SidebarMenuButton>
      {item.badge ? (
        <SidebarMenuBadge>
          <span className="sr-only">처리할 것 </span>
          {item.badge}
          <span className="sr-only">건</span>
        </SidebarMenuBadge>
      ) : null}
    </SidebarMenuItem>
  );
};

/** 처리할 건수(하위 메뉴용 — 원본 SidebarMenuBadge 는 대메뉴 단추 옆 자리라 하위 메뉴에서는 줄 끝 Badge 로). 낭독기는 «처리할 것 3건» */
const CountBadge = ({ count }: { count?: number }) =>
  count ? (
    <Badge className="ml-auto tabular-nums">
      <span className="sr-only">처리할 것 </span>
      {count}
      <span className="sr-only">건</span>
    </Badge>
  ) : null;
