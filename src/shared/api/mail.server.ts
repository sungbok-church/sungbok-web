import 'server-only';

// 메일 보내기(설계 12절 1번) — 보내는 코드는 여기 한곳이라 발송 수단을 바꿀 때 이 파일만 고친다. 지금은 Resend(HTTP API).
// RESEND_API_KEY · MAIL_FROM 이 없으면 보내지 않는다(키는 2026-12-11 교회 Resend 계정 · sungbok.or.kr 인증으로 넣었다).
// 실패해도 던지지 않는다(메일은 알림일 뿐 — 접수 같은 본 작업은 이미 끝났다).
// 받는 사람마다 따로 한 통씩, 한 번의 요청으로 묶어 보낸다(Resend batch) — 받는 사람 칸엔 본인만 있어 서로 주소가
// 보이지 않고, 예전처럼 보내는 주소(받는 메일함 없음)를 받는 사람 칸에 넣지 않아 매번 반송이 나지 않는다.
// batch 는 한 번에 100통까지(넘으면 묶음 전체가 422 로 거절 → failed · [mail] 로그) — 받는 사람은 알림을 켠
// 새가족 조회 권한자뿐이라 닿지 않는다. 주소 하나가 형식 오류여도 묶음 전체가 거절된다(받을 주소는 DB 가 검사한다).

type Mail = { to: readonly string[]; subject: string; text: string };
type Sent =
  | { sent: true; count: number }
  | { sent: false; reason: 'not-configured' | 'no-recipients' | 'failed' };

export const sendMail = async (mail: Mail, fetcher: typeof fetch = fetch): Promise<Sent> => {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim();
  if (!key || !from) return { sent: false, reason: 'not-configured' };
  // 같은 주소는 한 번만(대소문자 · 앞뒤 공백 무시) — 두 사람이 같은 받을 주소를 적어도 한 통
  const seen = new Set<string>();
  const to = mail.to
    .map(address => address.trim())
    .filter(address => {
      const k = address.toLowerCase();
      if (!address || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  if (to.length === 0) return { sent: false, reason: 'no-recipients' };
  try {
    const res = await fetcher('https://api.resend.com/emails/batch', {
      method: 'POST',
      // 메일 서비스가 늦어도 오래 붙잡지 않는다
      signal: AbortSignal.timeout(5000),
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(
        to.map(address => ({ from, to: [address], subject: mail.subject, text: mail.text }))
      ),
    });
    if (res.ok) return { sent: true, count: to.length };
    console.error('[mail]', res.status, await res.text().catch(() => ''));
  } catch (error) {
    console.error('[mail]', error);
  }
  return { sent: false, reason: 'failed' };
};
