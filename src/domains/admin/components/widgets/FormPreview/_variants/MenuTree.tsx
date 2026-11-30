'use client';

// 시안 — 메뉴 관리(나무 모양). 메뉴 하나 = 코드로 만든 페이지 하나라 이름은 붙박이(고치지 않는다) — 켜기 · 끄기와
// 같은 대메뉴 안의 순서만. 대메뉴 줄 밑에 하위 메뉴를 들여 쓰고, 대메뉴를 끄면 밑의 줄이 함께 흐려진다(따로 떨어진 «대메뉴»
// 상자 · 설명 문구 없음). 바깥 링크 · 글 페이지 메뉴와 [+ 메뉴 더하기] 는 오픈 뒤. 저장하지 않는다(시안 — 실제는 바로 저장).
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent } from '@/shared/components/ui/card';
import { Switch } from '@/shared/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { cn } from '@/shared/lib/utils';
import { HistoryIcon, LockIcon } from 'lucide-react';
import { useState } from 'react';

import { SortableList } from './Sortable';

type Menu = { key: string; label: string; on: boolean; locked?: boolean; children?: Menu[] };

const m = (label: string, locked?: boolean, children?: Menu[]): Menu => ({
  key: label,
  label,
  on: true,
  locked,
  children,
});

/** 지금 운영의 홈페이지 메뉴(잠금 = 홈 화면이 직접 링크하는 페이지) */
const SITE: Menu[] = [
  m('교회소개', false, [m('원로목사'), m('담임목사'), m('섬기는 이들'), m('양육·훈련'), m('연혁')]),
  m('예배', true, [
    m('주일예배', true),
    m('금요 생수의 강·월삭예배'),
    m('특별집회·행사'),
    m('수요·새벽·주일5부'),
  ]),
  m(
    '다음세대',
    true,
    ['영아부', '유치부', '유년부', '초등부', '중등부', '고등부', '청년부', '영어예배부'].map(n =>
      m(n, true)
    )
  ),
  m('교회소식', true, [m('주일광고', true), m('주보'), m('성복의 뜰'), m('교회앨범')]),
  m('자료실', false, [
    m('주일 설교 시트지'),
    m('시리즈 설교 시트지'),
    m('가정·명절·절기 설교 시트지'),
  ]),
  m('찾아오시는 길', true),
];

/** 관리자 메뉴 — 시안에서 정한 정리(분류 관리 없앰 · 코드 관리 숨김 · 예배 시간표 더함) */
const ADMIN: Menu[] = [
  m('첫 화면', true),
  m('콘텐츠', false, [m('주보'), m('주일광고'), m('성복의 뜰'), m('교회앨범'), m('설교 시트지')]),
  m('사이트 화면', false, [m('홈 히어로'), m('다음세대 부서'), m('예배 시간표')]),
  m('접수', false, [m('새가족')]),
  m('시스템', true, [m('사용자', true), m('그룹 · 권한', true), m('메뉴 관리', true)]),
];

const OnOff = ({
  menu,
  parentOff,
  onToggle,
}: {
  menu: Menu;
  parentOff?: boolean;
  onToggle: (on: boolean) => void;
}) =>
  menu.locked ? (
    <Badge variant="secondary" className="shrink-0">
      <LockIcon data-icon="inline-start" />
      항상 켜짐
    </Badge>
  ) : (
    <Switch
      checked={menu.on}
      disabled={parentOff}
      onCheckedChange={onToggle}
      aria-label={`${menu.label} 사용`}
    />
  );

const Tree = ({ initial }: { initial: Menu[] }) => {
  const [menus, setMenus] = useState(initial);
  const setTop = (key: string, patch: Partial<Menu>) =>
    setMenus(prev => prev.map(x => (x.key === key ? { ...x, ...patch } : x)));
  return (
    <Card>
      <CardContent>
        <SortableList
          items={menus}
          idOf={x => x.key}
          nameOf={x => x.label}
          onReorder={setMenus}
          className="flex flex-col"
        >
          {(top, i, handle) => (
            <div className={cn('bg-card flex flex-col', i > 0 && 'border-t')}>
              <div className={cn('flex items-center gap-2 py-2', !top.on && 'opacity-50')}>
                {handle}
                <span className="flex-1 font-semibold">{top.label}</span>
                <OnOff menu={top} onToggle={on => setTop(top.key, { on })} />
              </div>
              {top.children && (
                <div className={cn('mb-2 ml-11 border-l pl-3', !top.on && 'opacity-40')}>
                  <SortableList
                    items={top.children}
                    idOf={x => x.key}
                    nameOf={x => x.label}
                    onReorder={children => setTop(top.key, { children })}
                    className="flex flex-col"
                  >
                    {(child, _j, childHandle) => (
                      <div
                        className={cn(
                          'bg-card flex items-center gap-2 py-1',
                          top.on && !child.on && 'opacity-50'
                        )}
                      >
                        {childHandle}
                        <span className="flex-1">{child.label}</span>
                        <OnOff
                          menu={child}
                          parentOff={!top.on}
                          onToggle={on =>
                            setTop(top.key, {
                              children: top.children?.map(c =>
                                c.key === child.key ? { ...c, on } : c
                              ),
                            })
                          }
                        />
                      </div>
                    )}
                  </SortableList>
                </div>
              )}
            </div>
          )}
        </SortableList>
      </CardContent>
    </Card>
  );
};

export const MenuTree = () => (
  <>
    <PageHeader
      title="메뉴 관리"
      actions={
        <Button variant="outline">
          <HistoryIcon data-icon="inline-start" />
          변경 이력
        </Button>
      }
    />
    <Tabs defaultValue="site">
      <TabsList>
        <TabsTrigger value="site">홈페이지</TabsTrigger>
        <TabsTrigger value="admin">관리자</TabsTrigger>
      </TabsList>
      <TabsContent value="site">
        <Tree initial={SITE} />
      </TabsContent>
      <TabsContent value="admin">
        <Tree initial={ADMIN} />
      </TabsContent>
    </Tabs>
  </>
);
