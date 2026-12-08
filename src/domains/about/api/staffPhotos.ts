// 섬기는 이들의 레포 사진(처음 홈페이지 «섬기는 이들» 게시판에서 옮긴 것, 2026-10-25) — DB staff_page 의 legacy 이름 → 그림.
// 관리자에서 사진을 올리면 그 사진이 먼저다. 순수 데이터.
// 이원효 · 임경일 · 최미정 · 최주찬 · 이진희 · 이명화 · 천지현 7장은 게시판에 275×350 썸네일만 있어 저해상도 그대로.
import choJunghan from '@/assets/images/staff/cho-junghan.webp';
import choiJuchan from '@/assets/images/staff/choi-juchan.webp';
import choiMijung from '@/assets/images/staff/choi-mijung.webp';
import choiWonjae from '@/assets/images/staff/choi-wonjae.webp';
import chunJihyun from '@/assets/images/staff/chun-jihyun.webp';
import jungHwakyung from '@/assets/images/staff/jung-hwakyung.webp';
import kimJunghan from '@/assets/images/staff/kim-junghan.webp';
import kimMinki from '@/assets/images/staff/kim-minki.webp';
import leeJinhee from '@/assets/images/staff/lee-jinhee.webp';
import leeMyunghwa from '@/assets/images/staff/lee-myunghwa.webp';
import leeOkgeun from '@/assets/images/staff/lee-okgeun.webp';
import leeWonhyo from '@/assets/images/staff/lee-wonhyo.webp';
import limKyungil from '@/assets/images/staff/lim-kyungil.webp';
import parkByungwook from '@/assets/images/staff/park-byungwook.webp';
import shimHeungsook from '@/assets/images/staff/shim-heungsook.webp';
import shinMija from '@/assets/images/staff/shin-mija.webp';
import yangYoungbok from '@/assets/images/staff/yang-youngbok.webp';
import type { StaticImageData } from 'next/image';

export const STAFF_LEGACY_PHOTOS: Readonly<Record<string, StaticImageData>> = {
  'cho-junghan': choJunghan,
  'choi-juchan': choiJuchan,
  'choi-mijung': choiMijung,
  'choi-wonjae': choiWonjae,
  'chun-jihyun': chunJihyun,
  'jung-hwakyung': jungHwakyung,
  'kim-junghan': kimJunghan,
  'kim-minki': kimMinki,
  'lee-jinhee': leeJinhee,
  'lee-myunghwa': leeMyunghwa,
  'lee-okgeun': leeOkgeun,
  'lee-wonhyo': leeWonhyo,
  'lim-kyungil': limKyungil,
  'park-byungwook': parkByungwook,
  'shim-heungsook': shimHeungsook,
  'shin-mija': shinMija,
  'yang-youngbok': yangYoungbok,
};
