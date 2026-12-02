# 최적화 · 공통화 리팩토링 계획

> 기능 개발이 얼추 끝난 시점(2026-12-02)의 정리 작업. 조사(빌드 실측 + 공개 성능 · 관리자 중복 · 데이터 계층 세 갈래)를 바탕으로 효과 큰 순서로 묶었다. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 화면 동작은 그대로 두고, ① 방문자가 받는 JS · 데이터를 줄이고(홈 · 소개 · 소식 페이지), ② 공개 사이트와 관리자가 같은 일을 두 벌로 하던 코드를 한 벌로 모으고, ③ 관리자 폼 11개에 복붙된 저장 흐름을 훅 하나로 모은다. 오픈(2027-01-01) 전에 끝낸다.

**Architecture:** 새 구조를 들이지 않는다 — 이미 있는 자리로 모은다. 날짜 · 유튜브 · 캐시 태그는 `src/shared/lib` · `src/shared/config`, 파일 행은 `src/shared/api/files.ts`, 서버 액션의 앞머리 · 휴지통 흐름은 관리자 `api/server` 의 공통 헬퍼(이미 있는 `rowActions.server.ts` · `updateVersioned` 방식), 폼은 `AdminForm` 아래 `useAdminFormLifecycle` 하나. 성능은 «처음에 필요 없는 것을 늦게 불러오기» 와 «클라이언트로 넘기는 데이터 줄이기» 두 가지뿐이다.

## 기준선(2026-12-02, 운영 빌드 실측)

`pnpm measure:bundle`(R0) 출력. 최신 브라우저가 화면을 열 때 받는 JS(`noModule` 폴리필 110KB 제외, 늦게 불러오는 청크 제외).

| 화면 | JS raw | JS gzip | 비고 |
|---|---|---|---|
| 소개 > 연혁(가장 가벼운 공개 페이지) | 574KB | 175KB | React · Next 본체 + Lenis · react-query · lucide · Speed Insights |
| 찾아오시는 길 | 578KB | 177KB | |
| 예배 > 주일예배 | 603KB | 187KB | |
| 소개 > 담임목사 · 섬기는 이들 | 661KB | 204KB | 사진 크기표 청크(75KB, 흐린 미리보기 167개) 포함 |
| 다음세대 > 부서 | 681KB | 210KB | |
| 홈 | 761KB | 238KB | 사진 크기표 포함 |
| 소식 > 주보 | 758KB | 239KB | |
| 소식 > 교회앨범 · 앨범 한 편 | 781KB | 249KB | 사진 크기표 포함 |
| 관리자 로그인 | 749KB | 232KB | |
| 관리자 대시보드 | 1205KB | 386KB | 달력(react-day-picker 93KB) · cmdk 85KB 포함 |
| 관리자 주보 목록 | 1342KB | 434KB | |
| 관리자 주보 수정 / 부서 수정 | 1358 / 1396KB | 436 / 448KB | |
| CSS (모든 페이지 공통) | 228KB + 폰트 105KB | 64KB | 본문 CSS 에 관리자 전용 규칙 섞임 |

검사: 테스트 1873개 통과(45초 — 68% 가 jsdom 준비. 두 번째 실행부터는 약 25초), typecheck 0, lint 0.

## Global Constraints

- **동작을 바꾸지 않는다.** 눈에 보이는 변화는 R1-2(첫 화면 사진 등장) 하나뿐이다 — 그것만 화면으로 확인하고 디자인 QA 한다. 나머지는 리팩토링이라 기존 테스트가 그대로 통과해야 한다.
- **로직 모듈은 테스트 먼저**(CLAUDE.md TDD) — 새 `seoulDate` · `youtube` · `files` · `withPermission` · `useAdminFormLifecycle` 등. 옮기기만 하는 함수는 기존 테스트를 같이 옮긴다.
- **shadcn 원본 부품(`src/shared/components/ui/*`)은 고치지 않는다.** 달력은 쓰는 쪽(`DateField`)에서 늦게 불러오기만 한다. `globals.css` 의 `@import 'shadcn/tailwind.css'` 는 지우지 않는다.
- **DB 변경 없음.** 필요해지면 그 항목을 멈추고 DB 절차(deploy-and-env.md 6절)로 따로 묻는다.
- **단계마다 검증:** `pnpm typecheck` · `pnpm lint` · `pnpm test` · `pnpm design:lint --diff` · `pnpm build` + `pnpm measure:bundle`(R0). 포맷은 바꾼 파일만 `prettier --write`.
- **git:** 단계가 끝나면 바뀐 것만 보고한다. 스테이징 · 커밋은 사용자가 말할 때만.
- **리뷰는 커밋 한 번(단계 하나)마다 최대 2번** — UI 가 바뀌었으면 코드 리뷰 1 + 디자인 QA 1. 고친 뒤 같은 리뷰를 되풀이하지 않는다.

## 정할 것(진행 전 확인)

1. **R1-2 첫 화면 사진 등장:** 지금은 JS 가 돌기 전까지 투명(opacity 0)이라 목사 · 교역자 페이지의 첫 화면 표시(LCP)가 JS 준비를 기다린다. 제안 — 첫 화면 덩어리만 **투명도는 처음부터 1, 살짝 떠오르기(translate)만 CSS 로**. 화면 아래 덩어리는 지금 `Reveal` 그대로.
2. **R4(폼 통합) 진행 여부:** 줄 수 효과는 가장 크지만 c6278ef 에서 막 고친 흐름이라 회귀 위험이 가장 높다. R1~R3 를 끝낸 뒤 다시 정한다.

## 과제

### R0 기준선 측정 도구

- [x] **R0-1** `scripts/measure-bundle.mjs` + `pnpm measure:bundle` — 빌드 뒤 `.next` 에서 ① 공개 페이지 HTML 의 `<script>`(noModule 제외) 합계 raw · gzip, ② 관리자 대표 화면(대시보드 · 목록 · 주보 수정 · 부서 수정)의 client-reference-manifest 청크 합계, ③ CSS 를 표로 찍는다. 위 «기준선» 표가 그 첫 출력이다. 단계마다 돌려 전후를 비교한다.

### R1 빠른 묶음 — 효과 크고 위험 낮음

- [x] **R1-1 사진 크기표의 흐린 미리보기 없애기** — `photoVariants.generated.ts` 가 사진 167개를 정적 import 하는데 Next 가 import 마다 `blurDataURL` 을 붙인다(`placeholder="blur"` 는 쓰는 곳 없음). `'use client'` 인 `Photo` 가 이 파일을 가져와 홈 · 담임목사 · 앨범 등에 75KB(gzip ~25KB)가 실린다.
  - 1안: 생성기(`scripts/photo-variants.mjs`)가 크기 파일을 `new URL('./sized/…', import.meta.url).href` 문자열로 낸다(해시 주소 · 1년 캐시 유지).
  - 1안이 원본 키(`StaticImageData.src`)와 같은 주소를 못 내면 2안: 키를 생성기가 정한 경로 문자열로 바꾸고 `Photo` 가 그 키로 찾는다.
  - 완료 기준: 해당 청크에 `blurDataURL` 0, 빌드 HTML 의 `srcset` 이 전후 같다.
- [x] **R1-2 첫 화면 사진을 처음부터 보이게** — `PastorIntro/index.tsx:9`, `StaffList/index.tsx:50` 의 첫 덩어리(정할 것 1).
- [x] **R1-3 미리보기가 공개 화면과 어긋난 2곳** — 홈 히어로 사진 대체 글자(미리보기 «성복교회» `PreviewFrame:48` / 공개 «성복교회 전경» `homeHero.ts:67`), 주일광고 · 성복의 뜰 미리보기의 날짜 기준(`dateFrom: 'sermon'` 고정 → 공개 `newsVideoSermon.ts:20` 의 «업로드» 표시가 빠짐). 근본 해결은 R2-5.
- [x] **R1-4 관리자 달력 늦게 불러오기** — `DateField` 가 `ui/calendar`(react-day-picker + ko)를 `next/dynamic` 으로, 팝오버가 열릴 때만. 목록 툴바 · 변경 이력 창이 모두 `DateField` 를 거친다. 완료 기준: 관리자 목록 화면 청크에서 DayPicker 빠짐.
- [x] **R1-5 관리자 권한 확인과 왼쪽 메뉴 나누기** — `loadAdminContext`(`adminContext.server.ts:36`)가 매번 profiles · my_permissions · menus · 새가족 숫자 4개를 읽는다. 서버 액션 43곳(`actionPermission`)과 페이지(`requirePermission`)는 앞의 둘만 쓴다.
  - `loadAdminAccess`(사용자 · 프로필 · 권한 — 꺼진 계정 로그아웃 · 비밀번호 변경 판단 포함) + `loadAdminNav`(메뉴 · 숫자, 레이아웃 전용)로 나누고 둘 다 `cache()`.
  - 먼저 `ctx.nav` 를 레이아웃 밖에서 쓰는 곳이 있는지 확인한다.
  - 저장 한 번당 쿼리 4개 → 2개.
- [x] **R1-6 죽은 코드 정리** — 서로만 참조하는 파일: `home/widgets/VisitorAndNews`, `RecentSermons/VariantCombo` · `AmbientVideo`, `shared/features/BgOverlayCard` · `EdgeHoleArea` · `DarkOverlay` · `DividerLine` · `ScrollDownButton`, `shared/layout/SampleNotice`, `ui/navigation-menu`(shadcn — 필요하면 다시 받는다). 테스트에서만 쓰는 `resourceInputSchema` · `readDraft` · `diffPermissions` · `sectionOf`, 아무도 안 쓰는 타입(`lib/input/*` 의 `z.infer` 11개 등)은 `knip` 으로 다시 확인한 뒤 지운다.

### R2 공통화 — 같은 일을 한 벌로

- [x] **R2-1 `shared/lib/seoulDate.ts`** — 서울 «YYYY-MM-DD» 포맷터 6벌(`homeHero.ts:90` · `homeVideoFeed.ts:102` · `historyRows.ts:47` · `content.ts:7` · `adminTime.ts:3` · `videoRows.ts:31`), `seoulToday` 2벌(인자가 Date / 숫자로 다름), 달력 날짜 검사 4벌(`content.ts:15` · `resourceInput.ts:35` · `homeHeroInput.ts:73` · `calendarDate.ts:14`), `.replaceAll('-', '.')` 표기 6곳.
- [x] **R2-2 `shared/lib/youtube.ts`** — 영상 ID 파싱(지금 `resources/api/resourceInput.ts` 에 있고 관리자 파일 7개가 가져다 씀) + 썸네일 주소(`i.ytimg.com` 직접 조립 7곳)를 한곳으로.
- [x] **R2-3 `shared/config/cacheTags.ts`** — 태그 정의가 7개 파일에 흩어져 있다. `videoPageTag(page)`(`worshipVideo.server.ts:74` 와 `newsFeed.ts:13,22` 의 글자 그대로 쓴 값), `'home-video'`, 관리자 경로(`'/admin/worship'` · `'/admin/departments'`)를 상수로. 버킷 이름 `'media'` 4곳 · `VARIANT_WIDTHS` 2곳도 함께.
- [x] **R2-4 `shared/api/files.ts` — 파일 행 한 벌** — 손으로 쓴 파일 행 타입 6개(`bulletinLoad.server.ts:18` · `albumLoad.server.ts:15` · `resourcesLoad.server.ts:16` · `homeHero.ts:36` · `departmentPage.ts:60` · `admin/api/server/bulletin.server.ts:8`), 변환 두 벌(`toUploadedPhoto` · `toFileItems` — 후자가 `bulletin.server.ts` 안에 있어 관리자 6개 파일이 주보 파일을 가져다 씀), `as unknown as` 8곳 · `as { files … }` 10곳을 select 칼럼 상수 + `Tables<'files'>` 기반 타입으로. `homeHero.server.ts:39` 의 `Record<string, unknown>` → 손 타입 17칸도 DB 타입으로.
- [x] **R2-5 미리보기 변환을 공개 변환과 하나로** — `preview.ts:142-210` 의 `toPreviewIssue` · `toPreviewAlbum` · `toPreviewResource` 가 공개 쪽 `toIssues` · `toAlbums` · `toResources` 의 복제다. 다음세대(`toDepartmentPage`)처럼 공개 변환을 «정리된 입력 → 화면 모델» 순수 함수로 나눠 로더와 미리보기가 같은 함수를 부르게 한다. 홈 LP 의 `TurntableStage` 값 · `darkHex` 복사(`page.tsx:79` = `PreviewFrame:67`)도 공유 상수로.
- [x] **R2-6 서버 액션 공통 헬퍼**
  - `withPermission(menuKey, action, schema, handler)` — 권한 확인 → 거절(43번) + 입력 검사 → 실패 반환(39번) 앞머리. 뉴스 영상처럼 검사가 먼저인 경우(어느 메뉴인지가 입력에 있음)도 받는다.
  - `contentStateActions({ table, menuKey, revalidate })` — 휴지통 · 복구 · 완전 삭제가 주보 · 앨범 · 뉴스 영상 · 자료 4개 파일에서 거의 같다(`bulletinActions.ts:84-112` · `resourceActions.ts:172-195`).
  - `newId()`(uuidV7 조립 8곳), 목록 실패 변환(12곳), 중복 오류 `'23505'` → DUPLICATE(3곳).
- [x] **R2-7 관리자 상세 · 목록 반복**
  - `ContentDetailActions` 가 `permissions + menuKey` 를 받게 한다(지금은 `can(…)` 5개씩 넘기는 곳이 4곳).
  - `RecordMeta` 가 `names` 를 받게 한다(`createdBy ? names[…] : '시스템'` 6곳).
  - 목록의 휴지통 · 상태 조건은 `applyContentFilters(req, query)` 로 뺀다(4곳).
  - 탭 폼 3개(Department · Resource · HomeHero)의 «오류가 있는 탭 열기»는 `AdminForm` 의 `tabbedValidator` · `openErrorTab` 으로 모은다.
- [x] **R2-8 테스트 환경 나누기** — 순수 로직 테스트(`.ts`)는 node 환경, 화면 테스트(`.tsx` · 훅)만 jsdom. vitest `projects` 로 나눈다. 목표: 45초 → 절반 이하.

### R3 홈페이지 체감 성능

- [x] **R3-1 폰에서 가리는 위젯을 폰이 받지 않게** — `(site)/page.tsx:73` 의 `hidden md:block`(턴테이블 708줄 · 다음세대 425줄 + 별 DOM 약 325개)을 넓은 화면에서만 `next/dynamic(…, { ssr: false })` 로 불러온다. 불러오기 전에는 같은 높이의 빈 자리를 둬서 화면이 밀리지 않게 한다.
- [ ] **R3-2 턴테이블 스크롤 리렌더 없애기** — `useScrollProgress.ts:24` 가 스크롤 프레임마다 `setProgress` 를 불러 `TurntableStage` 전체가 다시 그려진다(320vh 내내). 같은 파일의 회전 루프(`:284-316`)처럼 진행값은 ref, 스타일은 직접 쓴다. state 는 단계가 바뀔 때만.
- [x] **R3-3 상세 페이지에 넘기는 목록 줄이기** — 주보 · 교회앨범은 R5 에서 했다. 설교 한 편(SermonWatch)은 남김(아래 결과) — `news/album/[id]/page.tsx:23-25`, `news/bulletin/[date]/page.tsx:24-26`, `SermonWatch.tsx:20-26` 가 전체 목록을 클라이언트 부품에 넘긴다. 글이 매주 쌓이면 페이지마다 그만큼 커진다. 상세는 그 항목 + 이웃(이전 · 다음) 요약만 넘긴다.
- [x] **R3-4 작은 것 묶음**
  - 새가족 등록 패널(`FirstVisit/index.tsx:19` → `RegisterPanel` 494줄)은 단추를 누를 때 불러온다.
  - react-query 제공자는 쓰는 위젯(`useHomeVideoFeed` · `useSermonLibrary`) 아래로 내린다.
  - Lenis 는 마우스 기기(`pointer: fine`)에서만 불러온다.
  - `HomeVideoWarmup` 은 데이터 절약 모드에서 건너뛴다.
- [x] **R3-5 공개 CSS 에서 관리자 규칙 빼기(측정 후 결정)** — 먼저 관리자 전용 클래스가 본문 CSS(gzip 36KB)에서 몇 KB 인지 잰다. 5KB(gzip) 이상이면 공개용 `@source not` + 관리자 CSS 분리, 아니면 하지 않는다. `shadcn/tailwind.css` 가져오기는 유지한다.

### R4 관리자 폼 저장 흐름 통합 (정할 것 2)

- [x] **R4-0 탭 폼의 «오류가 있는 탭 열기»**(R2-7 에서 옮김) — DepartmentForm · ResourceForm · HomeHeroForm 의 화면 검사 · 서버 결과 두 곳을 `admin/lib/errorTab` 의 `tabForErrors` · `tabForServerError` 로. 폼을 손보는 R4 에서 같이 해야 회귀 위험이 적다.
- [x] **R4-1 회귀 테스트 먼저** — c6278ef 에서 고친 시나리오를 훅 테스트로 고정한다.
  - 저장 · 단축키 연타
  - 확인 창이 떠 있을 때 뒤의 저장
  - 서버 칸 오류 뒤 다시 저장
  - 나가기 확인
  - 수정 화면은 바꾼 칸만 보관
  - 화면이 사라질 때 기다리던 보관을 바로 씀
- [x] **R4-2 `useContentFormLifecycle({ form, userId, formKey, editing, draftEnabled, draftExtra, busy, requireChange })`** — 두 번 저장 막기(11곳), `isDirty`(11), `useUnsavedGuard`(13), `useSaveShortcut`(13), `useFormDraft`(9), 바꾼 칸만 보관(7), 저장 뒤 `draft.clear → form.reset → navigate`(9)를 하나로. 칸마다 손으로 쓰던 임시보관 불러오기는 `draft.restore()`(기본 규칙) · `draft.restore(apply)`(폼 규칙 — 주보 · 부서 · 홈 히어로).
- [x] **R4-3 폼 2개 먼저**(BulletinForm · AlbumForm) → 브라우저로 저장 · 임시저장 · 나가기 · 충돌 확인.
- [x] **R4-4 나머지 — 콘텐츠 폼 4개(영상 · 시트지 · 히어로 · 부서)만 옮김, 사용자 · 그룹 · 새 사용자 · 새 그룹 · 새가족은 하지 않음(결과 > R4)**. 원래 적은 것: 나머지 9개 — Resource · NewsVideo · HomeHero · Department · User · Group · UserCreate · GroupCreate · NewcomerScreens. 저장 단추 · 토스트를 직접 쓰는 곳(UserCreate · GroupCreate · NewcomerScreens · DepartmentForm · BrandForm · WorshipScheduleForm)은 의도된 것인지 확인하고 정리한다.

### R5 주보 · 교회앨범 상세가 글 전체를 받지 않게 (R3-3 — 2026-12-02 사용자 결정)

로컬 DB(공개 주보 90호 · 쪽 그림 360장)로 잰 주보 한 호 화면의 데이터 200KB(gzip 29KB) — 90호의 쪽 그림 주소 1080개가 모두 실린다. 매주 늘어 5년이면 한 화면 600KB 가까이. 설교 · 주일광고 · 성복의 뜰은 120편 43KB(gzip 7KB, 그림 주소 없음)이고 목록을 «설교 목록» · 이전/다음에 실제로 써서 그대로 둔다.

- [x] **R5-1 목록 데이터(순수)** — `BulletinRef { id, date }` · `AlbumRef { id, title, category, cover, count }` 와 변환. 주보 · 앨범 목록 함수(연도 묶기 · 최신 판정 · 분류 · 검색 · 설명)가 목록 데이터를 받게.
- [x] **R5-2 화면** — 목록 데이터 + 고른 글 하나만 받는다. 다른 글을 고르면 주소를 바꾸는 이동(`router.replace`, 기록을 쌓지 않음 · 스크롤 유지) — 받는 동안 보던 화면을 흐리게, 목록의 고름 표시는 바로. 줄에 마우스 · 포커스가 가면 미리 받는다. 앨범은 검색 · 분류로 고른 앨범이 걸러지면 첫 결과의 표지 · 설명(목록 데이터)을 보이고, 그 앨범의 «크게 보기» 는 받은 뒤 연다. 탭 제목은 페이지의 메타데이터가 정한다(손으로 맞추던 것 제거).
- [x] **R5-3 페이지 · 미리보기** — `/news/bulletin` · `/news/bulletin/[date]` · `/news/album` · `/news/album/[id]` 와 관리자 미리보기(PreviewFrame).
- [x] **R5-4 확인** — 화면 데이터 크기 전후, 로컬 DB 로 PC · 폰에서 고르기 · 뒤로 · 새로고침 · 공유 주소 · 바텀시트 · 검색.

## 하지 않는 것

- shadcn 부품 내부 수정, cmdk(⌘K) · dnd-kit 늦게 불러오기(그 화면의 핵심 동작).
- `BrandForm` · `WorshipScheduleForm` 을 TanStack Form 으로 바꾸기(임시보관이 없는 것은 의도).
- 새가족 접수의 만능 키 → DB 함수로 좁히기(DB 변경 — 따로).
- `/design`(운영 404) · `/plan`(서버 컴포넌트) 페이지.

## 순서와 완료 기준

R0 → R1 → R2 → R3 → R4, 단계마다 리뷰 · 커밋. 각 단계 끝에 `pnpm measure:bundle` 결과를 이 문서의 «결과» 절에 덧붙이고, 과제 체크를 갱신한다.

## 결과

### R0 · R1 (2026-12-02)

| 화면 | 전 JS gz | 뒤 JS gz | 차이 |
|---|---|---|---|
| 홈 | 238KB | 214KB | −24KB |
| 소개 > 담임목사 · 섬기는 이들 | 204KB | 177KB | −27KB |
| 소식 > 주보 | 239KB | 211KB | −28KB |
| 소식 > 교회앨범 · 앨범 한 편 | 249KB | 222KB | −27KB |
| 다음세대 > 부서 | 210KB | 183KB | −27KB |
| 관리자 대시보드 | 386KB | 365KB | −21KB |
| 관리자 주보 목록 | 434KB | 386KB | −48KB |
| 관리자 주보 수정 / 부서 수정 | 436 / 448KB | 414 / 426KB | −22KB |

- **R1-1** 크기 파일 134개를 `src/assets/sized` → `public/sized` 로 옮기고 목록 파일은 주소 글자만(import 0개). 키는 원본 «이름.확장자»(`staticPhotoKey` — 빌드 주소에서 해시를 뗀다), 이름이 겹치면 생성기가 실패한다. `/sized/*` 는 `next.config` 의 `headers()` 로 1년 캐시(immutable) — standalone 서버로 응답 헤더 확인. 빌드 HTML 의 srcset 은 같은 사다리(주소만 `/sized/…`), 폰 · PC 에서 깨진 사진 0. ADR 0013 의 «결과는 `src/assets/sized`» 는 이 계획으로 위치만 바뀌었다(방식은 같다 — 미리 만든 크기 파일, 변환 없음).
- **R1-2** 담임 · 원로목사 편지지와 섬기는 이들의 담임목사 칸은 `b1-rise`(globals.css — 떠오르기 16px · 700ms, 투명도는 1 그대로, reduced-motion 이면 없음). 서버 HTML 에 opacity-0 없음 확인. R2 디자인 QA 뒤: 300ms 뒤 출발(머리 알약과 같이 — 본문이 머리보다 먼저 멈추지 않게) · 이징은 Reveal 과 같은 `--ease-out`(EXPO 는 큰 편지지가 튀어 보일 수 있다).
- **R1-3** 히어로 대체 글자 기본값 `HOME_HERO_DEFAULT_ALT` 를 공개 · 미리보기가 같이 쓴다. 영상 미리보기는 `dateFromUpload`(유튜브에서 옮겨 온 글 + 날짜를 안 고침 — 서버의 `date_from` 규칙과 같다).
- **R1-4** `DateField/KoCalendar`(next/dynamic, 단추에 마우스 · 포커스가 가면 미리 받음). 늦게 불러와도 열리고 고르는지 테스트 추가.
- **R1-5** `loadAdminAccess`(프로필 · 권한) / `loadAdminNav`(메뉴 · 새가족 숫자) / `loadAdminContext`(둘 다 — 레이아웃 · 대시보드). `requirePermission` · `actionPermission` 은 access 만 — 저장 · 이동마다 쿼리 4 → 2. 메뉴 이름을 제목에 쓰는 로고 · 예배 시간표 화면 4개만 `loadAdminNav()` 를 함께 부른다. 비밀번호 화면도 access 만.
- **R1-6** 안 쓰는 파일 15개 + 고아 그림 2개(`arrow-up-right.svg` · `bgSide02.png`), `RecentSermons/data.ts` 는 턴테이블이 쓰는 두 값만 남김, 테스트에서만 쓰던 `diffPermissions` · `sectionOf` · `resourceInputSchema`(테스트와 함께), 자기 파일에서도 안 쓰는 타입 14개. `readDraft` 는 남김(실제로 쓰는 `readDraftEntry` 의 얇은 감싸개 — 보관 기한 테스트가 이걸로 본다). `scripts/backfill-variants.mjs` · `dev-admin-user.mjs` 는 손으로 돌리는 도구라 knip 의 오탐.
- 리뷰(1회차)에서 더한 것: 크기 파일 이름의 해시에 인코더(effort · libvips 버전)도 넣음 — 1년 캐시라 같은 주소로 내용만 바뀌면 다시 온 방문자가 옛 파일을 본다(134개 새 이름으로 다시 만듦). 이름 겹침 검사는 크기 파일이 없는 작은 사진까지. `ItemEditDialog`(분류 · 묶음 · 직분 편집 창)도 `loadAdminAccess` — 수정 화면에서 메뉴 쿼리가 남던 곳. `loadAdminNav` 의 중복 로그인 확인(getClaims 두 번) 제거. 지운 파일을 가리키던 살아 있는 문서(prototype-preview · design-preview 스킬 · color-palette · home.md) 정리.
- 검사: typecheck 0 · lint 오류 0 · 경고 0 · design:lint 통과 · 테스트 1875개 통과.

### R2 (2026-12-02)

크기는 R1 과 같다(±1KB — 공용 모듈로 옮긴 몫). 이 단계는 같은 일을 한 벌로 모으는 것이 목적이다. 테스트 1895개 · 25.5초 → 14.9초.

- **R2-1** `src/shared/lib/seoulDate.ts` — `seoulToday`(밀리초 · Date 둘 다) · `seoulDate`(DB 시각 → 서울 날짜, 못 읽으면 undefined — 전에는 던지는 곳 · undefined 인 곳이 섞여 있었다) · `isCalendarDate` · `addDays` · `upcomingSunday` · `dotDate`. `admin/lib/content.ts` 는 통째로 옮겨 지웠고, `homeHero` · `historyRows` · `videoRows` · `homeVideoFeed` 의 지역 포맷터, 홈 히어로 입력의 날짜 검사, `.replaceAll('-', '.')` 6곳을 바꿨다. 자료 날짜 표기는 공개 · 관리자 목록이 `whenLabel` 하나. 시각까지 보이는 `adminTime` 은 그대로(용도가 다르다).
- **R2-2** `src/shared/lib/youtube.ts` — 영상 id 파싱(자료실 도메인에서 옮김) + `youtubeThumbUrl(id, 크기)`. 썸네일 주소를 직접 만들던 5곳을 바꿨다(목업 데이터 · CSP 는 그대로). 크기별 srcset 은 기존 `youtubeThumb`.
- **R2-3** 태그는 이미 도메인마다 상수 파일이라 한 파일로 다시 모으지 않았다. 글자 그대로였던 `video-page-*` 는 `videoPageTag()`(worship-video/api/videoTags) — 공개 읽기와 관리자 저장(NEWS_FEEDS)이 같은 함수를 쓰고 `newsFeed.test` 가 대조한다. `'home-video'` 는 `HOME_VIDEO_TAG`. 버킷 이름 `'media'` 4곳 → `MEDIA_BUCKET`(shared/lib/storageUrl). 관리자 경로 글자 · `VARIANT_WIDTHS`(.mjs 스크립트와 공유 불가)는 그대로.
- **R2-4** 읽은 결과를 손 타입으로 덮어쓰던 곳 18곳 + `as Files` 2곳 + 홈 히어로의 `Record<string, unknown>` 을 모두 없앴다 — supabase-js 가 select 글에서 타입을 추론하므로 이제 칸이 바뀌면 타입 검사가 잡는다. 손 타입은 «이 칸들이 필요하다» 는 선언으로 남겼다. `toFileItems` 는 주보 파일에서 `admin/lib/fileItems.ts` 로(관리자 6개 파일이 주보 파일을 가져다 쓰던 것). 파일 줄 정렬은 `bySort`(shared/lib/uploadedPhoto) 하나로 6곳.
- **R2-5** `news/api/newsModel.ts`(`toIssue` · `toAlbum`) · `resources/api/resourceModel.ts`(`toResource`) — 공개 로더(서버 전용)와 관리자 미리보기(브라우저)가 같은 순수 함수를 부른다. 미리보기 앨범도 이제 공개처럼 표지에만 폭별 파일을 싣는다. 홈 LP 무대 값은 `HOME_LP_STAGE`(RecentSermons/data.ts — 클라이언트 파일에서 상수를 가져오면 서버 페이지에는 참조만 온다).
- **R2-6** `permittedInput`(권한 → 입력 검사 앞머리, 25곳) · `newId()`(8곳) · `contentStateActions`(주보 · 앨범 · 시트지의 휴지통 · 복구 · 완전 삭제 — 25줄 → 12줄씩). 둘 다 따로 파일(`permittedInput.server` · `contentStateActions.server`) — 액션 테스트가 `adminContext.server` · `contentState.server` 를 가짜로 바꾸는데, 같은 파일 안의 호출은 가짜로 바뀌지 않기 때문. 액션 테스트는 고치지 않고 그대로 통과. 주일광고 · 성복의 뜰은 입력의 메뉴로 권한을 봐서 그대로. 목록 실패 변환(12곳) · 23505 변환(3곳)은 두세 줄이라 두었다.
- **R2-7** `actorLabel(names, id)` — 상세 아래 기록 줄의 «시스템» 처리 20곳(이름을 못 찾으면 빈칸인 지금 동작 그대로). `ContentDetailActions` 는 `permissions` 하나를 받아 메뉴 권한을 스스로 본다(종류마다 `menuKey`) — 상세 4곳의 `can(…)` 5개씩이 한 줄. 목록의 휴지통 · 상태 조건은 화면마다 두 줄이고 쿼리 빌더 타입을 일반화하는 비용이 더 커서 두었다. 탭 폼의 오류 탭 열기는 R4-0 으로.
- **R2-8** vitest `projects` — `.ts` 는 node, `.tsx` 는 jsdom. `.ts` 인데 DOM 이 필요한 15개(훅 · 주소 동기화 · 오디오 · 플레이어)는 파일 맨 위 `// @vitest-environment jsdom`. 25.5초 → 14.9초(CPU 225초 → 132초).
- 디자인 lint 기준선에서 지운 파일 8개의 줄(18줄) 정리.
- 리뷰(코드 1 · 디자인 QA 1)에서 더한 것: 남아 있던 결과 덮어쓰기 4곳(`as Row[]` — 주보 · 앨범 · 교회소식 영상 로더, 부서 목록의 담당자 수)도 없앰, 아무도 읽지 않던 `bucket` 칸을 공개 로더 select 에서 뺌. 관리자 달력 로딩 자리 폭 250 → 212px(칸 28px × 7 + 여백 — 받은 뒤 팝오버 폭이 줄지 않게).
- 검사: typecheck 0 · lint 0 · design:lint 통과 · 테스트 1895개 통과 · 빌드 성공.

### R3 (2026-12-02)

| 화면 | R2 뒤 JS gz | R3 뒤 JS gz |
|---|---|---|
| 홈 | 215KB | 202KB(폰은 턴테이블 · 별자리 코드를 받지 않는다) |
| 소개 > 연혁 · 찾아오시는 길 | 176 · 177KB | 172 · 173KB |
| 예배 > 주일예배 · 한 편 | 187 · 189KB | 183 · 185KB |
| 소식 > 교회앨범 | 222KB | 218KB |
| 자료실 > 주일설교 | 192KB | 188KB |

- **R3-1** `HomeDesktopStages`(홈) — LP 턴테이블 · 다음세대 별자리를 넓은 화면(768px 이상)에서만 `next/dynamic` 으로 받는다. 서버 HTML · 받기 전에는 같은 높이 · 배경의 빈 자리(턴테이블 320vh — 동작 줄이기면 한 화면, 별자리 한 화면(최소 560) + 58vh(최소 420))라 들어와도 아래가 밀리지 않는다(1440×900 에서 2880 · 1422px 일치 확인). 홈 JS 693 → 667KB(gzip 215 → 207). 하늘 배경은 `NextGeneration/sky.ts` 로(위젯 파일을 가져오면 빈 자리가 위젯 코드를 싣는다).
- **R3-2 미룸** — 진행값이 같으면 React 가 다시 그리지 않아 턴테이블 섹션(320vh)을 지나는 동안만 다시 그린다(스크롤 스크럽이 일하는 방식). ref 로 옮기려면 708줄의 렌더 계산을 거의 다시 짜야 하는데 느리다는 측정이 없다 — 운영 프로파일(Speed Insights · 성능 패널)로 근거를 잡은 뒤.
- **R3-3** — 주보 · 교회앨범은 사용자 결정(2026-12-02)으로 R5 에서 했다(아래 R5). 설교 한 편(SermonWatch)은 목록을 «설교 목록» · 이전/다음에 실제로 쓰고 작아서(120편 gzip 7KB, 그림 주소 없음) 그대로 둔다(아래 R5 첫 단락).
- **R3-4** Lenis(부드러운 스크롤)는 마우스 기기 · 동작 줄이기가 아닐 때만 늦게 붙인다(`app/_smoothScroll`) — 터치는 예전에도 syncTouch:false 라 하는 일이 없었고, 동작 줄이기는 스무딩 · 앵커를 껐다. 화면들(앨범 · 시트지 목록 · 열람 · 설교 목록 · 한 편)은 라이브러리 대신 `shared/lib/smoothScroll`(`getSmoothScroller`)로 받는다. 터치 기기의 같은 페이지 해시 링크(#worship · 라이브 알림 띠)는 `useSmoothAnchors` 가 Lenis anchors 와 같은 결과(부드럽게 · 주소에 해시)로 — 히어로의 «이번 주 예배 시간» 은 Next Link → a(같은 페이지 해시라 Link 가 먼저 뚝 옮기던 것). 마우스 · 터치 둘 다 같은 자리(2390px)에 멈추는 것을 확인. 홈 영상 미리 받기(`HomeVideoWarmup`)는 데이터 절약 모드면 건너뛴다. 새가족 패널 늦게 받기는 늘 보이는 단추가 패널로 모프하는 구조라 단추가 늦게 뜨거나 연출을 다시 짜야 해서 두었다. react-query 를 쓰는 화면 아래로 내리기는 페이지 사이 캐시(설교 목록)가 사라져 두었다.
- **리뷰(코드 1 · 디자인 QA 1)에서 더한 것**
  - 🔴 같은 페이지 해시 링크를 브라우저가 직접 옮기면(Lenis anchors · 동작 줄이기 · 일반 a) Next 의 기록 상태가 빠진 항목이 생겨, 다른 페이지에서 «뒤로» 를 눌러도 주소만 바뀌고 화면이 돌아오지 않았다(라이브 알림 띠는 전부터). `useSmoothAnchors` 가 모든 기기에서 맡는다 — 기본 동작을 막고 `pushState(history.state)` 로 기록을 이은 뒤, Lenis 가 있으면 Lenis 로 · 터치는 부드럽게 · 동작 줄이기면 바로. Lenis 는 `anchors:false`. PC(Lenis) · 동작 줄이기 둘 다 홈 → #worship → 찾아오시는 길 → «뒤로» 에서 홈이 다시 보이는 것을 확인.
  - 옮긴 뒤 키보드 · 낭독기 위치도 대상으로(포커스를 받지 못하면 tabindex=-1, 그 테두리는 globals.css 에서 지움).
  - 화면들은 Lenis 를 구독하지 않고 쓸 때 읽는다(`getSmoothScroller`) — 늦게 붙거나 떨어질 때마다 스크롤 효과가 다시 돌아 사용자가 옮긴 위치를 되돌리던 것.
  - LP 빈 자리의 아래쪽을 LP 어둠(#0b0b0d)으로, 동작 줄이기면 전체를 — 받기 전 그 자리에 오거나 받는 순간 흰 바탕이 튀지 않게.
- **R3-5 하지 않음** — 관리자 폴더를 Tailwind 탐색에서 빼도 공개 CSS 63 → 61KB(gzip 2KB)로 기준(5KB) 미만.
- 로컬 운영 서버(standalone)는 DB · 유튜브 키가 없어 홈 · 찾아오시는 길이 500(메뉴 읽기 실패 → 운영 규칙상 직전 페이지 유지, 직전이 없음) — 변경과 무관. 화면 확인은 개발 서버로 했다.
- 검사: typecheck 0 · lint 0 · design:lint 통과 · 테스트 1901개 통과 · 빌드 성공.

### R4 (2026-12-02)

콘텐츠 폼 6개(주보 · 교회앨범 · 주일광고/성복의 뜰 · 설교 시트지 · 홈 히어로 · 다음세대 부서) 411줄 → 192줄(−219). 화면 동작은 그대로.

- **R4-0** `admin/lib/errorTab.ts` — `tabForErrors`(화면 검사: 오류가 지금 탭에도 늘 보이는 칸에도 없으면 첫 오류의 탭) · `tabForServerError`(서버 칸 오류의 첫 칸). 탭 폼 3개의 두 곳씩. 홈 히어로는 이름 · 기간 서버 오류 때 «히어로» 탭을 억지로 열지 않는다(늘 보이는 칸).
- **R4-1 · R4-2** `admin/hooks/useContentFormLifecycle.ts` — 두 번 보내기 막기(저장 중 · 저장하고 옮기는 중) · 다시 낼 때 남은 서버 칸 오류 지우기 · 저장할 수 있는 때(올리는 중 아님 · 바뀐 것이 있어야 하는 폼) · 단추(`submitAs(status)` — `{ status }` 로 실어 보낸다) · Enter/Ctrl+S(`saveAsIs`) · 나가기 확인 · 임시 보관(수정 화면은 바꾼 칸만, `draftExtra` 로 늘 담을 값) · 불러오기(기본은 폼에 있는 칸 중 보관된 칸, 폼 규칙이 있으면 `apply`) · 저장 성공 뒤(`finish` — 보관 지우기 · 폼 맞추기 · 옮기기). 테스트 10개가 오늘(c6278ef) 고친 시나리오를 고정한다 — «서버 칸 오류 뒤 그 칸을 고치지 않고 다시 내도 저장된다» 는 지우지 않으면 막히는 원래 버그까지 재현한다.
- **R4-3 · 나머지** 주보 · 앨범 · 영상 · 시트지 · 홈 히어로 · 부서 6개 모두 옮김. 연결 테스트(주보 · 영상 — 실제로 그려 단추 · Ctrl+S 를 눌러 Server Action 에 간 상태 · 옮긴 주소 · 연타)를 더했다. 옮기는 중에 훅의 단추 함수가 상태 글자를 그대로 넘겨 [공개] 가 공개를 보내지 못하는 실수가 있었고(훅이 인자를 unknown 으로 받아 타입이 잡지 못함) — 상태 타입으로 받게 고치고 테스트가 이 실수를 잡는 것을 일부러 되돌려 확인했다. 저장 뒤 «저장 중» 표시는 state(그리는 중 ref 를 읽지 않게 — React 규칙 lint), 연타 막기는 ref.
- 리뷰(코드 1 · 디자인 QA 1)에서 더한 것: 주보 불러오기는 예전 규칙(빈 날짜는 되살리지 않음)을 그대로 넘김. 홈 히어로는 이제 안쪽 칸 오류(`photo[0].alt` 등)도 첫 마디로 읽어 그 탭을 연다 — 예전에는 안쪽 칸 이름을 표에서 못 찾아 «보이는 칸» 으로 쳐 탭이 바뀌지 않았다(고친 쪽의 차이).
- **R4-4 하지 않음** 사용자 · 그룹(권한 묶음을 함께 보관) · 새 사용자 · 새 그룹(단계) · 새가족 · 로고 · 예배 시간표(보관 없음)는 저장 모양이 달라 한 훅에 넣으면 옵션만 늘어난다 — 그대로 둔다.
- 화면 확인: 로컬 podman 이 꺼져 있고(파일 저장소도 로컬에서는 빼고 띄운다) 관리자 저장을 브라우저로 끝까지 해 보지 못했다 — 위 연결 테스트로 대신했다.
- 검사: typecheck 0 · lint 0 · design:lint 통과 · 테스트 1920개 통과 · 빌드 성공. 관리자 화면 JS 는 그대로(±2KB). 홈 히어로 · 부서는 그려서 저장해 보는 테스트가 없다(필요한 값이 많다) — 훅 테스트와 타입 검사로 본다.

### R5 (2026-12-02)

| 화면(로컬 DB — 공개 주보 90호) | 전 | 뒤 |
|---|---|---|
| 주보 한 호 — 화면 데이터 | 200KB(gzip 29KB) · 쪽 그림 주소 1080개 | 27KB(gzip 6KB) · 12개(그 호만) |
| 주보 한 호 — HTML 전체 | 292KB(gzip 37KB) | 113KB(gzip 13KB) |

호 · 앨범이 늘어도 한 화면에는 목록(날짜 · 제목 · 표지)만 늘어난다. JS 크기는 그대로(±1KB).

- **R5-1** `BulletinRef` · `AlbumRef` · `toIssueRef` · `toAlbumRef`(news/api/newsModel). 주보 목록 함수(연도 묶기 · 최신 판정)와 앨범 목록 함수(분류 · 검색 · 설명 — 설명은 장수로)가 목록 데이터를 받는다.
- **R5-2** `useDetailSelect`(news/api) — 고르면 그 주소로 `router.replace(…, { scroll: false })`(기록을 쌓지 않고 스크롤 그대로), 옮기는 동안 고름 표시는 바로 · 보던 화면은 흐리게(`aria-busy`), 줄에 마우스 · 포커스가 가면 `router.prefetch`. 주소만 바꾸던 `syncAddress` 는 지웠다(탭 제목도 페이지 메타데이터가 정한다).
- **글과 상관없는 화면 상태 보관** — 다른 글의 페이지로 옮기면 페이지 부품이 새로 만들어져 검색어 · 분류(앨범) · 한 면/양면 · 펼친 연도(주보)가 초기화되던 것(확인 중 발견)을, 고를 때 다시 만들어지지 않는 메뉴 레이아웃의 `KeepStateProvider` + `useKeptState`(shared/lib/hooks)로. 메뉴를 떠나면 예전처럼 처음 상태. 장 번호 · 보는 면은 예전처럼 호가 바뀌면 처음으로.
- **앨범의 걸러진 경우** — 검색 · 분류로 고른 앨범이 걸러지면 첫 결과의 표지 · 설명(목록 데이터)을 바로 보이고, 그 «크게 보기» 는 그 앨범으로 옮겨 받은 뒤 연다.
- **확인(로컬 DB · 개발 서버)** — PC: 다른 호 고르기(고름 표시 즉시 · 흐림 → 주소 · 제목 · 탭 제목 바뀜, 기록 수 그대로, 스크롤 300px 그대로), «뒤로» 는 이전 페이지 · «앞으로» 는 고른 호, 공유 주소로 바로 열기. 폰: 바텀시트에서 고르면 닫히고 그 호. 앨범: 고르기 · 분류 유지 · 걸러진 앨범 «크게 보기». 주보 «양면» 유지.
- **리뷰(코드 1 · 디자인 QA 1)에서 더한 것**
  - 🔴 고른 뒤 키보드 · 낭독기 위치가 문서 맨 위로 떨어지던 것(Next 는 옮긴 뒤 포커스를 건드리지 않는다) — «돌려줄 포커스» 를 보관해 두고 도착한 화면이 누른 줄 · «다른 주보 보기» · 앨범 미리보기(쌓이는 폭)에 돌려준다. 
  - 🔴 Next 는 최근 화면 3개를 숨겨 보관했다 다시 보인다(A → B → A 면 A 는 새로 만들어지지 않는다) — 보관 상태를 구독형(useSyncExternalStore)으로 바꿔 다시 보인 화면도 지금 값을 쓰고, 장 번호 · 보는 면은 호별 값으로 두어 고를 때 도착할 호의 값을 지운다(첫 장부터 — 흐린 채 남는 지금 호는 그대로).
  - 받지 않은 앨범의 «크게 보기» — 마우스 · 포커스가 가면 미리 받고, 받는 동안 «여는 중…»(aria-disabled). 뷰어 열림은 «직접 연 것 또는 기다리던 앨범이 도착한 것» 으로 계산하고 닫으면 기다림을 지운다(다른 앨범을 고를 때도).
  - 흐림은 150ms 뒤부터(미리 받아 금방 끝나면 깜빡이지 않게), 주보는 머리까지 흐리고 aria-busy 는 «주보 열람» 영역에.
  - 미리 받기는 줄에 100ms 머물 때만(목록을 훑을 때 줄마다 받지 않게). 예전 동작(주소만 바꾸기)을 적은 페이지 주석 정정.
  - 확인(로컬): 주보 A(2장) → B(1장부터) → A(1장부터) · «양면» 유지 · 고른 줄 포커스, 폰 바텀시트 → «다른 주보 보기» 포커스, 앨범 고른 줄 포커스 · 걸러진 앨범 «크게 보기» → «여는 중…» → 뷰어.
- 검사: typecheck 0 · lint 0 · design:lint 통과 · 테스트 1925개 통과 · 빌드 성공.

### 전체 검증 (2026-12-02 — R0~R5 를 한 묶음으로)

- 검사: typecheck 0 · lint 0 · design:lint 통과(HomeHero 그림자는 줄만 옮긴 레거시 경고) · 바꾼 파일 prettier 통과 · 테스트 257파일 1925개 통과 · 빌드 성공 · `pnpm measure:bundle` 수치는 R5 와 같음.
- 화면(로컬 DB · 개발 서버): 주보 고르기(주소 · 스크롤 · 기록 수 · 포커스 · 한 면 유지 · 장 번호 첫 장부터), 앨범(분류 · 검색 유지 · 고른 줄 포커스 · 뷰어 열고 닫기), 관리자 성복의 뜰 새 글(빈 칸 오류 → Ctrl/⌘+S 두 번에 한 번만 저장 → 상세), 수정(서버가 막은 [공개] 뒤 [임시저장] 이 저장됨), 휴지통 · 완전히 지우기, 홈 `#worship`(포커스 · 다른 페이지에서 «뒤로» 하면 같은 자리).
- **리뷰(코드 1 · 디자인 QA 1)에서 고친 것**
  - 🔴 PC 주보 왼쪽 목록이 고를 때마다 맨 위로 돌아가 고른 줄 · 포커스가 목록 밖에 있던 것(R5 회귀): 떠날 때 목록 스크롤을 보관(`bulletin:railTop`)하고, 도착한 화면이 되살린 뒤 펼친 호의 줄이 목록 안에 보이게 맞춘다(창 스크롤은 그대로). 옛 호 주소로 바로 열어도 그 줄이 보인다.
  - 보고 있는 호를 다시 누르면 1장으로 돌아가던 것: 옮기지 않으면 장 번호도 그대로.
  - 움직임 줄이기에서: LP 빈 자리의 어둠이 인라인 배경에 덮여 안 먹던 것(배경을 클래스로), 흐림의 150ms 기다림이 `transition-none` 에 지워져 깜빡이던 것(`duration-0` 으로). 흐림 클래스는 `useDetailSelect` 의 `DIM_BASE` · `DIMMED` 하나로 주보 · 앨범이 같이 쓴다.
  - 주보 `aria-busy` 는 흐리는 곳(머리 · 열람부)에만 — 누른 목록은 busy 가 아니다(앨범과 같은 규칙).
  - 앨범: «여는 중…» 사이 분류 · 검색으로 그 앨범이 걸러지면 도착해도 다른 앨범 제목으로 뷰어를 열지 않는다.
  - 해시 링크: 검색 조건(`?`)이 다른 주소는 그 주소로 가게(같은 페이지 판정에 search), 포커스 테두리를 숨기는 규칙은 `[data-anchor-target]` 으로 좁힘(다른 tabindex=-1 요소의 링은 그대로). 히어로 CTA 두 개에 포커스 링(`FOCUS`).
  - 남은 손 타입 덮어쓰기 5곳(`categories as …`) 없앰, `toFileItems` 도 `bySort`.
  - 문서: resources.md(지운 resourceInput → resourceModel · youtube), admin.md(권한 맥락 셋 · permittedInput · contentStateActions · useContentFormLifecycle · errorTab), home.md(Lenis 위치), ADR 0013 덧붙임(public/sized), 이 계획서 R3-3 · R3-4.
- 남김: 개발 서버의 «params 를 Suspense 밖에서 읽는다» 경고(주보 · 앨범 · 설교 상세 모두 예전부터 같은 모양 — 받는 동안 흐림 · 미리 받기로 대신), 올린 사진 loader 의 «폭을 반영하지 않는다» 개발 경고(이번에 안 바뀐 줄), b1-rise 의 ease-out 은 예전 Reveal 과 같아 그대로.
