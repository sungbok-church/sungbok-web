// 교회소개 › 섬기는 이들 본문. 담임목사(가로 7/12 크게) → 17명 3열. 시안 라운드 B «그림자 판» 승격(2026-10-31).
// 박스: 세로 4:5 · r28 · 아래로 길게 떨어지는 그림자 + 1px 하이라이트 링. hover 없음. quality 90(레거시 JPEG 재압축 자글거림 완화).
// 이름 블록: 이름 + 직함(accent, 한 줄) → hairline → accent 5px 점 목록(담당 한 줄씩). 직함은 그룹 title 을 카드마다 단다.
// 명단 · 담당 · 사진은 관리자 «교회소개 › 섬기는 이들»(DB staff_page — about/api/staff), 맨 위 담임목사는 «원로 · 담임목사».
// 담임 경력·학력은 자료 없음 — 추측으로 채우지 말 것. 관리자 미리보기는 명단(StaffGrid)만 그린다.
import type { PastorData } from '@/domains/about/api/pastors';
import type { StaffMemberData } from '@/domains/about/api/staff';
import type { UploadedPhoto } from '@/shared/lib/photoVariant';
import { Reveal } from '@/shared/components/features/Reveal';
import { cn } from '@/shared/lib/utils';
import { Photo } from '@/shared/components/features/Photo';
import type { StaticImageData } from 'next/image';

const Box = ({
  photo,
  alt,
  sizes,
  priority,
  className,
}: {
  /** 사진이 없으면 빈 자리(바탕색) */
  photo: StaticImageData | UploadedPhoto | null;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) => (
  <div
    className={cn(
      'bg-b1-placeholder relative overflow-hidden rounded-[28px] shadow-[0_36px_60px_-32px_rgba(15,23,42,0.5)] ring-1 ring-white/70' /* design-lint-ignore: 인물 박스 낙하 그림자 1회성 */,
      className
    )}
  >
    {photo && (
      <Photo
        src={photo}
        alt={alt}
        fill
        preload={priority}
        sizes={sizes}
        className="object-cover object-top"
      />
    )}
  </div>
);

const Dot = () => (
  <span aria-hidden className="bg-b1-accent mt-[10px] mr-3 h-[5px] w-[5px] shrink-0 rounded-full" />
);

/** lead — 담임목사(관리자 «원로 · 담임목사»), members — 명단(«섬기는 이들»). 페이지가 읽어 넘긴다 */
export const StaffList = ({ lead, members }: { lead: PastorData; members: StaffMemberData[] }) => (
  <>
    {/* 담임목사 칸은 첫 화면이고 사진이 가장 큰 그림(LCP)이라 처음부터 보이게 둔다 — 떠오르기만 CSS(b1-rise)로.
        아래 교역자 칸은 스크롤해서 만나므로 그대로 <Reveal> */}
    <div className="b1-rise">
      <section
        aria-labelledby="senior"
        className="grid grid-cols-1 gap-10 md:grid-cols-12 md:items-center md:gap-x-[7.5%]"
      >
        <Box
          photo={lead.photo}
          alt={`${lead.roleLabel} ${lead.name}`}
          priority
          sizes="(min-width: 1320px) 700px, (min-width: 768px) 52vw, 88vw"
          className="aspect-[675/520] w-full md:col-span-7"
        />
        <div className="md:col-span-5">
          <h2
            id="senior"
            className="text-b1-text border-b1-border border-b pb-5 text-[32px] font-semibold tracking-[-0.02em] md:text-[40px]"
          >
            {lead.name}
            <span className="text-b1-accent ml-2.5 text-[20px] font-bold md:text-[26px]">
              {lead.roleLabel}
            </span>
          </h2>
          <ul className="text-b1-text text-title mt-5 space-y-2.5 font-normal md:text-[20px]">
            <li className="flex">
              <Dot />
              {lead.church} 담임목사
            </li>
          </ul>
        </div>
      </section>
    </div>

    <StaffGrid members={members} className="mt-24 md:mt-32" />
  </>
);

/** 명단 — 3열(직분 순서 — 공통코드 STAFF_ROLE 의 순서). 관리자 미리보기도 쓴다 */
export const StaffGrid = ({
  members,
  className,
}: {
  members: StaffMemberData[];
  className?: string;
}) => (
  <ul
    className={cn(
      'grid grid-cols-1 gap-x-10 gap-y-16 sm:grid-cols-2 md:grid-cols-3 md:gap-y-20',
      className
    )}
  >
    {members.map((p, i) => (
      <li
        key={`${p.roleId}-${i}`}
        // 직분마다 첫 사람 — 관리자 미리보기가 고르는 직분 탭의 자리로 옮긴다(자리 이름은 직분 코드 id)
        data-preview-target={
          members.findIndex(m => m.roleId === p.roleId) === i ? `staff-${p.roleId}` : undefined
        }
        // 사람마다 — 관리자 수정 화면에서 고치는 칸의 자리(직분 안의 순서, 미리보기가 테두리 + 칸 이름을 붙인다)
        data-preview-spot={`staff-${p.roleId}-${members.slice(0, i + 1).filter(m => m.roleId === p.roleId).length}`}
      >
        <Reveal delay={(i % 3) * 70}>
          <Box
            photo={p.photo}
            alt={`${p.roleLabel} ${p.name}`}
            sizes="(min-width: 1320px) 413px, (min-width: 768px) 31vw, 88vw"
            className="aspect-[4/5]"
          />
          <h3 className="text-b1-text border-b1-border mt-8 border-b pb-4 text-[26px] font-semibold tracking-[-0.02em] break-words md:text-[30px]">
            {p.name}
            <span className="text-b1-accent text-title ml-2.5 font-bold md:text-[20px]">
              {p.roleLabel}
            </span>
          </h3>
          <ul className="text-b1-text text-body md:text-title mt-4 space-y-2 font-medium">
            {p.duties.map((d, j) => (
              <li key={j} className="flex break-words">
                <Dot />
                {d}
              </li>
            ))}
          </ul>
        </Reveal>
      </li>
    ))}
  </ul>
);
