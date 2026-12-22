// Cách người dùng tự xếp tủ sách: các tầng từ trên xuống, mỗi tầng { id, name, books: [mã sách] }.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

const STORE_KEY = 'nt-shelf-layout'; // bản trên trình duyệt: { tiers, synced }
const MAX_UNDO = 30;

export const newTierId = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

// Khớp cách xếp đã lưu với sách hiện có: bỏ mã sách đã xóa, sách mới dịch xong vào cuối tầng dưới cùng đang có sách
export function fillTiers(tiers, finishedIds, allIds) {
  const placed = new Set(tiers.flatMap(t => t.books));
  const fresh = finishedIds.filter(id => !placed.has(id));
  const home = Math.max(0, tiers.reduce((last, t, i) => (t.books.length ? i : last), 0));
  return tiers.map((t, i) => ({
    ...t,
    books: [...(allIds.size ? t.books.filter(id => allIds.has(id)) : t.books), ...(i === home ? fresh : [])],
  }));
}

// Đặt một cuốn vào trước cuốn beforeId của tầng tierId (không có beforeId: cuối tầng)
export function moveBook(tiers, id, tierId, beforeId) {
  return tiers.map(t => {
    const books = t.books.filter(b => b !== id);
    if (t.id === tierId) {
      const at = beforeId ? books.indexOf(beforeId) : -1;
      books.splice(at < 0 ? books.length : at, 0, id);
    }
    return { ...t, books };
  });
}

export function moveTier(tiers, index, step) {
  const next = [...tiers];
  [next[index], next[index + step]] = [next[index + step], next[index]];
  return next;
}

// Bỏ một tầng, sách của nó dồn sang tầng ngay trên (tầng đầu thì sang tầng dưới)
export function removeTier(tiers, index) {
  const heir = index ? index - 1 : 1;
  return tiers
    .map((t, i) => (i !== heir ? t : {
      ...t, books: index ? [...t.books, ...tiers[index].books] : [...tiers[0].books, ...t.books],
    }))
    .filter((_, i) => i !== index);
}

export const sameTiers = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function readLocal() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    return Array.isArray(saved?.tiers) && saved.tiers.length ? saved : null;
  } catch {
    return null;
  }
}

// tiers = null: người dùng chưa tự xếp, tủ tự chia tầng theo cửa sổ
export function useShelfLayout() {
  const [state, setState] = useState(() => ({ tiers: readLocal()?.tiers || null, undo: [] }));
  const edited = useRef(false);
  const queue = useRef(Promise.resolve());

  // Lưu ở trình duyệt trước, rồi lên máy chủ theo đúng thứ tự; máy chủ chưa lưu được thì lần mở sau gửi lại
  const save = useCallback((tiers) => {
    const store = (synced) => {
      if (tiers) localStorage.setItem(STORE_KEY, JSON.stringify({ tiers, synced }));
      else localStorage.removeItem(STORE_KEY);
    };
    store(false);
    const turn = queue.current.then(() => api.saveShelf(tiers)).then(() => {
      if (queue.current === turn) store(true);
    }).catch(() => {});
    queue.current = turn;
  }, []);

  useEffect(() => {
    const local = readLocal();
    if (local && !local.synced) {
      save(local.tiers);
      return;
    }
    api.getShelf().then(({ tiers }) => {
      if (!edited.current) setState({ tiers: tiers?.length ? tiers : null, undo: [] });
    }).catch(() => {});
  }, [save]);

  const change = (tiers) => {
    edited.current = true;
    setState(s => ({ tiers, undo: [...s.undo, s.tiers].slice(-MAX_UNDO) }));
    save(tiers);
  };

  const undo = () => {
    if (!state.undo.length) return;
    const tiers = state.undo[state.undo.length - 1];
    setState({ tiers, undo: state.undo.slice(0, -1) });
    save(tiers);
  };

  return { tiers: state.tiers, change, undo, canUndo: state.undo.length > 0 };
}
