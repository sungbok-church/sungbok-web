import { afterEach, describe, expect, it, vi } from 'vitest';

import { sendMail } from './mail.server';

vi.mock('server-only', () => ({}));

afterEach(() => vi.unstubAllEnvs());

describe('sendMail — 메일 보내기는 한곳(설계 12절 1번, Resend)', () => {
  it('키 · 보내는 주소가 없으면 보내지 않는다(아직 DNS 인증 전)', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    const fetcher = vi.fn();
    expect(await sendMail({ to: ['a@x.kr'], subject: 's', text: 't' }, fetcher)).toEqual({
      sent: false,
      reason: 'not-configured',
    });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('받는 사람이 없으면 보내지 않는다', async () => {
    vi.stubEnv('RESEND_API_KEY', 'k');
    vi.stubEnv('MAIL_FROM', '성복교회 <noreply@sungbok.or.kr>');
    expect(await sendMail({ to: [], subject: 's', text: 't' }, vi.fn())).toEqual({
      sent: false,
      reason: 'no-recipients',
    });
  });
  it('Resend 로 받는 사람마다 따로 보낸다(한 번에 묶어서) — 받는 사람 칸에 본인만, 보내는 주소로는 보내지 않는다', async () => {
    vi.stubEnv('RESEND_API_KEY', 'k');
    vi.stubEnv('MAIL_FROM', '성복교회 <noreply@sungbok.or.kr>');
    const fetcher = vi.fn(async () => new Response('{"data":[]}', { status: 200 }));
    expect(
      await sendMail({ to: ['a@x.kr', 'b@x.kr'], subject: '새 접수', text: '1건' }, fetcher)
    ).toEqual({ sent: true, count: 2 });
    expect(fetcher).toHaveBeenCalledWith('https://api.resend.com/emails/batch', {
      method: 'POST',
      signal: expect.any(AbortSignal),
      headers: { Authorization: 'Bearer k', 'Content-Type': 'application/json' },
      body: JSON.stringify([
        {
          from: '성복교회 <noreply@sungbok.or.kr>',
          to: ['a@x.kr'],
          subject: '새 접수',
          text: '1건',
        },
        {
          from: '성복교회 <noreply@sungbok.or.kr>',
          to: ['b@x.kr'],
          subject: '새 접수',
          text: '1건',
        },
      ]),
    });
  });
  it('같은 주소는 한 번만 보낸다(대소문자 · 앞뒤 공백 무시)', async () => {
    vi.stubEnv('RESEND_API_KEY', 'k');
    vi.stubEnv('MAIL_FROM', 'x@y.kr');
    const fetcher = vi.fn(async () => new Response('{}', { status: 200 }));
    expect(
      await sendMail({ to: ['a@x.kr', ' A@X.kr ', 'b@x.kr'], subject: 's', text: 't' }, fetcher)
    ).toEqual({ sent: true, count: 2 });
    const [, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.map((m: { to: string[] }) => m.to[0])).toEqual(['a@x.kr', 'b@x.kr']);
  });
  it('빈 주소 · 공백뿐인 주소는 빼고, 남는 게 없으면 받는 사람 없음', async () => {
    vi.stubEnv('RESEND_API_KEY', 'k');
    vi.stubEnv('MAIL_FROM', 'x@y.kr');
    const fetcher = vi.fn();
    expect(await sendMail({ to: ['', '  '], subject: 's', text: 't' }, fetcher)).toEqual({
      sent: false,
      reason: 'no-recipients',
    });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('실패해도 던지지 않는다', async () => {
    vi.stubEnv('RESEND_API_KEY', 'k');
    vi.stubEnv('MAIL_FROM', 'x@y.kr');
    const fetcher = vi.fn(async () => new Response('bad', { status: 422 }));
    expect(await sendMail({ to: ['a@x.kr'], subject: 's', text: 't' }, fetcher)).toEqual({
      sent: false,
      reason: 'failed',
    });
  });
});
