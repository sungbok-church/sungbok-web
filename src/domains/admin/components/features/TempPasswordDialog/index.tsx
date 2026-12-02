'use client';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { CheckIcon, CopyIcon } from 'lucide-react';
import { useState } from 'react';

interface Props {
  /** 보여 줄 임시 비밀번호(없으면 닫혀 있다) */
  password: string | null;
  email: string;
  /** [확인했습니다] — 상세로 가는 등 */
  onClose: () => void;
  /** 있으면 [계속 등록] 도 보인다(등록 화면) */
  onContinue?: () => void;
}

/**
 * 임시 비밀번호를 한 번만 보여 준다(설계 11-1 — 권한 있는 사람이 직접 전달한다). 어디에도 저장하지 않으므로
 * 이 창을 닫으면 다시 볼 수 없다. 받은 사람은 첫 로그인 때 새 비밀번호를 정한다.
 */
export const TempPasswordDialog = ({ password, email, onClose, onContinue }: Props) => {
  // 복사한 비밀번호 — 다음 비밀번호(계속 등록 · 다시 초기화)가 뜨면 «복사했습니다» 가 저절로 풀린다. 참 · 거짓으로 두면
  // [계속 등록] · [상세로] 로 닫았을 때 남아, 새 비밀번호를 복사하지 않았는데 «복사했습니다» 로 보인다(클립보드엔 앞 사람 것)
  const [copiedFor, setCopiedFor] = useState<string | null>(null);
  const copied = password !== null && copiedFor === password;
  const copy = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopiedFor(password);
    } catch {
      setCopiedFor(null);
    }
  };

  return (
    <Dialog
      open={password !== null}
      onOpenChange={open => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>임시 비밀번호</DialogTitle>
          <DialogDescription>
            {email} 에게 직접 전달해 주세요. 이 창을 닫으면 다시 볼 수 없습니다. 받은 사람은 처음
            로그인할 때 새 비밀번호를 정합니다.
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <Input readOnly value={password ?? ''} aria-label="임시 비밀번호" className="font-mono" />
          <Button variant="outline" onClick={copy}>
            {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
            {copied ? '복사했습니다' : '복사'}
          </Button>
        </div>
        <DialogFooter>
          {onContinue && (
            <Button variant="outline" onClick={onContinue}>
              계속 등록
            </Button>
          )}
          <Button onClick={onClose}>{onContinue ? '상세로' : '확인했습니다'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
