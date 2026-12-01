// 로고 · 파비콘이 쓰이는 실제 화면 네 개를 같은 크기 틀에 작게(2026-12-01 사용자 — 시안 A) — 홈페이지(브라우저 창: 탭의
// 파비콘 + 머리의 로고), 관리자 화면(왼쪽 위 로고), 관리자 로그인(가운데 로고), 휴대폰 바탕화면(바로가기 아이콘).
// 보기 화면은 저장된 값, 수정 화면은 고치는 값(저장 전)을 넘긴다. 모형이라 낭독기에는 숨긴다(설명은 칸 이름).
import { cn } from '@/shared/lib/utils';
import { ChurchIcon } from 'lucide-react';

/** 축소 모형(aria-hidden)의 작은 글자 — 12px 보다 작은 글자 토큰이 없어 여기서만 쓴다 */
const TEXT_9 = 'text-[9px]'; /* design-lint-ignore: 축소 모형 글자(aria-hidden) */
const TEXT_10 = 'text-[10px]'; /* design-lint-ignore: 축소 모형 글자(aria-hidden) */
const TEXT_11 = 'text-[11px]'; /* design-lint-ignore: 축소 모형 글자(aria-hidden) */

/** 그림 주소 — 없으면 null */
type Img = string | null;

/** 로고 · 파비콘 모두 자르지 않는다(contain) — 실제 아이콘(app/brand)도 정사각형 안에 통째로 줄여 넣는다 */
const Pic = ({ img, className }: { img: Img; className: string }) =>
  img ? (
    // eslint-disable-next-line @next/next/no-img-element -- 올린 원본(Storage)을 작은 모형에 그대로 보인다
    <img src={img} alt="" className={cn(className, 'object-contain')} />
  ) : null;

/** 회색 막대(글자 자리) */
const Bar = ({ className }: { className: string }) => (
  <span className={cn('bg-muted-foreground/15 block rounded-full', className)} />
);

/** 관리자 쪽 표시 — 실제처럼 로고는 높이에 맞추고 가로는 비율대로(logoClass), 없으면 교회 아이콘 타일(size) */
const AdminLogo = ({ logo, size, logoClass }: { logo: Img; size: string; logoClass: string }) =>
  logo ? (
    <Pic img={logo} className={cn('w-auto', logoClass)} />
  ) : (
    <span
      className={cn(
        'bg-sidebar-primary text-sidebar-primary-foreground flex items-center justify-center rounded-md',
        size
      )}
    >
      <ChurchIcon aria-hidden className="size-3/5" />
    </span>
  );

/** 홈페이지 — 브라우저 창: 탭(파비콘 + 성복교회) · 주소 줄 · 머리(로고만, 없으면 파란 점 + 성복교회 · 메뉴) · 첫 화면 */
const BrowserMock = ({ logo, icon }: { logo: Img; icon: Img }) => (
  <div className="bg-background flex h-full flex-col overflow-hidden rounded-lg border shadow-sm">
    <div className="bg-muted flex items-end gap-1 px-2 pt-2">
      <span className="flex gap-1 pr-2 pb-2">
        {[0, 1, 2].map(i => (
          <span key={i} className="bg-muted-foreground/25 size-2 rounded-full" />
        ))}
      </span>
      <span className="bg-background flex w-36 items-center gap-1.5 rounded-t-md px-2.5 py-1.5">
        <Pic img={icon} className="size-3.5 rounded-sm" />
        <span className={cn('truncate', TEXT_11)}>성복교회</span>
      </span>
    </div>
    <div className="flex items-center gap-2 border-b px-3 py-1.5">
      <span
        className={cn('bg-muted text-muted-foreground flex-1 rounded-full px-3 py-0.5', TEXT_10)}
      >
        sungbok.or.kr
      </span>
    </div>
    <div className="flex items-center gap-2 px-4 py-2.5">
      {logo ? (
        <Pic img={logo} className="h-5 w-auto max-w-20" />
      ) : (
        <span aria-hidden className="bg-b1-accent size-1.5 rounded-full" />
      )}
      {!logo && <span className="text-xs font-extrabold">성복교회</span>}
      <span className="ml-auto flex gap-2">
        {[0, 1, 2, 3].map(i => (
          <Bar key={i} className="h-1.5 w-6" />
        ))}
      </span>
    </div>
    <div className="bg-muted/60 flex flex-1 flex-col justify-center gap-1.5 px-4">
      <Bar className="h-2.5 w-28" />
      <Bar className="h-2.5 w-20" />
    </div>
  </div>
);

/** 관리자 화면 — 왼쪽 메뉴 위 로고 + 관리자(로고가 없으면 교회 아이콘 + 성복교회 / 관리자) */
const AdminMock = ({ logo }: { logo: Img }) => (
  <div className="bg-background flex h-full overflow-hidden rounded-lg border shadow-sm">
    <div className="bg-sidebar flex w-2/5 flex-col gap-3 border-r p-3">
      <span className="flex items-center gap-1.5">
        <AdminLogo logo={logo} size="size-6" logoClass="h-6 max-w-16" />
        <span className="grid leading-tight">
          {!logo && <span className={cn('font-semibold', TEXT_11)}>성복교회</span>}
          <span className={cn('text-muted-foreground', TEXT_9)}>관리자</span>
        </span>
      </span>
      {[0, 1, 2, 3, 4].map(i => (
        <Bar key={i} className="h-1.5 w-4/5" />
      ))}
    </div>
    <div className="flex flex-1 flex-col gap-2 p-3">
      <Bar className="h-2.5 w-1/2" />
      <span className="bg-muted/60 flex-1 rounded-md" />
    </div>
  </div>
);

/** 관리자 로그인 — 가운데 로고(없으면 교회 아이콘 + 성복교회) + 로그인 상자 */
const LoginMock = ({ logo }: { logo: Img }) => (
  <div className="bg-muted/60 flex h-full flex-col items-center justify-center gap-2 rounded-lg border shadow-sm">
    <AdminLogo logo={logo} size="size-8" logoClass="h-8 max-w-24" />
    {!logo && <span className="text-xs font-semibold">성복교회</span>}
    <span className="bg-background flex w-3/5 flex-col gap-1.5 rounded-md border p-2.5">
      <Bar className="h-1.5 w-1/3" />
      <span className="h-3 rounded border" />
      <span className="h-3 rounded border" />
      <span className="bg-primary h-3 rounded" />
    </span>
  </div>
);

/** 휴대폰 바탕화면 — 앱들 사이의 «성복교회» 바로가기 */
const PhoneMock = ({ icon }: { icon: Img }) => (
  <div className="flex h-full items-center justify-center">
    <div className="bg-muted/60 border-foreground/70 grid h-full grid-cols-3 content-center gap-x-3 gap-y-2.5 rounded-3xl border-[5px] px-4">
      {['카메라', '사진', '메시지', '지도', '날씨'].map(app => (
        <span key={app} className="flex flex-col items-center gap-1">
          <span className="bg-background size-8 rounded-lg border" />
          <span className={cn('text-muted-foreground', TEXT_9)}>{app}</span>
        </span>
      ))}
      <span className="flex flex-col items-center gap-1">
        {icon ? (
          <Pic img={icon} className="ring-b1-accent size-8 rounded-lg ring-2" />
        ) : (
          <span className="bg-background size-8 rounded-lg border border-dashed" />
        )}
        <span className={cn('font-semibold', TEXT_9)}>성복교회</span>
      </span>
    </div>
  </div>
);

/** 파비콘을 올리지 않았을 때의 레포 기본(자주색 «성복교회») */
export const DEFAULT_FAVICON = '/default-favicon.png';

/** 네 칸(2×2) — 칸 아래에 그 화면 이름과 무엇이 쓰이는지 */
export const BrandPreview = ({
  logo,
  icon,
}: {
  logo: Img;
  /** 파비콘 — 없으면 레포 기본 */
  icon: Img;
}) => {
  const favicon = icon ?? DEFAULT_FAVICON;
  const spots = [
    {
      key: 'site',
      title: '홈페이지',
      uses: '브라우저 탭에 파비콘, 머리에 로고',
      mock: <BrowserMock logo={logo} icon={favicon} />,
    },
    { key: 'admin', title: '관리자 화면', uses: '왼쪽 위에 로고', mock: <AdminMock logo={logo} /> },
    {
      key: 'login',
      title: '관리자 로그인',
      uses: '가운데에 로고',
      mock: <LoginMock logo={logo} />,
    },
    {
      key: 'phone',
      title: '휴대폰 바탕화면',
      uses: '«홈 화면에 추가» 하면 생기는 아이콘 — 파비콘',
      mock: <PhoneMock icon={favicon} />,
    },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {spots.map(spot => (
        <figure key={spot.key} className="m-0 flex flex-col gap-2">
          <div aria-hidden className="h-52">
            {spot.mock}
          </div>
          <figcaption className="flex flex-col">
            <span className="text-sm font-medium">{spot.title}</span>
            <span className="text-muted-foreground text-xs">{spot.uses}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
};
