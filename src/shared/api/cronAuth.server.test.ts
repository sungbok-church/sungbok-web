import { afterEach, describe, expect, it, vi } from 'vitest';
import { cronAuthorized } from './cronAuth.server';

afterEach(() => vi.unstubAllEnvs());

describe('cronAuthorized', () => {
  it('Vercel Cron 이 붙이는 «Bearer 비밀값» 이 맞을 때만 참', () => {
    vi.stubEnv('CRON_SECRET', 's3cret-value');
    expect(cronAuthorized('Bearer s3cret-value')).toBe(true);
    expect(cronAuthorized(' Bearer s3cret-value ')).toBe(true);
    expect(cronAuthorized(null)).toBe(false);
    expect(cronAuthorized('Bearer wrong')).toBe(false);
    // 길이가 같은 틀린 값 — 고정 시간 비교까지 가서 막힌다
    expect(cronAuthorized('Bearer s3cret-valuX')).toBe(false);
  });

  it('비밀값이 설정되지 않았으면 누구도 통과하지 못한다', () => {
    vi.stubEnv('CRON_SECRET', '');
    expect(cronAuthorized('Bearer ')).toBe(false);
    expect(cronAuthorized('Bearer undefined')).toBe(false);
  });
});
