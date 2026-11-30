'use client';

// 시안 — «예배 시간표» 관리 화면(모든 안 공통). 장년 · 다음세대 예배를 한곳에서 고친다. 홈 예배 시간표와 각 부서 페이지가
// 이 값을 읽는다. 다음세대 줄은 그 부서 담당자도 자기 부서 화면에서 고칠 수 있다(부서 범위 권한). 저장하지 않는다.
import { PageHeader } from '@/domains/admin/components/features/PageHeader';
import { Alert, AlertDescription } from '@/shared/components/ui/alert';
import { Button } from '@/shared/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';
import { InfoIcon } from 'lucide-react';

import { WORSHIP_SCHEDULE } from './data';
import { WorshipRows } from './Fields';

export const WorshipSchedule = () => (
  <>
    <PageHeader
      title="예배 시간표"
      actions={
        <>
          <Button variant="ghost">취소</Button>
          <Button>저장</Button>
        </>
      }
    />
    <Alert>
      <InfoIcon />
      <AlertDescription>
        홈 «예배 시간표»와 다음세대 부서 페이지가 이 값을 씁니다. 요일마다 시간 순으로 저절로
        놓입니다. 담당 부서가 있는 줄은 그 부서 담당자도 부서 화면에서 고칠 수 있습니다.
      </AlertDescription>
    </Alert>
    {WORSHIP_SCHEDULE.map(g => (
      <Card key={g.label}>
        <CardHeader>
          <CardTitle>{g.label}</CardTitle>
          <CardDescription>{g.rows.length}개</CardDescription>
        </CardHeader>
        <CardContent>
          <WorshipRows idPrefix={`w-${g.label}`} rows={g.rows} showName />
        </CardContent>
      </Card>
    ))}
  </>
);
