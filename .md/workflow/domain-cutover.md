# 도메인 전환 체크리스트 — `sungbok.or.kr` 을 새 사이트로

**현재 상태(2026-12-14)**: 전환 전. `sungbok.or.kr` · `www` 는 카페24 웹호스팅의 옛 사이트(그누보드, `133.186.144.129`)를 가리키고, 새 사이트는 `https://sungbok-web.vercel.app` 에서 돈다. 도메인은 **카페24에서 샀다**(whois 의 등록 대행은 가비아 — 카페24가 가비아를 통해 등록한 것이고 가비아 계정은 따로 없다, 2026-12-14 사용자 · 만료 2031-07-15). DNS 도 카페24 네임서버(`ns*.cafe24.com`)이고, Resend 메일 인증 레코드도 거기 있다. 그래서 도메인 · DNS 일은 모두 카페24 «도메인관리» 에서 한다.

> [관리자 설계](../specs/2026-11-17-admin-design.md) 12절 1번의 «DNS 는 가비아에 둔다(2026-11-17)» 는 가비아 계정이 있다는 전제였다 — 계정이 없어 카페24 DNS 를 그대로 쓴다. 남는 걱정은 하나: 카페24 DNS 가 웹호스팅에 딸린 것이면 호스팅을 해지할 때 레코드가 함께 없어질 수 있다 → 해지 전에 카페24에 확인한다(0절 · 6절).

오픈(2027-01-01) 때 이 순서로 한다. 끝난 항목은 날짜와 함께 `[x]` 로 바꾼다. 배포 · 환경변수 일반 절차는 [deploy-and-env.md](deploy-and-env.md).

## 0. 전환 전에 미리 (전환 당일이 아니라 그 전 배포로)

- [x] **옛 주소 넘겨주기** ✅ 2026-12-14 코드 완료(`src/shared/config/legacySite.ts` → `next.config.ts` 의 redirects — Vercel 이 서버 함수 · DB 없이 넘긴다): 예전 주소 `/bbs/board.php?bo_table=게시판&wr_id=글`(첨부 `/bbs/download.php?bo_table=…` 등 `/bbs/` 아래 모두)을 게시판 번호로 새 메뉴에 영구 이동(308) — 글 번호와 상관없이 게시판 단위(사용자 결정, 글 단위 DB 조회는 하지 않음). 표에 없는 게시판과 그 밖의 예전 주소(`/bbs/*` · `/adm` · `/index.php`)는 홈. 0103 성복의 발자취 → 연혁, 0105 예배시간 → 찾아오시는 길 #예배 시간, 0106 · 0111 새가족등록 → 홈 «처음 오신 분께», 0308 엘림가족부 → 홈(새 사이트에 메뉴 없음). 예전 쿼리(bo_table · wr_id)는 따라 붙지만 새 페이지는 읽지 않고 대표 주소(canonical)가 깨끗한 주소다. **관리자에서 예배 분류(friday · special · weekday)를 지우거나 끄면 표의 그 줄(0202 · 0203 · 0204)을 `/worship/sunday` 나 홈으로 고친다** — 영문 주소는 만든 뒤 바꿀 수 없지만, 지우거나 끄면 그 주소가 404 가 되고 308 은 브라우저에 영구 캐시된다. 머지하면 vercel.app 에도 걸리니 전환 전에 `curl -sI https://sungbok-web.vercel.app/bbs/board.php?bo_table=0105` 의 `location` 이 `/location?bo_table=0105#worship-times`(쿼리가 # 앞)인지 미리 본다.
- [x] **SEO 기본기** ✅ 2026-12-14 코드 완료(배포는 다음 머지): `robots.txt` · `sitemap.xml`(`src/app/robots.ts` · `sitemap.ts`), 페이지마다 제목 · 설명 · 대표 주소(canonical) · 공유 미리보기(`src/shared/lib/seo.ts` 의 `pageMetadata`, 메뉴 설명은 `src/shared/config/pageDescriptions.ts`), 기본 미리보기 그림 `public/og/default.png`(`node scripts/og-default.mjs` 로 만듦), 홈의 교회 구조화 데이터(schema.org Church + Organization). **사이트 주소는 환경변수 `SITE_URL`**(GitHub Secret → Sync env to Vercel, 2026-12-14 `https://sungbok-web.vercel.app` 으로 넣음) — Vercel 에서 없으면 빌드가 실패한다. 도메인을 옮길 때 이 값을 바꾸고 다시 배포한다(5절).
- [ ] **대표 주소 정하기**: `sungbok.or.kr`(맨 이름) 과 `www.sungbok.or.kr` 중 하나. 다른 하나는 대표로 넘긴다. 추천: 맨 이름(옛 사이트 링크 대부분이 `http://sungbok.or.kr`). **맨 이름으로 한다**(`SITE_URL` 도 `https://sungbok.or.kr`).
- [ ] **카페24 계약 확인**: 도메인 자동 연장(만료 2031-07-15), 웹호스팅 만료일. 그리고 **DNS 관리가 도메인 서비스에 딸렸는지, 웹호스팅에 딸렸는지** — 호스팅을 해지해도 «DNS 관리» 레코드가 남는지 카페24 화면 · 고객센터로 확인한다. 호스팅은 옛 사이트를 보관할 동안만 둔다(아래 6절).
- [ ] **옛 사이트 자료 보관**: 옮기지 않은 게시글 · 첨부가 없는지 마지막으로 한 번 본다(`old-site-sync` 스킬).

## 1. Vercel — 프로젝트에 도메인 붙이기

토큰: 애플 메모 «성복관리자» 의 `vcp_…`(팀 `team_…` = GitHub Secret `VERCEL_ORG_ID`, 프로젝트 쓰기 확인 2026-12-14). 팀 범위 토큰이라 Vercel CLI 대신 REST 로.

- [ ] `POST /v10/projects/sungbok-web/domains` 로 `sungbok.or.kr` · `www.sungbok.or.kr` 추가. 대표가 아닌 쪽은 `redirect: "<대표>"` · `redirectStatusCode: 308`.
- [ ] `GET /v6/domains/<이름>/config` 로 넣을 DNS 값(`recommendedIPv4` · `recommendedCNAME`)을 받는다 — 값은 프로젝트마다 다를 수 있으니 문서 예시(76.76.21.21 · cname.vercel-dns.com)를 그대로 쓰지 말고 이 응답을 쓴다.
- 이 단계만으로는 사이트에 아무 영향이 없다(DNS 를 바꾸기 전까지 옛 사이트 그대로).

## 2. 카페24 — DNS 바꾸기

카페24 로그인은 보안문자가 있어 사용자가 직접 한다(보이는 브라우저 창). «도메인관리 › DNS 관리».

- [ ] 바꾸기 전에 지금 레코드를 모두 적어 둔다(되돌릴 때 쓴다).
- [ ] 도메인이 웹호스팅에 «연결» 돼 있으면 DNS 레코드보다 그 연결이 먼저 먹을 수 있다 — 호스팅 쪽 도메인 연결을 먼저 확인한다.
- [ ] 맨 이름(`@`) A 레코드: `133.186.144.129` → Vercel 의 `recommendedIPv4`(1절).
- [ ] `www`: A `133.186.144.129` 를 지우고 CNAME → Vercel 의 `recommendedCNAME`.
- [ ] **메일 레코드는 건드리지 않는다**: `resend._domainkey`(TXT) · `send`(MX · TXT) · `rsend`(CNAME) · `_dmarc`(TXT) — Resend 발송(새가족 알림 · 비밀번호 찾기)이 쓴다. 맨 이름에 MX 는 없다(교회 도메인 메일함 없음, 2026-12-14 확인).
- [ ] 확인: `dig +short sungbok.or.kr` · `dig +short www.sungbok.or.kr` 가 새 값, `dig +short TXT resend._domainkey.sungbok.or.kr` 는 그대로. 퍼지는 데 몇 분~몇 시간(그동안 옛 사이트 · 새 사이트가 섞여 보여도 괜찮다).

## 3. Vercel — 인증 · 인증서 확인

- [ ] `GET /v9/projects/sungbok-web/domains` 에서 두 도메인 `verified: true`, `GET /v6/domains/<이름>/config` 의 `misconfigured: false`.
- [ ] `curl -sI https://sungbok.or.kr/` 200 · 인증서 정상(Vercel 이 자동 발급), `http://` 와 대표 아닌 쪽은 308 로 대표 `https://` 에.
- [ ] `sungbok-web.vercel.app` 도 대표 도메인으로 넘긴다(프로젝트 도메인 목록에서 그 항목에 redirect). 같은 내용이 두 주소에 있으면 검색엔진이 나눠 센다.
- 자동으로 따라오는 것(할 일 없음): 예약 작업 `/api/cron/warm` 은 `VERCEL_PROJECT_PRODUCTION_URL`(운영 대표 도메인)을 연다. 새가족 알림 메일의 관리자 링크는 접수한 요청의 주소로 만든다. 방화벽 규칙은 경로 기준이라 도메인과 무관.

## 4. Supabase — 인증 주소

Management API `PATCH /v1/projects/{ref}/config/auth`(`{ref}` = GitHub Secret `SUPABASE_PROJECT_ID` 의 값, 토큰: 애플 메모 «성복관리자» 의 `sbp_…`) 또는 대시보드 Authentication › URL Configuration.

- [ ] **Site URL** `https://sungbok-web.vercel.app` → `https://sungbok.or.kr`(대표). 비밀번호 찾기 메일의 링크가 이 주소로 만들어진다.
- [ ] **Redirect URLs** 에 `https://sungbok.or.kr/admin/login/confirm` 추가. 옛 `sungbok-web.vercel.app/...` 는 3절에서 대표로 넘긴 뒤 지운다.
- [ ] [deploy-and-env.md](deploy-and-env.md) 9절의 Site URL · Redirect URLs 줄을 새 주소로 고친다.

## 5. 코드 · 문서

- [ ] `src/app/(site)/plan/data.ts` 의 `NEW_SITE_ORIGIN`(`https://sungbok-web.vercel.app`) → 새 주소. 또는 `/plan` 이 오픈 뒤에 필요 없으면 페이지째 지운다.
- [ ] GitHub Secret `SITE_URL` 을 `https://sungbok.or.kr` 로 바꾸고 Actions › Sync env to Vercel(`name` = `SITE_URL`) → **한 번 다시 배포**한다(사이트 주소를 빌드 때 읽는다) → `curl -s https://sungbok.or.kr/robots.txt` 의 Sitemap 줄과 홈의 `<link rel="canonical">` 이 새 주소인지 본다.
- [ ] `vercel.app` 이 코드 · 문서에 남았는지: `grep -rn "sungbok-web.vercel.app" src .md supabase`.

## 6. 전환 뒤 확인

- [ ] 홈 · 메뉴 몇 곳 · `/location` · 설교 상세가 새 주소에서 열린다. `curl -sI https://sungbok.or.kr/api/home-video` 두 번째부터 `x-vercel-cache: HIT`.
- [ ] 옛 주소 몇 개(`http://sungbok.or.kr/bbs/board.php?bo_table=0101` 등)가 새 페이지로 308. `#` 이 붙는 곳(0105 → 찾아오시는 길 예배 시간, 0106 · 0111 → 홈 «처음 오신 분께»)은 그 자리로 내려가는지도.
- [ ] 관리자 로그인, 비밀번호 찾기 메일의 링크가 `https://sungbok.or.kr/admin/login/confirm?...` 이고 다른 기기에서 열린다.
- [ ] 새가족 접수 → 알림 메일의 링크가 새 주소.
- [ ] 다음 날 함수 로그 `[cron daily]` · `[cron warm]`(warm 이 연 주소가 새 도메인).
- [ ] **검색 등록**: Google Search Console · 네이버 서치어드바이저에 `https://sungbok.or.kr` 등록(소유 확인은 DNS TXT 또는 HTML 메타태그) → `sitemap.xml` 제출. 네이버는 «웹페이지 수집 요청» 으로 홈 · 주요 메뉴를 먼저.
- [ ] **카카오톡 미리보기**: 카카오 «공유 디버거»(developers.kakao.com › 도구)에서 `https://sungbok.or.kr` 캐시를 지우고 미리보기 확인 — 예전 링크 미리보기가 옛 사이트 것으로 남아 있다.
- [ ] 옛 사이트(카페24 웹호스팅): 바로 해지하지 않고 몇 달 보관 → 옛 주소 유입이 줄면 해지. **해지 전에 0절의 확인(호스팅을 해지해도 DNS 레코드가 남는가)이 «남는다» 인지 다시 본다** — 아니면 해지와 함께 사이트 · 메일 레코드가 없어진다. 그때는 해지 전에 DNS 를 도메인 서비스 쪽(또는 다른 DNS)으로 옮긴다. 그누보드 관리자(`/adm`)는 DNS 를 옮기면 바깥에서 못 연다.
