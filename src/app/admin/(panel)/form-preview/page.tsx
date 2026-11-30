'use client';

// 시안 프리뷰(임시 — 커밋하지 않는다) — 관리자 상세 · 수정 화면 가독성. ?v=0|a|b|c · ?s=dept|hero|resource|detail
import {
  FORM_VARIANTS,
  SCREENS,
  type Screen,
} from '@/domains/admin/components/widgets/FormPreview/_variants';
import { VariantC } from '@/domains/admin/components/widgets/FormPreview/_variants/VariantC';
import { MenuTree } from '@/domains/admin/components/widgets/FormPreview/_variants/MenuTree';
import { ButtonGuide } from '@/domains/admin/components/widgets/FormPreview/_variants/ButtonGuide';
import {
  type ListScreen,
  ListScreens,
} from '@/domains/admin/components/widgets/FormPreview/_variants/ListScreens';
import { WorshipSchedule } from '@/domains/admin/components/widgets/FormPreview/_variants/WorshipSchedule';
import { Badge } from '@/shared/components/ui/badge';
import { ToggleGroup, ToggleGroupItem } from '@/shared/components/ui/toggle-group';
import { useSyncExternalStore } from 'react';

const EVENT = 'form-preview-query';
const subscribe = (cb: () => void) => {
  window.addEventListener('popstate', cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener('popstate', cb);
    window.removeEventListener(EVENT, cb);
  };
};
const read = () => window.location.search;

const setQuery = (key: 'v' | 's', value: string) => {
  const u = new URL(window.location.href);
  u.searchParams.set(key, value);
  // 스크롤은 그대로 — 쿼리만 바꾼다
  history.replaceState(history.state, '', u);
  window.dispatchEvent(new Event(EVENT));
};

export default function FormPreviewPage() {
  const search = useSyncExternalStore(subscribe, read, () => '');
  const q = new URLSearchParams(search);
  const variant = FORM_VARIANTS.find(v => v.id === q.get('v')) ?? FORM_VARIANTS[0];
  const screen: Screen = SCREENS.find(s => s.id === q.get('s'))?.id ?? 'dept';
  const Active = variant.C;

  return (
    <div className="flex flex-col gap-6 pb-28">
      <div className="flex items-center gap-2">
        <Badge>{variant.label}</Badge>
        <span className="text-muted-foreground text-sm">{variant.title}</span>
      </div>
      <div id="sp-slot" key={`${variant.id}-${screen}`} className="flex flex-col gap-6">
        {/* 예배 시간표 · 주보는 안이 하나 — 어느 안을 골라도 같다 */}
        {screen === 'menus' ? (
          <MenuTree />
        ) : screen === 'buttons' ? (
          <ButtonGuide />
        ) : screen.startsWith('list-') ? (
          // 목록은 C안을 정한 뒤에 더한 화면 — 어느 안을 골라도 같다
          <ListScreens screen={screen as ListScreen} />
        ) : screen === 'worship' ? (
          <WorshipSchedule />
        ) : screen === 'bulletin' || screen === 'album' ? (
          // 주보 · 앨범은 C안으로 정한 뒤에 더한 화면 — 어느 안을 골라도 C
          <VariantC screen={screen} />
        ) : (
          <Active screen={screen} />
        )}
      </div>
      <nav
        aria-label="시안 고르기"
        className="bg-background/95 fixed inset-x-0 bottom-0 z-40 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t px-4 py-3 backdrop-blur"
      >
        <ToggleGroup
          size="sm"
          variant="outline"
          aria-label="시안"
          value={[variant.id]}
          onValueChange={next => next[0] && setQuery('v', String(next[0]))}
        >
          {FORM_VARIANTS.map(v => (
            <ToggleGroupItem key={v.id} value={v.id} aria-label={`${v.label} ${v.title}`}>
              {v.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ToggleGroup
          size="sm"
          variant="outline"
          aria-label="화면"
          className="flex-wrap justify-center"
          value={[screen]}
          onValueChange={next => next[0] && setQuery('s', String(next[0]))}
        >
          {SCREENS.map(s => (
            <ToggleGroupItem key={s.id} value={s.id}>
              {s.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </nav>
    </div>
  );
}
