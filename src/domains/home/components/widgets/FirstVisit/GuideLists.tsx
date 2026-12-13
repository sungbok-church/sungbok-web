// 등록 절차 + 새가족 과정(관리자 «새가족 › 안내» 의 값) — 등록·문의 창의 «새가족 과정 안내» 와 관리자 미리보기가 같이 쓴다.
// 미리보기가 고치는 자리로 옮기도록 data-preview-target(steps · course)을, 줄마다 표시할 자리(data-preview-spot)를 단다. 번호 · 주 이름은
// 순서로 붙인다.
import {
  courseHeading,
  type GuideStep,
  type GuideWeek,
  stepNo,
  weekLabel,
} from '../../../api/newcomerGuide';

export type GuideListsProps = { steps: readonly GuideStep[]; weeks: readonly GuideWeek[] };

/** 창 머리의 제목 — 창(RegisterPanel)과 관리자 미리보기가 같은 글을 쓴다 */
export const GUIDE_TITLE = '새가족 과정 안내';

export function GuideLists({ steps, weeks }: GuideListsProps) {
  return (
    <>
      <section data-preview-target="steps">
        <h3 className="text-b1-accent text-caption mb-3 font-bold">등록 절차</h3>
        <ol className="flex flex-col gap-3">
          {steps.map((s, i) => (
            <li key={i} data-preview-spot={`step-${i + 1}`} className="flex gap-3">
              <span className="bg-b1-accent-soft text-b1-accent text-caption mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-bold">
                {stepNo(i)}
              </span>
              <div>
                <div className="text-b1-text text-caption font-bold">{s.title}</div>
                {s.desc && (
                  <p className="text-b1-sub text-caption mt-0.5 leading-[1.55] break-words whitespace-pre-line">
                    {s.desc}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section data-preview-target="course">
        <h3 className="text-b1-accent text-caption mb-3 font-bold">{courseHeading(weeks)}</h3>
        <ul className="flex flex-col gap-2">
          {weeks.map((w, i) => (
            <li
              key={i}
              data-preview-spot={`week-${i + 1}`}
              className="border-b1-border bg-b1-bg rounded-lg border px-3.5 py-2.5"
            >
              <div className="text-b1-text text-caption font-bold">
                <span className="text-b1-accent">{weekLabel(i)}</span> {w.title}
              </div>
              {w.desc && (
                <p className="text-b1-sub text-caption mt-0.5 leading-[1.5] break-words whitespace-pre-line">
                  {w.desc}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
