# 홈 (`/`)

성복교회 웹사이트의 진입 페이지. 1순위 사용자는 **첫 방문 예정자(비신자/탐색자)**, 궁극 전환 목표는 **주일예배 오프라인 방문**. 이 페이지의 모든 의사결정은 첫 방문자의 "이 교회 정상인가, 분위기는 어떤가 → 언제·어디로 가면 되나"의 흐름에 최적화된다.

> 결정 배경·대안 비교는 [ADR 0002](../decisions/0002-home-ia-and-tone.md) 참조.

## 첫 화면과 영상 준비 (2026-11-13)

- 사진 원본은 WebP, 폰트는 같은 출처의 정적 파일(Vercel CDN) 방식을 유지한다.
- 레포 사진은 화면 폭별 크기 파일까지 미리 만들어 둔다(`pnpm images:variants` → `src/assets/sized/` + `src/assets/photoVariants.generated.ts`). 화면에서는 `next/image` 대신 `<Photo>`(`src/shared/components/features/Photo`)를 쓰며, 접속 시점의 크기 변환(`/_next/image`)을 거치지 않는다 — 방문이 뜸해 변환 캐시가 식었을 때 사진이 늦게 뜨던 원인. 사진을 넣거나 바꾸면 `pnpm images:variants` 를 다시 실행한다 — 빠뜨리면 `pnpm build` 가 실패한다(`--check`). 배경은 [ADR 0013](../decisions/0013-photo-size-variants-prebuilt.md). 유튜브 썸네일은 `<YoutubeThumb>` 로 유튜브의 크기별 WebP 주소를 바로 받는다(변환 없음, 실패 시 JPG).
- 붓글씨체(`.b1-brush`)는 쓰는 글자만 담은 파일 하나(`src/assets/fonts/sungbok-brush.woff2`, ~3KB)로 받는다(`pnpm fonts:brush`). 글자를 바꾸고 다시 만들지 않아도 빠진 글자는 기존 조각 폰트에서 받으므로 화면은 깨지지 않는다.
- 히어로 문구·버튼에는 시작 지연이나 숨김 상태를 두지 않는다. 사진은 브라우저가 준비하는 대로 표시하고, 기존 스크롤 변형·사진 띠·배경 모션은 유지한다.
- `HomeLead` 사진 띠의 `sizes`는 행 높이(svh)와 종횡비로 계산한다. 히어로·변형 레이어·착지 사진은 같은 `HERO_IMAGE_SIZES`·화질을 써서 같은 응답을 재사용한다.
- 홈 영상 피드 조회는 요청 시작과 함께 진행한다. 홈 전체가 조회를 기다리는 대신 영상 두 섹션만 `Suspense`로 나눠 완료되는 대로 표시한다. 조회 실패는 그 영역의 기존 클라이언트 조회로 이어가며 첫 화면을 오류로 바꾸지 않는다.
- 유튜브 IFrame API는 첫 문서 로드 후 여유 시간에 준비한다(`HomeVideoWarmup`). 그 전에는 썸네일·포스터가 보인다. (구글 지도는 홈에 없다 — 로딩 규칙은 [location.md](location.md).)
- 유튜브 플레이어(라이브·광고 릴·턴테이블)는 **두 단계**다 (2026-11-14): 피드 데이터 자체는 3KB 로 홈 HTML 에 미리 실려 있어 느린 원인이 아니었고, 기다림은 플레이어 코드(약 1.1MB)와 영상 스트림(재생 8초에 약 2MB)이었다.
  - 미리 만들기 — 자리 한 화면 앞(`'100% 0px'`)에서 플레이어를 만든다. 단 페이지 첫 로딩(window load, `usePageLoaded`)이 끝난 뒤에만 — 새로고침이 스크롤을 되돌려 근처에서 열려도 첫 화면과 회선을 다투지 않게. 자리가 이미 화면 안이면 바로 만든다.
  - 재생 — 라이브·광고 릴은 멈춘 채(`autoplay: false`) 만들어 두고, 자리가 실제로 화면에 들어오면 `playVideo()` 한다 — 화면 밖에서 영상 스트림은 받지 않는다. 광고 릴 포스터는 재생을 건 뒤에만 걷는다(멈춘 플레이어의 재생 버튼 화면이 드러나지 않게). 턴테이블 임베드도 멈춘 채(`autoplay=0`) 붙이고 화면에 들어오면 `playVideo` 명령을 보낸다(준비 신호가 8초 넘게 없으면 화면 안에서 자동재생 주소로 다시 붙인다). 회전·파동 루프는 화면에 들어왔을 때 돈다. 소리를 켠 상태면 무음으로 재생을 건 뒤 소리를 켠다(제스처 없는 소리 재생은 막힐 수 있음).
  - 광고 릴의 다음 영상 큰 포스터는 지금 영상이 움직이기 시작한 뒤에 받는다(~170KB, 첫 재생과 회선 경쟁 제거).
  - 결과(폰 390px, 빠른 망, 릴로 스크롤): 화면 진입 → 영상 움직임 1.6~2.0s → 0.9~1.3s(대부분). 느린 망에서는 플레이어 코드 1.1MB 를 도착 전에 받아 두므로 차이가 더 크다.
- 광고 썸네일·배경은 첫 화면 아래라 기본 지연 로딩(`loading="lazy"`)으로 둔다 — 브라우저가 화면 가까이 왔을 때 받는다.
- 유튜브 썸네일 크기 (2026-11-14): 폰은 기기 배율(3배) 때문에 늘 1280px 판(장당 약 170KB)을 골랐다. 광고 릴 액자 포스터·라이브(최신 설교) 띠는 폰에서 640px 판(sd, 약 50KB — 약 340px 폭에 2배 가까운 밀도), 광고 릴의 크게 흐린 배경은 가장 작은 320px 판(약 15KB)을 받게 `sizes` 를 실제 폭보다 작게 적는다(next/image 후보 폭이 유튜브 크기 사이에 걸려 큰 판으로 올라가지 않게). 폰 실측 썸네일 733KB → 376KB(남은 것 중 181KB 는 유튜브 플레이어가 iframe 안에서 스스로 받는 그림이라 우리가 줄일 수 없다).
- 첫 방문 다운로드 순서 (2026-11-14): 첫 화면과 관계없는 그림이 페이지를 열자마자 받히지 않게 한다.
  - 공지 릴 썸네일의 `loading="eager"` 제거(~230KB) — 이전에는 우선순위만 낮춰 첫 로딩에 함께 받았다.
  - «처음 오신 분께» CSS 배경 사진은 섹션이 두 화면 거리 안에 들어왔을 때 붙인다(`useNearViewport`, ~116KB). CSS 배경은 화면 밖이어도 즉시 받기 때문.
  - 히어로 전경은 `fetchPriority="high"`, 히어로에 가려진 사진 띠 타일은 `fetchPriority="low"` — 폰트·JS·띠와 회선을 다툴 때 히어로가 먼저 오게.
  - 결과(느린 4G·CPU 4배 에뮬레이션, 중앙값): 첫 로딩 1.55MB → 1.20MB, 첫 그림 1.81s → 1.56s. 단, DevTools 망 에뮬레이션은 HTTP/2 우선순위를 반영하지 못해 실기기 효과는 더 작을 수 있다.
  - 검토 후 보류: `experimental.inlineCss` — 에뮬레이션상 첫 그림이 크게 당겨졌지만 실제 빌드에선 CSS 가 `<style>` + RSC 페이로드에 중복돼 HTML 원본이 0.42MB → 1.1MB 로 커지고, 로컬 빌드 비교에서 차이가 없었다. 실사용 FCP 데이터를 본 뒤 다시 판단한다.

## 앱·탭 복귀

- 홈 영상 피드는 서버 캐시(`homeVideoCache.server`, 60초마다 확인 · 만료 없음, [ADR 0024](../decisions/0024-cache-components.md))에서 받아 미리 그린 홈 HTML 에 들어 있다. 브라우저에 붙은 뒤에는 `useHomeVideoFeed` 가 60초마다 `/api/home-video` 를 다시 확인한다. 홈 영상 피드는 다른 페이지로 이동한 뒤에도 30분 보관한다. 짧은 앱 전환에서는 재조회하지 않고, 마지막 성공·실패 확인으로부터 1분 이상 지났으면 기존 화면을 유지한 채 확인한다. 숨겨진 동안에는 폴링하지 않는다.
- 라이브를 내리는 때 (2026-11-29 사용자 지적으로 바꿈): 새 정보(10분 안)면 유튜브가 «라이브 아님» 이라 할 때 바로 내린다. 유튜브 오류 · 쿼터로 새 정보를 받지 못하면 라이브가 시작된 지 **8시간**까지는 그대로 둔다(`LIVE_MAX_LENGTH` · `isLiveStale`) — 주일예배 라이브는 4~5시간씩 가는데, 전에는 정보가 10분만 묵어도 내려 방송 중에 라이브가 홈에서 사라졌다(2026-11-29 주일, 유튜브 키 403 으로 정보가 묵음). 대가는 유튜브가 막힌 동안 끝난 라이브가 시작 뒤 8시간까지 «ON AIR» 로 남는 것(누르면 다시보기). 시작 시각을 모르면 전처럼 10분. 알고 둔 한계: 미리 그린 홈은 시작 시각을 싣지 않아(ISR 쓰기를 막으려고), 첫 확인이 실패하면(서버의 마지막 성공분 10분 · Data Cache 둘 다 없을 때) 그 화면에서는 라이브가 곧바로 내려간다(원래 동작) — Data Cache 가 옛 응답을 주는 보통의 유튜브 장애에서는 생기지 않는다.
- 탭을 OS가 폐기한 경우는 메모리 캐시를 보장할 수 없으므로 정적 파일·CDN 캐시와 첫 화면 독립 렌더링으로 재진입 비용을 줄인다.

## 흐름

> **건물 → 사람의 얼굴 → 사람의 인사 → 시간 → 영상 → 부서 → 방문 정보 → 위치**

## 섹션 IA

| #   | 섹션             | 컴포넌트                                                                                 | 상태                                   |
| --- | ---------------- | ---------------------------------------------------------------------------------------- | -------------------------------------- |
| 1   | HomeHero v2      | [HomeHero](../../src/domains/home/components/widgets/HomeHero/index.tsx)                 | v2 적용 (Bleed + 4단 Blur + Ken Burns) |
| 2   | PastorWelcome    | (신설 예정) `src/domains/home/components/widgets/PastorWelcome/`                         | 미구현                                 |
| 3   | WorshipTimes     | [WorshipTimes](../../src/domains/home/components/widgets/WorshipTimes/index.tsx)         | 유지                                   |
| 4   | RecentSermons    | [RecentSermons](../../src/domains/home/components/widgets/RecentSermons/index.tsx)       | 유지 + placeholder 카드 교체           |
| 5   | NextGeneration   | [NextGeneration](../../src/domains/home/components/widgets/NextGeneration/index.tsx)     | 별자리 8부서, 폰에서는 숨김            |
| 6   | VisitorAndNews   | [VisitorAndNews](../../src/domains/home/components/widgets/VisitorAndNews/index.tsx)     | 유지 + 좌:우 60:40                     |
| 7   | (지도 없음)      | —                                                                                        | `/location` 에만 둔다 — [location.md](location.md), [ADR 0015](../decisions/0015-location-map-to-location-page.md) |

조립 위치: [src/app/(site)/page.tsx](../../src/app/(site)/page.tsx)

## 섹션 사양

### 1. HomeHero — 메시+키네틱 DockSlide (시안 B 적용, 잠정)

| 항목              | 내용                                                                                                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **목적**          | "이 교회는 누가, 어떤 분위기인가"에 첫 5초 안에 답한다.                                                                                                                                                |
| **구조**          | sticky 200vh 트랙(핀 ~85vh). 파스텔 메시(웜화이트 `#f7f4ee`) 배경 + 우측 전경(`main01`) 블리드, 좌측 경계가 메시로 자연 페이드(`mask-image`).                                                           |
| **인터랙션**      | 최상단: 문구 화면 중앙·전경 숨김. 스크롤 시 문구가 좌측 도킹 + 전경이 우측에서 등장(opacity 0→1)·선명(scale 1.08→1). transform/opacity 만. `prefers-reduced-motion` 이면 트랙 없이 정적 최종상태(100vh). |
| **카피**          | eyebrow "대한예수교장로회 성복교회" + 키네틱 그라데 타이틀 "삶에 기쁨과 소망을 주는 교회"(기쁨·소망 흐르는 그라데, 본문 딥인디고 `#2a3556`) + 글래스 칩 "주일예배 오전 11:30 · 1~5부".                   |
| **Primary CTA**   | "이번 주 예배 시간" (`#worship` 앵커)                                                                                                                                                                  |
| **Secondary CTA** | "오시는 길" (`/location` — 찾아오시는 길 페이지, ADR 0015) |
| **상태**          | 잠정 적용 — 추가 시안 비교 예정(프리뷰 `src/app/hero-preview/`, `HomeHero/_variants/` 유지). 확정 시 색 토큰화(`globals.css` + `color-palette.md`) + ADR 0004 기록.                                     |

> 시안 비교 경위: 메시 배경+키네틱 카피(A) + 우측 전경 블리드(C)를 결합한 DockSlide(B). 구 v2(Bleed+Blur+KenBurns)는 [ADR 0003](../decisions/0003-hero-v2-bleed-blur-kenburns.md), 구 v8(문열림)은 폐기.

#### HomeHero — 불변식 (수정 시 유지)

> 현재 구현은 시안 B(메시+키네틱 DockSlide)다. 구 v8(고정 전경 문열림 + `introOverride` 자동재생 + Lenis `stop/start` + glow/edge/cue/240vh spacer)는 **폐기** — 다시 도입하지 말 것. 자기완결 구현으로 임시 프리뷰(`HomeHero/_variants/`)에 의존하지 않는다(프리뷰 삭제해도 프로덕션 무관).

1. **카피 SSR 중앙** — 카피 블록은 첫 페인트부터 `left-1/2 top-1/2` + 인라인 `translate(-50%,-50%)` 로 **중앙**, JS(rAF)가 스크롤 진행 `e` 로 좌측 도킹: `dock = blockW/2 - innerWidth*0.42`, `translateX(dock*e)`. 좌측 도크를 기본 CSS로 두지 말 것(최상단 새로고침 시 튐). `blockW` 는 마운트/리사이즈 시 `offsetWidth` 캐시(rAF 내 레이아웃 읽기 금지).
2. **전경은 첫 프레임 숨김 → 스크롤 등장** — 애니 분기에서 전경 초기 `opacity:0`, rAF 가 `e` 로 `opacity 0→1` · `translateX 44%→0` · `scale 1.08→1`. 좌측 경계는 `mask-image`(linear, 좌측 transparent)로 메시에 자연 페이드(하드 경계·문열림 금지).
3. **transform/opacity·mask 만 애니메이트** — `filter:blur()` 애니·clip-path 스크럽 금지(잔카). 메시 블롭은 `transform`만(블러는 정적).
4. **reduced-motion = 정적 최종상태** — `prefers-reduced-motion` 이면 200vh 트랙·rAF 없이 **100vh 정적**(카피 좌측 + 전경 노출)으로 렌더. 스크롤 연동을 끄되 빈 화면/데드 스크롤이 안 생기게 최종상태를 보일 것.
5. **CTA 연결 유지** — `이번 주 예배 시간`=`#worship`(WorshipTimes `id`, 헤더 보정은 전역 `scroll-padding-top`), `오시는 길`=`/location`(지도는 그 페이지에만 있다 — ADR 0015).
6. **이미지 `sizes` 반응형** — `<Photo sizes="(max-width:768px) 96vw, 74vw" preload />`. 화질은 크기 파일을 만들 때 정한다(`scripts/photo-variants.mjs`, ADR 0013)(좁은 뷰포트 업스케일 흐림 방지).

> 전역 스무딩은 Lenis(`_provider.tsx` `ReactLenis root`)가 관리하며 B는 Lenis 를 stop/start 하지 않는다(인트로 하이재킹 없음).

### 2. PastorWelcome (신설)

| 항목              | 내용                                                                                                                                                                                                                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **목적**          | "이 교회는 누가 인도하나?" — 사람의 얼굴 다음에 사람의 1인칭 메시지로 자연스럽게 이어간다.                                                                                                                                                                                                                             |
| **콘텐츠**        | • 담임목사 정면 인물 사진 (자연광)<br>• 인사말 2~3문장. 신학 용어·약속·환대형 멘트 배제, 단정한 환영의 진술. 안: 「성복교회에 오신 것을 환영합니다. 이 자리는 신앙의 유무와 상관없이 누구에게나 열려 있습니다.」<br>• 직함·이름·서명체 1줄 (예: 「담임목사 ○○○」)<br>• 보조 CTA: "담임목사 소개" 또는 "설교 영상 보기" |
| **타이포·톤**     | 카드형 b1-surface, 라운드 16px. 인사말 18px medium, 줄간 1.7. 사진 좌측 1/3, 텍스트 2/3 (모바일은 위/아래).                                                                                                                                                                                                            |
| **Primary CTA**   | "설교 영상 보기" (`#sermons` 앵커)                                                                                                                                                                                                                                                                                     |
| **Secondary CTA** | 없음                                                                                                                                                                                                                                                                                                                   |
| **성공 지표**     | 다음 섹션 도달률, 페이지 깊이 50% 도달률                                                                                                                                                                                                                                                                               |

### 3. WorshipTimes

| 항목              | 내용                                                                                                                                                                                                                                |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **목적**          | "그래서 몇 시에 가면 되나?"의 즉답.                                                                                                                                                                                                 |
| **콘텐츠**        | • 1~4부 카드 4개 (현재 데이터 유지)<br>• 4개 시간을 동등하게 보여주고 사용자가 스스로 선택. 추천 뱃지·"부담 없이" 류 멘트 배제.<br>• "예배 약 70분" 정도는 단정한 사실 라벨로 카드에 삽입 가능 (4개 부수 시간 동일 여부 확인 필요). |
| **타이포·톤**     | 시간은 b1-mono. 카드 4개 동등 비중.                                                                                                                                                                                                 |
| **Primary CTA**   | "전체 예배 안내" (`/worship-video`)                                                                                                                                                                                                 |
| **Secondary CTA** | "오시는 길" (`/location`) |
| **성공 지표**     | 4개 카드 클릭/포커스 분포, Primary CTA 클릭률                                                                                                                                                                                       |

### 4. RecentSermons

| 항목              | 내용                                                                                                                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **목적**          | "예배 분위기는 실제로 어떤가?" — 멘트로 설명하지 않고 보여준다.                                                                                                                                                                                              |
| **콘텐츠**        | • 담임 설교 1개 (메인, YouTube 임베드)<br>• 청년부 영상 1개 (서브) — 현재 placeholder 그라디언트 카드는 "준비 안 된 사이트" 신호이므로 정적 사진(청년부 활동컷) 또는 실제 영상으로 교체.<br>• 카드 메타: 설교 제목·날짜·본문절. 시청 부담 해소 류 멘트 배제. |
| **타이포·톤**     | 메인 영상 자동재생·음소거·루프 (현재 유지).                                                                                                                                                                                                                  |
| **Primary CTA**   | "설교 모아보기" (`/worship-video`)                                                                                                                                                                                                                           |
| **Secondary CTA** | "청년부 영상"                                                                                                                                                                                                                                                |
| **성공 지표**     | unmute 클릭률, 30초+ 시청률, `/worship-video` 이동률                                                                                                                                                                                                         |

### 5. NextGeneration (구 CommunityGallery)

> 2026-11-10: 부서 카드 갤러리(CommunityGallery)는 다음세대 별자리(NextGeneration, 시안 "Z 커서 카드" 채택)로 바뀌어 삭제했다.
> 8부서(엘림가족부 제외, 기획 D4)·별마다 부서 페이지 링크·폰(768px 미만)에서는 숨김. 아래 표는 옛 갤러리 기준 기록.

| 항목              | 내용                                                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **목적**          | "내 또래/가족이 갈 자리가 있는가?" — 사진의 진정성으로 답한다.                                                                            |
| **콘텐츠**        | 9개 부서 카드 유지. 모바일 6개까지 노출 + "전 부서 보기 ▼". 카드는 모델컷·연출컷이 아닌 실제 활동컷. 카피는 부서명·연령대 같은 사실 라벨. |
| **타이포·톤**     | 섹션 헤더 "한 사람을 환대하는 공동체" 유지.                                                                                               |
| **Primary CTA**   | 각 카드 → `/next-generation`                                                                                                              |
| **Secondary CTA** | 없음                                                                                                                                      |
| **성공 지표**     | 카드 클릭률 (특히 청년부·엘림가족부 — 첫 방문자 페르소나 두 축)                                                                           |

### 6. VisitorAndNews

| 항목              | 내용                                                                                                                                                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **목적**          | 방문 안내(좌, 60%): 결정한 사람의 마지막 실용 정보 / 소식(우, 40%): 살아있는 교회 신호.                                                                                                                                 |
| **콘텐츠**        | • 좌측: 방문 안내 카드(주소·주차·문의·메일). 환대 약속 멘트 배제, 정보만 단정하게.<br>• `mailto:`/`tel:` 진짜 클릭 가능 링크로 (현재 `div`로만 표시되어 동작 X).<br>• 우측: 소식 4개. 날짜 절대 표기(예: "2026.04.28"). |
| **타이포·톤**     | 좌측 카드 b1-accent 배경(현재 유지). 우측 태그 컬러는 1가지로 통일.                                                                                                                                                     |
| **Primary CTA**   | "전화 문의" (`tel:`)                                                                                                                                                                                                    |
| **Secondary CTA** | "소식 더 보기" (`/news`)                                                                                                                                                                                                |
| **성공 지표**     | `tel:`/`mailto:` 클릭률                                                                                                                                                                                                 |

### 7. 지도 — 홈에 두지 않는다

지도·주소 복사·주차·대중교통은 `/location` 에만 있다([location.md](location.md), [ADR 0015](../decisions/0015-location-map-to-location-page.md)). 홈에는 «처음 오신 분께»(FirstVisit) 카드의 주소 한 줄과 «오시는 길» 링크, 히어로·«이번 주 예배» 의 링크가 있고 모두 `/location` 으로 간다. 주소 값은 `src/shared/config/church.ts`.

## 히어로 인터랙티브 — 종결

`__sketches/home-hero/`(9개) + `__sketches/home-hero-v2/`(14개) 시안을 거쳐, **사진 4단 Bleed + Blur 페이드 + Ken Burns**(sketch 12) 구성으로 결정. ADR 0002 미결 "Option 1 vs Option 3"을 종결. 배경·대안 비교는 [ADR 0003](../decisions/0003-hero-v2-bleed-blur-kenburns.md) 참조.

## 모바일 우선 고려사항

한국 교회 사이트 모바일 비중 75~90%. 모든 결정은 모바일 기준.

| 섹션             | 모바일 처리                                                                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| HomeHero         | sticky 4단 스크롤 유지. 사진은 더 넓게(130%) 깔되 불투명도 0.35~0.5로 낮춰 배경처럼, 텍스트는 그 위에 풀폭으로. 도트 진행 바로 4단 위치 안내. |
| PastorWelcome    | 사진 위 → 텍스트 아래. 사진 4:5 인물 비율. 인사말 17px medium.                                                                                |
| WorshipTimes     | 4개 카드 2×2 그리드. 4개 모두 동등 비중.                                                                                                      |
| RecentSermons    | 메인 영상 위, 서브 카드 아래. 첫 프레임 썸네일 품질 중요(자동재생 제한 대비).                                                                 |
| NextGeneration   | 숨김(별자리는 넓은 화면 전용, 기획 요구 8). 폰 대체 화면은 미착수.                                                                            |
| VisitorAndNews   | 1열 스택 (방문 안내 위 / 소식 아래).                                                                                                          |
| (지도)           | 홈에 없음 — [location.md](location.md) 참조. |

**글로벌 모바일 룰**:

- CTA는 화면 폭 가득 또는 그에 가깝게.
- 섹션 패딩 데스크톱 96px → 모바일 56~64px (현재 `py-14` 적정).
- 본문 16px 하한, 보조 텍스트도 14px 미만 금지 (시니어 비중).
- Reveal 애니메이션 delay 모바일에서 절반, 첫 뷰포트는 즉시 표시.

## 카피 톤 원칙

홈의 모든 카피는 **사실의 정중한 진술** 톤으로 작성한다. 영업·약속·환대 멘트는 일괄 배제. 상세 가이드와 배제/사용 예시는 [ADR 0002](../decisions/0002-home-ia-and-tone.md) 의 "결정 2" 참조.

## 데이터 소스

현재 모든 데이터는 정적 상수. CMS/DB 미사용.

| 데이터       | 위치                                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------------------- |
| 히어로 4단계 | [src/domains/home/data/heroStages.ts](../../src/domains/home/data/heroStages.ts) (`HERO_STAGES`)            |
| 예배 시간    | [src/domains/home/data/worshipTimes.ts](../../src/domains/home/data/worshipTimes.ts) (`HERO_WORSHIP_TIMES`) |
| 부서 정보    | [src/domains/home/data/ministries.ts](../../src/domains/home/data/ministries.ts) (`MINISTRIES`)             |
| 설교/뉴스    | 각 위젯 컴포넌트 내 상수 (`SERMON_FEATURED`, `NEWS_ITEMS`)                                                  |
| 이미지       | `src/assets/images/main/` (정적 임포트)                                                                     |

신설 시 권장 위치: `src/domains/home/data/pastorWelcome.ts` 등 도메인 `data/` 디렉터리에 일관 배치.

## 미결 사항 (Open Questions)

다음 사항은 시안·구현 단계에서 결정한다. 결정될 때마다 본 섹션에서 제거하고 본문에 반영한다.

- [ ] **메인 카피 최종 문구** — 히어로 4단 카피(`heroStages.ts`)는 모두 placeholder. 담임목사·교회 사무국 검수 필요. 특히 0번 교단 정식 명칭·창립 연도, 3번 담임목사 이름·부임 연도, 2번 매주 본문 갱신 정책
- [ ] **PastorWelcome 인사말 문구** — 담임목사 본인 검수 필수
- [ ] **객관 정보 정확값** — 교단(예장 합동/통합), 창립 연도, 출석 인원, 법인 정보. 카피 반영 전 실값 확인
- [ ] **히어로 사진 3장 촬영** — 본당 내부(`main02.jpg`)·예배 풍경(`main03.jpg`)·담임목사 정면(`pastor.webp`). 미확보 시 그라디언트 자리표시자로 동작. 담임목사 정면 컷은 PastorWelcome에서도 사용
- [ ] **WorshipTimes "예배 약 70분" 객관 표기** — 4개 부수 모두 동일한 시간인지 확인. 다르면 카드별 명시

## 관련 코드

조립:

- [src/app/(site)/page.tsx](../../src/app/(site)/page.tsx) — 섹션 순서 재배열, PastorWelcome 추가

수정 대상:

- [src/domains/home/components/widgets/HomeHero/index.tsx](../../src/domains/home/components/widgets/HomeHero/index.tsx)
- [src/domains/home/components/widgets/WorshipTimes/index.tsx](../../src/domains/home/components/widgets/WorshipTimes/index.tsx)
- [src/domains/home/components/widgets/RecentSermons/index.tsx](../../src/domains/home/components/widgets/RecentSermons/index.tsx)
- [src/domains/home/components/widgets/VisitorAndNews/index.tsx](../../src/domains/home/components/widgets/VisitorAndNews/index.tsx)

신설 예정:

- `src/domains/home/components/widgets/PastorWelcome/index.tsx`

자산 필요:

- 담임목사 정면 인물 사진 (자연광) → `src/assets/images/main/pastor.webp` 권장(새 사진은 JPG 로 넣고 `pnpm images:webp --replace` 로 변환 — ADR 0010)

## 관련 결정

- [ADR 0001 — Warm Paper → Sky Blue 팔레트 전환](../decisions/0001-sky-palette.md)
- [ADR 0002 — 홈 IA 재구성과 카피 톤 원칙](../decisions/0002-home-ia-and-tone.md)
- [ADR 0003 — 히어로 v2: Bleed + 4단 Blur + Ken Burns](../decisions/0003-hero-v2-bleed-blur-kenburns.md)
