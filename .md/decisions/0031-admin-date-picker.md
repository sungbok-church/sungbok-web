# ADR 0031: 관리자 날짜 칸은 달력(shadcn Calendar · react-day-picker), 값은 «YYYY-MM-DD» 글자 그대로

**상태**: 채택(2026-11-30 사용자 결정)
**날짜**: 2026-11-30

## 배경

관리자의 날짜 칸(주보 주일 · 시트지 날짜 · 주일광고/성복의 뜰 날짜 · 목록 기간)은 브라우저 기본 날짜 칸(`type="date"`)이었다 — 브라우저마다 모양이 다르고, 반쯤 친 날짜(`badInput`)를 따로 다뤄야 했다. 사용자(2026-11-30): 날짜는 달력으로. 참고 스타터(ADR 0017)는 shadcn Calendar + Popover(`date-picker-field.tsx`)로 고른다. [ADR 0012](0012-date-temporal-and-admin-libraries.md) 는 날짜 계산에 date-fns 를 쓰지 않고 Temporal(서버) · Intl(화면)로 하기로 했다.

## 결정

**날짜 칸은 shadcn `calendar` · `popover` 로 여는 달력(`features/DateField` 의 `DatePicker` · `DateField`)이고, 값은 지금처럼 «YYYY-MM-DD» 글자로 주고받는다.**

- 글자 ↔ 달력의 Date 는 `lib/input/calendarDate`(그 기기의 자정으로 만든다 — 시간대가 끼어 하루 밀리지 않게, 없는 날짜는 undefined). 단추 글자 «2026년 11월 29일 (일)» 은 `Intl.DateTimeFormat`. 우리 코드는 date-fns · Temporal 을 쓰지 않는다(Safari 에서도 돈다).
- 달력 부품 `react-day-picker`(shadcn calendar 의 바탕)는 안에서 date-fns 를 쓴다 — 그 부품의 의존성일 뿐이고, 우리 `package.json` 에는 date-fns 를 넣지 않는다(shadcn 이 덤으로 넣는 직접 의존성은 뺐다). 한글 달력 · 낭독기 문장은 `react-day-picker/locale` 의 `ko`.
- 목록 기간은 시작일보다 앞 · 끝일보다 뒤를 달력에서 고를 수 없게 막고, 고르기만 해서는 가지 않고 [적용] 을 눌러야 간다(전과 같음). 반쯤 친 날짜 처리는 없앴다.

## 대안 비교

| 대안 | 판단 |
|---|---|
| 브라우저 기본 날짜 칸 유지 | 탈락(사용자 결정). 브라우저마다 모양이 다르다 |
| 달력을 직접 만들기(Intl 만으로) | 탈락. 키보드 · 낭독기 · 월 넘기기를 다시 만들어야 한다 — react-day-picker 가 이미 갖췄다 |
| date-fns 를 직접 의존성으로 | 탈락. ADR 0012 와 어긋난다. 변환은 글자 ↔ Date 두 함수면 된다 |

## 결과 / 영향

- 브라우저 번들에 react-day-picker(+ 그 안의 date-fns 일부)가 관리자 화면에만 들어간다. 공개 사이트는 쓰지 않는다.
- 기간 칸의 테스트는 달력을 «값을 주고받는 칸» 으로 바꿔 막대의 규칙만 본다. 날짜 변환은 `calendarDate` 테스트가 잠근다.
