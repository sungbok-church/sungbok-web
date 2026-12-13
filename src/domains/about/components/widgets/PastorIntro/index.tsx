// 붓글씨(.b1-brush) 예비 조각 폰트 — 평소엔 globals.css 의 'Sungbok Brush'(쓰는 글자만)로 끝나고, 관리자가 고친 낯선 글자만 여기서
// 받는다. 쓰는 부품에서만 가져온다(모든 페이지의 첫 CSS 에 16KB 가 실리지 않게 — 2026-12-08 점검, 경로별로 나뉜다)
import '@fontsource/nanum-brush-script/400.css';
// 교회소개 › 담임목사·원로목사 본문. 흰 편지지 한 장 — 왼쪽에 사진, 오른쪽에 붓글씨 인사로 여는 인사말, 아래 괘선 밑에 친필 서명.
// 값은 관리자 «교회소개 › 원로 · 담임목사»(DB pastors — about/api/pastors). 페이지가 읽어 넘긴다(관리자 미리보기는 고치는 중인 값).
// data-preview-spot — 관리자 수정 화면에서 고치는 칸의 자리(미리보기가 테두리 + 칸 이름을 붙인다).
import { Photo } from '@/shared/components/features/Photo';
import { PastorSignature } from './PastorSignature';
import type { PastorData } from '../../../api/pastors';

// 편지지가 첫 화면이고 사진이 가장 큰 그림(LCP)이라 처음부터 보이게 둔다 — 떠오르기만 CSS(b1-rise)로.
export const PastorIntro = ({ pastor }: { pastor: PastorData }) => (
  <article
    className="b1-rise bg-b1-surface border-b1-border rounded-[28px] border p-6 shadow-[0_40px_70px_-50px_rgba(15,23,42,0.28)] md:p-9 lg:px-12 lg:py-10" /* design-lint-ignore: 편지지 낙하 그림자 1회성 */
  >
    <div className="grid grid-cols-1 gap-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-x-10 lg:gap-x-16">
      <div
        data-preview-spot="photo"
        className="relative aspect-[4/5] w-[62%] overflow-hidden rounded-[16px] md:w-full"
      >
        <Photo
          src={pastor.photo}
          alt={`${pastor.roleLabel} ${pastor.name}`}
          fill
          preload
          className="object-cover object-top"
          sizes="(min-width: 1320px) 480px, (min-width: 768px) 36vw, 55vw"
        />
      </div>
      <div data-preview-spot="letter" className="lg:py-4 lg:pr-6">
        <p
          data-preview-spot="salutation"
          className="b1-brush text-b1-text text-[46px] leading-none break-words md:text-[60px]"
        >
          {pastor.salutation}
        </p>
        <h2
          data-preview-spot="headline"
          className="text-b1-text mt-5 text-[clamp(25px,2.4vw,34px)] leading-[1.3] font-bold tracking-[-0.025em] break-words"
        >
          {pastor.headline}
        </h2>
        <div
          data-preview-spot="greeting"
          className="text-b1-text text-title mt-9 space-y-7 leading-[2] font-normal break-words md:mt-12 md:text-[19px]"
        >
          {pastor.paragraphs.map((lines, p) => (
            <p key={p}>
              {lines.map((line, i) => (
                <span key={i} className="xl:block xl:[text-wrap:balance]">
                  {line}{' '}
                </span>
              ))}
            </p>
          ))}
        </div>
      </div>
    </div>

    <footer className="border-b1-border mt-10 flex justify-end border-t pt-6 lg:mt-12">
      <PastorSignature
        label={`${pastor.church} ${pastor.roleLabel}`}
        name={pastor.name}
        sign={pastor.sign}
      />
    </footer>
  </article>
);
