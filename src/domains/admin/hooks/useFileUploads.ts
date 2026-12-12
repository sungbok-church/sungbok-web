'use client';

import { createUploadList, signUpload } from '@/domains/admin/api/actions/uploadActions';
import {
  makeVariants,
  prepareImage,
} from '@/domains/admin/components/features/FileListField/prepareImage';
import { putFile } from '@/domains/admin/components/features/FileListField/putFile';
import {
  DEFAULT_IMAGE_LIMITS,
  type FileKind,
  uploadTypeOf,
  ZOOM_IMAGE_LIMITS,
} from '@/domains/admin/lib/fileUpload';
import type { ContentMenu, FileItem } from '@/domains/admin/lib/input/fileInput';
import { readSupabaseEnv } from '@/shared/api/supabase/env';
import { toast } from '@/shared/components/ui/toast';
import { useCallback, useEffect, useRef, useState } from 'react';

// 파일 올리기 통로의 화면 쪽(설계 6.8) — 고른 파일을 하나씩 차례로: 종류 확인 → (그림) 줄이기 → 올리는 자리(묶음, 처음 한 번)
// → 한 번 쓰는 주소 → Storage 로 직접 보내기(진행 표시) → 목록 끝에 붙이기. 실패한 파일은 줄에 까닭과 함께 남아
// [다시 올리기] · [빼기] 를 할 수 있다. 목록(value)은 저장할 때 서버가 새 묶음에 그대로 적는다(writeFileList).

export type UploadDeps = {
  createUploadList: typeof createUploadList;
  signUpload: typeof signUpload;
  prepareImage: typeof prepareImage;
  makeVariants: typeof makeVariants;
  putFile: (
    req: Parameters<typeof putFile>[0],
    onProgress: (fraction: number) => void
  ) => Promise<void>;
  notice: (message: string) => void;
  apiKey: string;
};

const realDeps = (): UploadDeps => ({
  createUploadList,
  signUpload,
  prepareImage,
  makeVariants,
  putFile: (req, onProgress) => putFile(req, onProgress),
  notice: title => toast.add({ type: 'info', title }),
  apiKey: readSupabaseEnv()?.publishableKey ?? '',
});

export type PendingUpload = {
  key: string;
  name: string;
  /** 0~1 */
  progress: number;
  /** 실패한 까닭(있으면 멈춘 줄) */
  error: string | null;
  /** [다시 올리기] 가 되는가 — 종류 · 개수로 거른 파일은 아니다 */
  retryable: boolean;
};

const MESSAGES = {
  unsupported: '올릴 수 없는 파일입니다.',
  unreadable: '그림을 읽지 못했습니다. 다른 파일로 올려 주세요.',
  failed: '올리지 못했습니다. 다시 올려 주세요.',
  stopped: '화면을 떠나 멈췄습니다.',
  resized: '큰 그림을 줄여서 올렸습니다.',
  max: (n: number, unit: string) => `${n}${unit}까지 올릴 수 있습니다.`,
};

class UploadError extends Error {}

export const useFileUploads = ({
  menuKey,
  kinds,
  value,
  onChange,
  max,
  unit = '개',
  variants = false,
  zoomable = false,
  deps: givenDeps,
}: {
  menuKey: ContentMenu;
  /** 받는 종류 */
  kinds: readonly FileKind[];
  value: readonly FileItem[];
  onChange: (next: FileItem[]) => void;
  /** 모두 몇 개까지 */
  max?: number;
  /** 개수 단위(«장» · «개») — 한도 알림에 쓴다 */
  unit?: string;
  /** 그림마다 폭별 파일도 만들어 올린다(홈 히어로 · 부서 · 주보 · 앨범 · 시트지 쪽 그림, 설계 6.8) */
  variants?: boolean;
  /** 확대해서 읽는 그림(주보 · 교회앨범 · 시트지 쪽) — 큰 한도(ZOOM_IMAGE_LIMITS)로 줄인다 */
  zoomable?: boolean;
  deps?: UploadDeps;
}) => {
  const [deps] = useState(() => givenDeps ?? realDeps());
  const [pending, setPending] = useState<PendingUpload[]>([]);
  // 올리는 도중에도 마지막 목록에 붙이도록 — 바깥에서 바뀌면(순서 · 빼기) 따라간다
  const items = useRef<FileItem[]>([...value]);
  useEffect(() => {
    items.current = [...value];
  }, [value]);
  const files = useRef(new Map<string, File>());
  const active = useRef(0);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const listId = useRef<Promise<string> | null>(null);
  const seq = useRef(0);
  // 바꿔 올리기(replace)마다 늘린다 — 그 전에 차례를 기다리던 · 올리던 파일의 결과는 버린다
  const gen = useRef(0);
  // 올리기가 끝날 때는 «지금의» onChange 로 붙인다 — 고를 때의 onChange 를 잡아 두면, 그사이 칸 이름이 바뀐 경우
  // (부서 담당자의 순서 바꾸기 등) 옛 칸에 쓴다
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  // 칸이 사라지면(담당자 빼기) 올리던 · 기다리던 결과를 버린다.
  // 화면이 숨겨질 때도(다른 화면으로 — Next 의 Activity) 여기를 지난다 — 올리던 줄을 [다시 올리기] 가 되는 멈춘 줄로 바꾼다.
  // 그대로 두면 돌아왔을 때 «올리는 중» 으로 멈춘 줄이 남아 저장이 영영 막혔다(2026-12-12).
  useEffect(
    () => () => {
      gen.current += 1;
      chain.current = Promise.resolve();
      active.current = 0;
      setPending(list =>
        list.some(p => p.error === null)
          ? list.map(p => (p.error === null ? { ...p, error: MESSAGES.stopped, retryable: true } : p))
          : list
      );
    },
    []
  );

  const patch = useCallback(
    (key: string, next: Partial<PendingUpload> | null) =>
      setPending(list =>
        next === null
          ? list.filter(p => p.key !== key)
          : list.map(p => (p.key === key ? { ...p, ...next } : p))
      ),
    []
  );

  const ensureList = useCallback(() => {
    // 실패하면(거절 · 던짐 모두) 비워서 다음 시도에 다시 만든다 — 실패한 약속이 남으면 다시 올리기가 영영 안 된다
    listId.current ??= deps.createUploadList(menuKey).then(
      res => {
        if (res.ok && res.data) return res.data.listId;
        listId.current = null;
        throw new UploadError(res.ok ? MESSAGES.failed : res.error.message);
      },
      () => {
        listId.current = null;
        throw new UploadError(MESSAGES.failed);
      }
    );
    return listId.current;
  }, [deps, menuKey]);

  /** 파일 한 개 — 줄였으면 true */
  const uploadOne = useCallback(
    async (key: string, file: File, g: number): Promise<boolean> => {
      const type = uploadTypeOf(file.type, file.name);
      if (!type) throw new UploadError(MESSAGES.unsupported);
      let blob: Blob = file;
      let mime = file.type;
      let size: { width: number | null; height: number | null } = { width: null, height: null };
      let resized = false;
      if (type.kind === 'IMAGE') {
        const prepared = await deps
          .prepareImage(file, undefined, zoomable ? ZOOM_IMAGE_LIMITS : DEFAULT_IMAGE_LIMITS)
          .catch(() => {
            throw new UploadError(MESSAGES.unreadable);
          });
        ({ blob, type: mime, resized } = prepared);
        size = { width: prepared.width, height: prepared.height };
      }
      // 그림을 줄이는 사이 멈췄으면(화면을 떠남 · 바꿔 올림) 보내지 않는다 — 버려질 파일을 저장소에 남기지 않게
      if (g !== gen.current) return false;
      /** 한 덩어리를 한 번 쓰는 주소로 보낸다 */
      const send = async (body: Blob, type: string, onProgress: (fraction: number) => void) => {
        const signed = await deps.signUpload({
          menuKey,
          listId: await ensureList(),
          type,
          name: file.name,
          bytes: body.size,
        });
        if (!signed.ok) throw new UploadError(signed.error.message);
        if (!signed.data) throw new UploadError(MESSAGES.failed);
        const target = signed.data;
        await deps.putFile(
          { url: target.signedUrl, body, contentType: target.contentType, apiKey: deps.apiKey },
          onProgress
        );
        return target;
      };
      // 폭별 파일이 있으면 진행 막대의 앞 절반이 원본, 뒤 절반이 폭별 파일
      const withVariants = variants && type.kind === 'IMAGE' && size.width && size.height;
      // 멈춘 뒤에도 보내던 PUT 은 끝까지 가므로 진행 표시는 지금 판일 때만(다시 올린 줄의 막대와 섞이지 않게)
      const target = await send(blob, mime, p => {
        if (g === gen.current) patch(key, { progress: withVariants ? p / 2 : p });
      });
      let ladder: [number, string][] | undefined;
      if (withVariants) {
        const made = await deps
          .makeVariants(file, {
            width: size.width as number,
            height: size.height as number,
            type: mime as 'image/webp' | 'image/jpeg',
          })
          .catch(() => {
            throw new UploadError(MESSAGES.failed);
          });
        ladder = [];
        for (const [i, v] of made.entries()) {
          if (g !== gen.current) return false;
          const sent = await send(v.blob, v.type, () => {});
          ladder.push([v.width, sent.path]);
          if (g === gen.current) patch(key, { progress: 0.5 + ((i + 1) / made.length) * 0.5 });
        }
      }
      if (g !== gen.current) return false; // 그사이 바꿔 올렸다 — 이 파일은 붙이지 않는다
      items.current = [
        ...items.current,
        {
          path: target.path,
          kind: target.kind,
          ...size,
          bytes: blob.size,
          originalName: file.name,
          alt: null,
          ...(ladder ? { variants: ladder } : {}),
        },
      ];
      onChangeRef.current(items.current);
      return resized;
    },
    [deps, ensureList, menuKey, patch, variants, zoomable]
  );

  /** 정한 파일들을 차례 뒤에 잇는다 — 다 끝나면 줄인 것이 있었는지 한 번 알린다 */
  const enqueue = useCallback(
    (keys: string[]) => {
      if (keys.length === 0) return;
      const g = gen.current;
      chain.current = chain.current.then(async () => {
        let resized = false;
        for (const key of keys) {
          if (g !== gen.current) break;
          const file = files.current.get(key);
          if (!file) continue;
          try {
            resized = (await uploadOne(key, file, g)) || resized;
            if (g !== gen.current) break;
            files.current.delete(key);
            active.current -= 1;
            patch(key, null);
          } catch (e) {
            if (g !== gen.current) break;
            active.current -= 1;
            patch(key, { error: e instanceof UploadError ? e.message : MESSAGES.failed });
          }
        }
        if (resized && g === gen.current) deps.notice(MESSAGES.resized);
      });
    },
    [deps, patch, uploadOne]
  );

  /** 고른 파일을 차례 뒤에 붙인다 — 받아들인 파일(종류 · 개수로 거르지 않은 것)을 돌려준다 */
  const add = useCallback(
    (picked: File[]): File[] => {
      const rows: PendingUpload[] = [];
      const accepted: string[] = [];
      const acceptedFiles: File[] = [];
      for (const file of picked) {
        seq.current += 1;
        const key = `u${seq.current}`;
        // 종류 · 개수는 고르는 자리에서 거른다(거른 파일은 개수에 넣지 않는다)
        const type = uploadTypeOf(file.type, file.name);
        const error =
          !type || !kinds.includes(type.kind)
            ? MESSAGES.unsupported
            : max !== undefined && items.current.length + active.current >= max
              ? MESSAGES.max(max, unit)
              : null;
        rows.push({ key, name: file.name, progress: 0, error, retryable: !error });
        if (error) continue;
        files.current.set(key, file);
        active.current += 1;
        accepted.push(key);
        acceptedFiles.push(file);
      }
      setPending(list => [...list, ...rows]);
      enqueue(accepted);
      return acceptedFiles;
    },
    [enqueue, kinds, max, unit]
  );

  /**
   * 있던 목록 · 기다리던 파일을 그 자리에서 비우고 새 파일로 올린다(원본 PDF 를 바꿔 쪽 그림을 다시 만들 때).
   * 목록을 바깥에서 비우면 다음 그리기까지 한도를 지우기 전 개수로 세므로 여기서 함께 비운다.
   */
  const replace = useCallback(
    (picked: File[]): File[] => {
      gen.current += 1;
      files.current.clear();
      active.current = 0;
      items.current = [];
      setPending([]);
      onChange([]);
      return add(picked);
    },
    [add, onChange]
  );

  const retry = useCallback(
    (key: string) => {
      if (!files.current.has(key)) return;
      active.current += 1;
      patch(key, { error: null, progress: 0 });
      enqueue([key]);
    },
    [enqueue, patch]
  );

  const dismiss = useCallback(
    (key: string) => {
      files.current.delete(key);
      patch(key, null);
    },
    [patch]
  );

  return { pending, busy: pending.some(p => !p.error), add, replace, retry, dismiss };
};
