// 영상 한 편 페이지(`…/[videoId]/page.tsx`)의 메타데이터 — 서버 전용. 예배·주일광고·성복의 뜰 페이지가 같이 쓴다.

import 'server-only'; // 화면(클라이언트) 코드가 가져다 쓰면 빌드가 실패한다 — 키·쿼터는 서버에만

import type { Metadata } from 'next';

import { DEFAULT_OG_IMAGE, pageMetadata, sermonDescription } from '@/shared/lib/seo';

import { sermonPath, type VideoPage } from '../config/worshipPages';
import type { Sermon } from './worshipVideo.types';
import { fetchSermonLibrary } from './worshipVideo.server';

/** 목록에서 그 영상 — 목록에 없거나 못 받았으면 undefined(제목 때문에 페이지가 실패하지 않게 던지지 않는다) */
const findVideo = async (page: VideoPage, videoId: string): Promise<Sermon | undefined> => {
  try {
    return (await fetchSermonLibrary(page)).find(s => s.id === videoId);
  } catch {
    return undefined;
  }
};

/**
 * 제목(«영상 제목 | 페이지 이름 | 성복교회») · 설명(날짜 · 설교자 · 본문) · 대표 주소 · 미리보기(영상 포스터 — 유튜브가 가진 가장 큰 썸네일).
 * 목록에 없으면 페이지 이름 · 사이트 설명 · 기본 그림.
 */
export const videoPageMetadata = async (
  page: VideoPage,
  videoId: string,
  pageLabel: string
): Promise<Metadata> => {
  const path = sermonPath(page, videoId);
  const fallback = `${pageLabel} | 성복교회`;
  const video = await findVideo(page, videoId);
  if (!video) return pageMetadata({ title: fallback, path });
  return pageMetadata({
    title: `${video.title} | ${fallback}`,
    description: sermonDescription(video, pageLabel),
    path,
    image: video.poster ? { url: video.poster, alt: video.title } : DEFAULT_OG_IMAGE,
    type: 'video.other',
  });
};
