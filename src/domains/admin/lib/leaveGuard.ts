// 저장하지 않은 폼이 있는 동안 관리자 화면 안의 이동(링크 · [취소] · ⌘K · 로그아웃)을 한 번 묻는다(2026-12-02 사용자 결정).
// 창을 닫거나 새로고침할 때는 브라우저가 묻는다(useUnsavedGuard 의 beforeunload) — 이것은 화면 안에서 옮길 때.
// 폼은 바뀐 것이 있는 동안 holdLeave 로 잡고, 이동하는 쪽은 guardLeave 로 간다. 묻는 창(LeaveGuardDialog)은 관리자 틀에 하나.
// 저장에 성공해 프로그램이 옮기는 이동(useAdminNavigate)은 묻지 않는다 — 저장했으니 잃을 것이 없다.

const holds = new Set<symbol>();
let pending: (() => void) | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

/** 바뀐 것이 있는 폼이 잡는다 — 돌려준 함수로 놓는다(여러 번 불러도 자기 것만 놓는다) */
export const holdLeave = () => {
  const token = Symbol('leave');
  holds.add(token);
  return () => {
    holds.delete(token);
  };
};

export const leaveHeld = () => holds.size > 0;

/** 옮긴다 — 잡은 폼이 없으면 바로, 있으면 묻는 창을 열고 [나가기] 를 고르면 그때 */
export const guardLeave = (go: () => void) => {
  if (!leaveHeld()) {
    go();
    return;
  }
  pending = go;
  emit();
};

/** 묻는 중인 이동(없으면 null) — 묻는 창이 열려 있을지 */
export const pendingLeave = () => pending;

/** 묻는 창의 답 — true 면 옮기고, false 면 머문다 */
export const resolveLeave = (leave: boolean) => {
  const go = pending;
  if (go === null) return;
  pending = null;
  emit();
  if (leave) go();
};

export const subscribeLeave = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

// 일부러 페이지를 떠난다(로그아웃 · 비밀번호를 바꾼 뒤 — authRedirect.reloadTo). 이미 묻고 지나왔거나 잃을 것이 없으니
// 브라우저의 «사이트에서 나가시겠습니까?»(useUnsavedGuard 의 beforeunload)를 띄우지 않는다. 거기서 [머무르기] 를 고르면
// 로그아웃한 채 화면만 남는다. 페이지를 새로 받으면 모듈이 처음부터 다시 읽혀 저절로 풀린다.
let unloading = false;
export const allowUnload = () => {
  unloading = true;
};
export const unloadAllowed = () => unloading;
