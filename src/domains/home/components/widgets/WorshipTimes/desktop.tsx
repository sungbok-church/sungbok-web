import {
  periodKo,
  stripPeriod,
  type WorshipServiceSummary,
  type WorshipTable,
} from '@/domains/home/data/worshipTimes';
import { Reveal } from '@/shared/components/features/Reveal';

import { ScrollRegion } from './ScrollRegion';
import { cn } from '@/shared/lib/utils';

const isGenService = (s: WorshipServiceSummary) => s.gen;
const SUNDAY_LANES = [
  { label: '장년', pick: (s: WorshipServiceSummary) => !s.gen },
  { label: '다음세대', pick: isGenService },
];

const SundayHeader = () => (
  <div className="flex items-center gap-3">
    <span className="bg-b1-sunday h-8 w-[5px] rounded-full" />
    <h3 className="text-b1-sunday m-0 text-[32px] font-bold tracking-[-0.01em]">주일</h3>
  </div>
);

/** genOnly: 그 시각에 다음세대 예배만 있음 → 테두리 없이 연한 채움으로 구분 */
const TimePill = ({ time, genOnly }: { time: string; genOnly: boolean }) => (
  <span
    className={cn(
      'text-b1-accent b1-mono text-title flex items-baseline gap-1.5 rounded-full border-2 px-4 py-1.5 font-bold',
      genOnly ? 'bg-b1-accent-soft border-transparent' : 'bg-b1-surface border-b1-accent'
    )}
  >
    <span className="text-caption">{periodKo(time)}</span>
    {stripPeriod(time)}
  </span>
);

/** 레인 라벨 + 가로 구분선 */
const LaneLabel = ({ label }: { label: string }) => (
  <div className="flex items-center gap-3">
    <span className="text-b1-sub text-caption font-semibold whitespace-nowrap">{label}</span>
    <span className="bg-b1-border h-px flex-1" />
  </div>
);

const ServiceCard = ({ service }: { service: WorshipServiceSummary }) => {
  const gen = isGenService(service);
  return (
    <div
      className={cn(
        'rounded-xl px-4 py-3 text-center',
        gen ? 'bg-b1-accent-soft' : 'bg-b1-bg border-b1-border border'
      )}
    >
      <div className={cn('text-body-sm font-semibold', gen ? 'text-b1-accent' : 'text-b1-text')}>
        {service.name}
      </div>
      <div className="text-b1-sub text-caption">{service.place}</div>
    </div>
  );
};

const WeekdayStrip = ({ sections }: { sections: WorshipTable['WEEKDAY_SECTIONS'] }) => (
  <div
    className="bg-b1-border border-b1-border grid gap-px overflow-hidden rounded-2xl border"
    style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }}
  >
    {sections.map(sec => (
      <div key={sec.day} className="bg-b1-surface px-7 py-6">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="bg-b1-accent h-5 w-[4px] rounded-full" />
          <h4 className="text-b1-text m-0 text-[19px] font-bold">{sec.day}</h4>
        </div>
        <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
          {sec.services.map(s => (
            <li key={s.id} className="flex items-baseline gap-3">
              <span className="b1-mono text-b1-accent text-title font-bold whitespace-nowrap">
                {s.time}
              </span>
              <div>
                <div className="text-b1-text text-body-sm font-semibold">
                  {s.name}
                  {s.note && (
                    <span className="text-b1-muted text-caption ml-1 font-normal">{s.note}</span>
                  )}
                </div>
                <div className="text-b1-sub text-caption">{s.place}</div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </div>
);

export const WorshipTimesDesktop = ({ table }: { table: WorshipTable }) => {
  const { SUNDAY_TIMES, sundayAt, WEEKDAY_SECTIONS } = table;
  // 시각 칸은 관리자가 늘릴 수 있다 — 칸이 좁아지면(지금 6개는 1024 폭에 맞고, 그보다 많으면) 줄이지 않고 이 덩어리만 옆으로 넘긴다
  // 시각이 6개(지금)까지는 1024 폭에도 들어가게 칸을 7rem 까지 줄이고, 그보다 많아 어차피 옆으로 넘길 때는 8rem
  // (장소 «예루살렘성전 3F» 가 두 줄로 꺾이지 않는 폭)
  const colMin = SUNDAY_TIMES.length > 6 ? 8 : 7;
  const cols = { gridTemplateColumns: `repeat(${SUNDAY_TIMES.length}, minmax(${colMin}rem, 1fr))` };
  return (
    <div className="flex flex-col gap-6">
      {SUNDAY_TIMES.length > 0 && (
        <Reveal className="bg-b1-surface border-b1-border rounded-2xl border px-8 py-7">
          <SundayHeader />

          {/* 넘치면 옆으로 넘긴다(ScrollRegion). 안쪽은 칸 수만큼의 폭(선 · 구분선이 끝까지). 위 간격은 칸 바깥에 — 초점 테두리가
              «주일» 머리에 겹치지 않게 */}
          <ScrollRegion label="주일 예배 시간표" className="mt-9">
            <div
              // 넘칠 때만 칸 수만큼 넓어진다(최소 칸 colMin + 사이 1rem) — 내용 폭(w-max)이면 긴 장소 이름이 줄바꿈 없이 칸을 키운다
              style={{
                minWidth: `max(100%, calc(${SUNDAY_TIMES.length} * ${colMin}rem + ${SUNDAY_TIMES.length - 1}rem))`,
              }}
            >
              {/* 정류장 선 + 핀 */}
              <div className="relative mb-9">
                <div className="bg-b1-accent absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full" />
                <div className="relative grid gap-x-4" style={cols}>
                  {SUNDAY_TIMES.map(t => (
                    <div key={t} className="flex justify-center">
                      <TimePill time={t} genOnly={sundayAt(t).every(isGenService)} />
                    </div>
                  ))}
                </div>
              </div>

              {/* 1행 = 장년 주일 N부 전용(장년 예배가 없는 시각은 비워 둔다), 2행 이하 = 다음세대 전용. 예배가 없는 줄은 이름째 뺀다 */}
              {SUNDAY_LANES.filter(lane => SUNDAY_TIMES.some(t => sundayAt(t).some(lane.pick))).map(
                (lane, li) => (
                  <div key={lane.label} className={cn(li > 0 && 'mt-6')}>
                    <LaneLabel label={lane.label} />
                    <div className="mt-3 grid items-start gap-x-4" style={cols}>
                      {SUNDAY_TIMES.map(t => (
                        <div key={t} className="flex flex-col gap-2.5">
                          {sundayAt(t)
                            .filter(lane.pick)
                            .map(s => (
                              <ServiceCard key={s.id} service={s} />
                            ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )
              )}
            </div>
          </ScrollRegion>
        </Reveal>
      )}

      {WEEKDAY_SECTIONS.length > 0 && (
        <Reveal delay={80}>
          <WeekdayStrip sections={WEEKDAY_SECTIONS} />
        </Reveal>
      )}
    </div>
  );
};
