import { describe, expect, it } from 'vitest';

import { buildAdminCsp } from './adminCsp';

describe('buildAdminCsp', () => {
  const csp = buildAdminCsp({
    supabaseUrl: 'https://x.supabase.co',
    isDev: false,
  });
  const directive = (name: string) => csp.split('; ').find(d => d.startsWith(`${name} `));

  it('스크립트 파일은 이 사이트 것만, 인라인은 허용(Next 가 화면 데이터를 싣는다 — nonce 없이, ADR 0027), eval 없음', () => {
    expect(directive('script-src')).toBe("script-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain('nonce-');
    expect(csp).not.toContain('strict-dynamic');
  });

  it('연결은 이 사이트와 Supabase 만, 그림은 거기에 유튜브 썸네일만 더', () => {
    expect(directive('connect-src')).toBe("connect-src 'self' https://x.supabase.co");
    expect(directive('img-src')).toBe(
      "img-src 'self' blob: data: https://x.supabase.co https://i.ytimg.com"
    );
  });

  it('미리보기 틀(/admin/preview)만 이 사이트가 틀 안에 넣을 수 있다 — 다른 관리자 화면은 아무도', () => {
    expect(buildAdminCsp({ supabaseUrl: undefined, isDev: false, framable: true })).toContain(
      "frame-ancestors 'self'"
    );
    expect(buildAdminCsp({ supabaseUrl: undefined, isDev: false, framable: false })).toContain(
      "frame-ancestors 'none'"
    );
  });

  it('유튜브 썸네일(i.ytimg.com)은 어느 관리자 화면에서나, 유튜브 플레이어 틀은 미리보기 틀에서만', () => {
    expect(directive('img-src')).toContain('https://i.ytimg.com');
    expect(directive('frame-src')).toBe("frame-src 'self'");
    const preview = buildAdminCsp({
      supabaseUrl: undefined,
      isDev: false,
      framable: true,
    });
    expect(preview).toContain(
      "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com https://www.google.com"
    ); // 찾아오시는 길 미리보기의 구글 지도 틀도 미리보기 틀에서만 // 홈 히어로 영상 · LP 턴테이블은 유튜브 플레이어 API(스크립트)로 튼다 — 미리보기 틀에서만 그 스크립트를 받는다
    expect(preview).toContain("script-src 'self' 'unsafe-inline' https://www.youtube.com");
    expect(directive('script-src')).not.toContain('youtube');
  });

  it('worker 는 이 사이트 파일만(PDF 쪽 그림 만들기)', () => {
    expect(directive('worker-src')).toBe("worker-src 'self' blob:");
  });

  it('다른 사이트가 틀 안에 넣지 못하고, 폼은 이 사이트로만 보낸다', () => {
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
  });

  it('한 줄이다(헤더 값)', () => {
    expect(csp).not.toMatch(/\n/);
  });

  it('개발 중에만 unsafe-eval(React 디버깅)', () => {
    expect(buildAdminCsp({ supabaseUrl: 'http://127.0.0.1:54321', isDev: true })).toContain(
      "'unsafe-eval'"
    );
    expect(csp).not.toContain('unsafe-eval');
  });

  it('Supabase 주소가 없으면 이 사이트만', () => {
    const none = buildAdminCsp({ supabaseUrl: undefined, isDev: false });
    expect(none).toContain("connect-src 'self';");
  });
});
