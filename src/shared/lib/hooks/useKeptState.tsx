'use client';

import {
  createContext,
  type PropsWithChildren,
  type SetStateAction,
  useContext,
  useState,
  useSyncExternalStore,
} from 'react';

// 한 메뉴 안에서 화면이 새로 만들어져도 남길 화면 상태 — 주보 · 교회앨범은 다른 글을 고르면 그 글의 페이지로 옮겨
// 화면(페이지 부품)이 새로 만들어진다(최적화 R5). 검색어 · 분류 · 펼친 연도처럼 글과 상관없는 상태는 그 메뉴의
// 레이아웃(KeepStateProvider — 고를 때 다시 만들어지지 않는다)에 두어 고를 때마다 초기화되지 않게 한다.
// 값은 구독한다 — Next 는 최근 화면을 숨겨 보관했다가 다시 보이므로(A → B → A 면 A 는 새로 만들어지지 않는다),
// 처음 한 번만 읽으면 다시 보인 화면이 떠날 때의 값을 보인다. 레이아웃을 떠나면(다른 메뉴) 함께 사라진다.

type Store = {
  has: (k: string) => boolean;
  get: (k: string) => unknown;
  set: (k: string, v: unknown) => void;
  subscribe: (listener: () => void) => () => void;
};

const createStore = (): Store => {
  const values = new Map<string, unknown>();
  const listeners = new Set<() => void>();
  return {
    has: k => values.has(k),
    get: k => values.get(k),
    set: (k, v) => {
      if (values.has(k) && Object.is(values.get(k), v)) return;
      values.set(k, v);
      for (const l of listeners) l();
    },
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

const StoreContext = createContext<Store | null>(null);
const noSubscribe = () => () => {};

export const KeepStateProvider = ({ children }: PropsWithChildren) => {
  const [store] = useState(createStore);
  return <StoreContext value={store}>{children}</StoreContext>;
};

/** useState 와 같되, KeepStateProvider 안이면 화면이 새로 만들어지거나 숨겼다 다시 보여도 지금 값(밖이면 보통의 상태) */
export const useKeptState = <T,>(name: string, initial: T) => {
  const store = useContext(StoreContext);
  // 처음 값은 첫 렌더의 것으로 고정한다(new Set() 처럼 렌더마다 새로 만들어지는 값이 «바뀐 값» 이 되지 않게)
  const [first] = useState(initial);
  const [local, setLocal] = useState(initial);
  const read = () => (store ? (store.has(name) ? (store.get(name) as T) : first) : local);
  const value = useSyncExternalStore(store ? store.subscribe : noSubscribe, read, read);
  const set = (next: SetStateAction<T>) => {
    if (!store) return setLocal(next);
    const prev = store.has(name) ? (store.get(name) as T) : first;
    store.set(name, typeof next === 'function' ? (next as (p: T) => T)(prev) : next);
  };
  return [value, set] as const;
};
