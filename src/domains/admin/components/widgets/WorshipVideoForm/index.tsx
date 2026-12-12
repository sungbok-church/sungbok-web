'use client';

import {
  previewPlaylist,
  saveVideoCategories,
} from '@/domains/admin/api/actions/worshipVideoActions';
import type {
  ChannelPlaylist,
  PreviewVideo,
  VideoSection,
} from '@/domains/admin/api/server/worshipVideos.server';
import { DraftNotice, FormActions } from '@/domains/admin/components/features/AdminForm';
import { CategoryPreview } from '@/domains/admin/components/features/CategoryPreview';
import { PlaylistPicker } from '@/domains/admin/components/features/PlaylistPicker';
import { PreviewDialog } from '@/domains/admin/components/features/PreviewDialog';
import {
  SortableArea,
  SortableItem,
  SortHandle,
} from '@/domains/admin/components/features/SortableArea';
import { useAdminNavigate } from '@/domains/admin/hooks/useAdminNavigate';
import {
  useFormDraft,
  useSaveShortcut,
  useUnsavedGuard,
} from '@/domains/admin/hooks/useFormGuards';
import { inCategory } from '@/domains/admin/lib/categoryVideos';
import {
  MAX_CATEGORY_NAME,
  MAX_CATEGORY_PLAYLISTS,
  MAX_VIDEO_CATEGORIES,
} from '@/domains/admin/lib/input/videoCategoriesInput';
import { notifyResult } from '@/domains/admin/lib/notify';
import type { PreviewPayload } from '@/domains/admin/lib/preview';
import type { VideoRow } from '@/domains/worship-video/api/videoRows';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/components/ui/alert-dialog';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/shared/components/ui/field';
import { Input } from '@/shared/components/ui/input';
import { Separator } from '@/shared/components/ui/separator';
import { toast } from '@/shared/components/ui/toast';
import { useOnHide } from '@/shared/lib/hooks/useOnHide';
import { cn } from '@/shared/lib/utils';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  EllipsisIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import { useLayoutEffect, useRef, useState, useTransition } from 'react';

/** 화면의 카테고리 한 줄 — key 는 줄을 가르는 값(있던 것은 id, 새것은 임시 값) */
type Row = { key: string; id: string | null; name: string; playlists: string[] };

const toRows = (s: VideoSection): Row[] => s.categories.map(c => ({ key: c.id, ...c }));
const moved = <T,>(list: readonly T[], from: number, to: number) => {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

/** 줄 안 단추의 id — 줄을 옮기거나 지운 뒤 포커스를 옮길 곳(키보드 · 낭독기가 화면 맨 위로 빠지지 않게) */
const fid = (key: string, what: string) => `wv-${key}-${what}`;
const ADD_CATEGORY_ID = 'wv-add-category';

/**
 * 예배 영상 › 분류 › 수정(ADR 0034) — 왼쪽 미리보기, 오른쪽 카테고리(더하기 · 이름 · 순서 · 재생목록 · 지우기), 아래 [취소]
 * [미리보기] [저장]. [저장] 을 눌러야 홈페이지에 반영된다. 바꾼 채 나가면 묻고, 쓰던 내용은 임시 보관, Ctrl/⌘+S 로 저장.
 * 유튜브는 재생목록을 넣을 때(미리보기 1단위)와 저장 뒤 받기만 쓴다.
 */
export const WorshipVideoForm = ({
  section,
  rows,
  channel,
  userId,
}: {
  section: VideoSection;
  rows: PreviewVideo[];
  channel: ChannelPlaylist[];
  userId: string;
}) => {
  const navigate = useAdminNavigate();
  const detailHref = `/admin/worship-videos/${section.slug}`;
  const byId = new Map(channel.map(c => [c.id, c]));
  const [base] = useState(() => toRows(section));
  const [cats, setCats] = useState(base);
  const [liveRows, setLiveRows] = useState(rows);
  // 저장 전에 넣은 재생목록의 영상(받은 값 그대로) — [미리보기] 가 공개 화면으로 그릴 때 받아 둔 영상에 더한다
  const [extra, setExtra] = useState<VideoRow[]>([]);
  // 영상을 받고 있는 카테고리(재생목록을 넣은 곳)
  const [loadingKeys, setLoadingKeys] = useState<string[]>([]);
  const loading = loadingKeys.length;
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ key: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);
  // 지우기 창의 대상 — 닫히는 동안에도 이름이 보이게 마지막 대상을 남겨 둔다
  const [lastDeleting, setLastDeleting] = useState<Row | null>(null);
  // 다른 화면으로 가면(Next 가 숨겨 둔다) 지우기 창을 닫는다 — 줄 안에서 쓰던 «추가» · «이름 바꾸기» 는 쓰던 내용이라 둔다
  const round = useOnHide(() => setDeleting(null));
  const [pending, startTransition] = useTransition();

  // 줄을 옮기거나 지운 뒤 포커스를 옮길 단추(id) · 알림(낭독기) — 그린 뒤에 옮긴다(DepartmentForm 과 같다)
  const focusNext = useRef<string | null>(null);
  const deleteFocus = useRef<HTMLElement | null>(null);
  const [note, setNote] = useState({ text: '', seq: 0 });
  const announce = (text: string) => setNote(n => ({ text, seq: n.seq + 1 }));
  useLayoutEffect(() => {
    const id = focusNext.current;
    if (!id) return;
    focusNext.current = null;
    document.getElementById(id)?.focus();
  });

  const strip = (list: readonly Row[]) =>
    list.map(({ id, name, playlists }) => ({ id, name, playlists }));
  const dirty = JSON.stringify(strip(cats)) !== JSON.stringify(strip(base));
  useUnsavedGuard(dirty && !pending);

  // 쓰던 내용 임시 보관 — 연 때의 모양(seen)과 함께. 그사이 다른 사람이 저장했으면 불러오지 않는다(덮어쓰지 않게)
  const draft = useFormDraft({
    userId,
    formKey: `worship-videos:${section.id}`,
    values: { seen: section.categories, categories: cats },
    dirty,
    enabled: true,
  });

  const save = () => {
    if (!dirty || pending) return;
    startTransition(async () => {
      const result = await saveVideoCategories({
        menuId: section.id,
        seen: section.categories,
        categories: strip(cats),
      });
      notifyResult(result);
      if (result.ok) {
        draft.clear();
        navigate(detailHref);
      }
    });
  };
  useSaveShortcut(save);

  // 이름 검사 — 비었거나 길거나 다른 카테고리와 겹치면 문장
  const nameError = (name: string, exceptKey: string | null) => {
    const n = name.trim();
    if (!n) return '이름을 넣어 주세요.';
    if (n.length > MAX_CATEGORY_NAME) return `${MAX_CATEGORY_NAME}자까지입니다.`;
    if (cats.some(c => c.key !== exceptKey && c.name === n))
      return '같은 이름의 카테고리가 있습니다.';
    return null;
  };
  const patch = (key: string, p: Partial<Row>) =>
    setCats(list => list.map(c => (c.key === key ? { ...c, ...p } : c)));
  const countOf = (c: Row) => liveRows.filter(r => inCategory(r, c)).length;

  const move = (from: number, to: number) => {
    if (to < 0 || to >= cats.length) return;
    const c = cats[from];
    // 끝에 닿아 그 방향 단추가 꺼지면 반대 단추로
    const dir = to < from ? (to === 0 ? 'down' : 'up') : to === cats.length - 1 ? 'up' : 'down';
    focusNext.current = fid(c.key, dir);
    setCats(list => moved(list, from, to));
    announce(`${c.name}을(를) ${to + 1}번째로 옮겼습니다.`);
  };
  const addCategory = () => {
    if (adding === null || nameError(adding, null)) return;
    const key = `new-${crypto.randomUUID()}`;
    setCats(list => [...list, { key, id: null, name: adding.trim(), playlists: [] }]);
    setAdding(null);
    setOpenKey(key);
    focusNext.current = fid(key, 'add-playlist');
  };
  const cancelAdding = () => {
    setAdding(null);
    focusNext.current = ADD_CATEGORY_ID;
  };
  const closeRename = (key: string) => {
    setRenaming(null);
    focusNext.current = fid(key, 'toggle');
  };
  const removePlaylist = (c: Row, id: string) => {
    const i = c.playlists.indexOf(id);
    const next = c.playlists[i + 1] ?? c.playlists[i - 1];
    focusNext.current = next ? fid(c.key, `remove-${next}`) : fid(c.key, 'add-playlist');
    patch(c.key, { playlists: c.playlists.filter(x => x !== id) });
    announce(`${byId.get(id)?.title ?? '재생목록'}을(를) 뺐습니다.`);
  };
  const addPlaylist = async (key: string, id: string) => {
    patch(key, { playlists: [...(cats.find(c => c.key === key)?.playlists ?? []), id] });
    if (liveRows.some(r => r.playlist_ids.includes(id))) return;
    setLoadingKeys(list => [...list, key]);
    announce('불러오는 중…');
    // 액션 호출이 실패해도(연결 끊김 · 배포 직후) 받는 중 표시를 거둔다 — 남으면 [저장] · [미리보기] 가 막힌다
    let got: VideoRow[] = [];
    try {
      got = await previewPlaylist(id);
    } catch {
      got = [];
    } finally {
      setLoadingKeys(list => {
        const i = list.indexOf(key);
        return list.filter((_, j) => j !== i);
      });
    }
    announce(`영상 ${got.length}편을 불러왔습니다.`);
    setExtra(prev => [...prev, ...got]);
    setLiveRows(prev => {
      const have = new Map(prev.map(r => [r.video_id, r]));
      const next = prev.map(r => {
        const hit = got.find(g => g.video_id === r.video_id);
        return hit ? { ...r, playlist_ids: [...new Set([...r.playlist_ids, id])] } : r;
      });
      return [...next, ...got.filter(g => !have.has(g.video_id))];
    });
  };

  const renameError = renaming && nameError(renaming.name, renaming.key);
  const renameForm = (c: Row) => (
    <form
      className="flex flex-1 flex-col gap-1 px-1"
      onSubmit={e => {
        e.preventDefault();
        if (!renaming || renameError) return;
        patch(c.key, { name: renaming.name.trim() });
        closeRename(c.key);
      }}
    >
      <Field data-invalid={(!!renameError && !!renaming?.name.trim()) || undefined}>
        <div className="flex items-center gap-1.5">
          <Input
            autoFocus
            onFocus={e => e.currentTarget.select()}
            aria-label="카테고리 이름"
            aria-invalid={!!renameError || undefined}
            value={renaming?.name ?? ''}
            maxLength={MAX_CATEGORY_NAME}
            onChange={e => setRenaming({ key: c.key, name: e.target.value })}
            onKeyDown={e => e.key === 'Escape' && closeRename(c.key)}
          />
          <Button type="button" variant="ghost" size="sm" onClick={() => closeRename(c.key)}>
            취소
          </Button>
          <Button type="submit" size="sm" disabled={!!renameError}>
            확인
          </Button>
        </div>
        {renameError && renaming?.name.trim() && <FieldError>{renameError}</FieldError>}
      </Field>
    </form>
  );

  const body = (c: Row) => (
    <>
      <Separator />
      <div className="flex flex-col gap-2 p-3">
        {c.playlists.map(id => {
          const p = byId.get(id);
          const title = p?.title ?? '재생목록';
          return (
            <div key={id} className="flex items-center gap-3 rounded-lg border p-2">
              {p?.thumbnail && (
                // eslint-disable-next-line @next/next/no-img-element -- 유튜브가 주는 썸네일 그대로(ADR 0013)
                <img src={p.thumbnail} alt="" className="aspect-video w-14 rounded object-cover" />
              )}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{title}</span>
                {p && <span className="text-muted-foreground text-xs">영상 {p.count}편</span>}
              </span>
              <Button
                id={fid(c.key, `remove-${id}`)}
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`${title} 빼기`}
                disabled={pending}
                onClick={() => removePlaylist(c, id)}
              >
                <XIcon />
              </Button>
            </div>
          );
        })}
        {c.playlists.length < MAX_CATEGORY_PLAYLISTS && (
          <div className="self-start">
            <PlaylistPicker
              id={fid(c.key, 'add-playlist')}
              channel={channel}
              exclude={c.playlists}
              disabled={pending}
              onPick={p => void addPlaylist(c.key, p.id)}
            />
          </div>
        )}
        {loadingKeys.includes(c.key) && (
          <p className="text-muted-foreground text-sm">불러오는 중…</p>
        )}
      </div>
    </>
  );

  // [미리보기] — 공개 «설교 목록» 그대로(받아 둔 영상은 틀이 읽는다)
  const payload: PreviewPayload = {
    menu: 'worship-videos',
    values: {
      page: section.slug,
      categories: cats.map(c => ({ name: c.name, playlistIds: c.playlists })),
      extra,
    },
  };

  const addError = adding !== null && adding.trim() ? nameError(adding, null) : null;

  return (
    <div className="flex flex-col gap-6">
      {draft.available && (
        <DraftNotice
          onDiscard={draft.discard}
          onRestore={() =>
            draft.restore(saved => {
              if (JSON.stringify(saved.seen) !== JSON.stringify(section.categories)) {
                toast.add({
                  type: 'warning',
                  title: '그사이 다른 사람이 저장해 지금 값으로 두었습니다.',
                });
                return;
              }
              setCats(saved.categories);
            })
          }
        />
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Card className="order-last min-w-0 lg:order-none">
          <CardHeader>
            <CardTitle>미리보기</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryPreview
              marker
              categories={cats}
              rows={liveRows}
              selected={openKey}
              onSelect={setOpenKey}
            />
          </CardContent>
        </Card>

        <Card className="lg:sticky lg:top-20">
          <CardHeader>
            <CardTitle>카테고리</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <p aria-live="polite" className="sr-only">
              <span key={note.seq}>{note.text}</span>
            </p>
            <SortableArea
              ids={cats.map(c => c.key)}
              nameOf={key => cats.find(c => c.key === key)?.name || '카테고리'}
              onMove={(from, to) => setCats(list => moved(list, from, to))}
              disabled={pending}
            >
              <ol className="m-0 flex list-none flex-col gap-2 p-0">
                {cats.map((c, i) => {
                  const open = c.key === openKey;
                  return (
                    <SortableItem
                      key={c.key}
                      id={c.key}
                      className={cn('bg-card rounded-lg border', open && 'border-primary')}
                    >
                      <div className="flex items-center gap-1 p-1.5">
                        <SortHandle label={`${c.name} 순서 옮기기`} />
                        <Button
                          id={fid(c.key, 'up')}
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`${c.name} 위로`}
                          disabled={i === 0 || pending}
                          onClick={() => move(i, i - 1)}
                        >
                          <ArrowUpIcon />
                        </Button>
                        <Button
                          id={fid(c.key, 'down')}
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`${c.name} 아래로`}
                          disabled={i === cats.length - 1 || pending}
                          onClick={() => move(i, i + 1)}
                        >
                          <ArrowDownIcon />
                        </Button>
                        {renaming?.key === c.key ? (
                          renameForm(c)
                        ) : (
                          <>
                            <button
                              id={fid(c.key, 'toggle')}
                              type="button"
                              aria-expanded={open}
                              onClick={() => setOpenKey(open ? null : c.key)}
                              className="hover:bg-muted flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left"
                            >
                              <span className="flex min-w-0 flex-1 flex-col">
                                <span className="truncate font-medium">{c.name}</span>
                                <span className="text-muted-foreground text-xs">
                                  {c.playlists.length === 0
                                    ? '재생목록 없음'
                                    : `재생목록 ${c.playlists.length}개 · 영상 ${countOf(c)}편`}
                                </span>
                              </span>
                              {open ? (
                                <ChevronDownIcon aria-hidden className="text-muted-foreground" />
                              ) : (
                                <ChevronRightIcon aria-hidden className="text-muted-foreground" />
                              )}
                            </button>
                            <DropdownMenu modal={false}>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    id={fid(c.key, 'menu')}
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`${c.name} 작업`}
                                    disabled={pending}
                                  />
                                }
                              >
                                <EllipsisIcon />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuGroup>
                                  <DropdownMenuLabel>작업</DropdownMenuLabel>
                                </DropdownMenuGroup>
                                <DropdownMenuGroup>
                                  <DropdownMenuItem
                                    onClick={() => setRenaming({ key: c.key, name: c.name })}
                                  >
                                    <PencilIcon aria-hidden />
                                    이름 바꾸기
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    variant="destructive"
                                    onClick={() => {
                                      setDeleting(c);
                                      setLastDeleting(c);
                                    }}
                                  >
                                    <Trash2Icon aria-hidden />
                                    삭제
                                  </DropdownMenuItem>
                                </DropdownMenuGroup>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </>
                        )}
                      </div>
                      {open && body(c)}
                    </SortableItem>
                  );
                })}
              </ol>
            </SortableArea>
            {adding !== null ? (
              <form
                className="flex flex-col gap-2 rounded-lg border p-3"
                onSubmit={e => {
                  e.preventDefault();
                  addCategory();
                }}
              >
                <FieldGroup>
                  <Field data-invalid={!!addError || undefined}>
                    <FieldLabel htmlFor="new-category">이름</FieldLabel>
                    <Input
                      id="new-category"
                      autoFocus
                      value={adding}
                      maxLength={MAX_CATEGORY_NAME}
                      placeholder="예: 새벽예배"
                      aria-invalid={!!addError || undefined}
                      onChange={e => setAdding(e.target.value)}
                      onKeyDown={e => e.key === 'Escape' && cancelAdding()}
                    />
                    {addError && <FieldError>{addError}</FieldError>}
                  </Field>
                </FieldGroup>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" onClick={cancelAdding}>
                    취소
                  </Button>
                  <Button type="submit" disabled={!!nameError(adding, null)}>
                    확인
                  </Button>
                </div>
              </form>
            ) : (
              cats.length < MAX_VIDEO_CATEGORIES && (
                <Button
                  id={ADD_CATEGORY_ID}
                  type="button"
                  variant="outline"
                  className="self-start"
                  disabled={pending}
                  onClick={() => setAdding('')}
                >
                  <PlusIcon data-icon="inline-start" />
                  카테고리 더하기
                </Button>
              )
            )}
          </CardContent>
        </Card>
      </div>

      <FormActions
        submitting={pending}
        canSubmit={dirty && loading === 0}
        cancelHref={detailHref}
        extra={<PreviewDialog payload={payload} disabled={loading > 0} />}
        onSubmitClick={save}
      />

      <AlertDialog key={round} open={deleting !== null} onOpenChange={o => !o && setDeleting(null)}>
        {/* 닫히면 지운 줄의 이웃(없으면 [카테고리 더하기])으로 — 누른 «⋯» 는 줄과 함께 사라진다 */}
        <AlertDialogContent finalFocus={deleteFocus}>
          <AlertDialogHeader>
            <AlertDialogTitle>«{lastDeleting?.name}» 카테고리를 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription>안의 영상도 함께 삭제됩니다.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (!deleting) return;
                const i = cats.findIndex(c => c.key === deleting.key);
                const near = cats[i + 1] ?? cats[i - 1];
                deleteFocus.current = document.getElementById(
                  near ? fid(near.key, 'toggle') : ADD_CATEGORY_ID
                );
                setCats(list => list.filter(c => c.key !== deleting.key));
                if (deleting.key === openKey) setOpenKey(null);
                setDeleting(null);
                announce(`${deleting.name}을(를) 삭제했습니다.`);
              }}
            >
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
