import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../lib/api';

const POLL = 1200;
const GIVE_UP = 12; // không nhận được người nói thì đọc chừng này đoạn bằng giọng dẫn chuyện rồi mới thử lại
const STYLE_ORDER = ['doc_truyen', 'tu_nhien', '', 'tin_tuc'];
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const rank = (v) => (/bựa/.test(v.name) ? 9 : STYLE_ORDER.indexOf(v.style || ''));

/**
 * Chia giọng cho nhân vật: người kể chuyện xưng "tôi" dùng luôn giọng dẫn chuyện, còn lại lần lượt mỗi người một giọng
 * cùng giới theo thứ tự xuất hiện. Giọng người dùng tự chọn (picked) được ưu tiên.
 */
export function assignVoices({ characters, narrator, voices, narratorVoice, picked }) {
  const pool = (gender) => voices.filter(v => v.gender === gender && v.name !== narratorVoice).sort((a, b) => rank(a) - rank(b));
  const pools = { male: pool('male'), female: pool('female') };
  const used = { male: 0, female: 0 };
  const result = {};
  characters.forEach(({ name, gender }) => {
    if (name === narrator) {
      result[name] = narratorVoice;
    } else {
      const list = pools[gender];
      result[name] = list.length ? list[used[gender]++ % list.length].name : narratorVoice;
    }
    if (voices.some(v => v.name === picked[name])) result[name] = picked[name];
  });
  return result;
}

/**
 * Người nói của từng câu thoại, do agent nhận dần theo chỗ đang nghe.
 */
export function useCast({ jobId, total }) {
  const [people, setPeople] = useState({ characters: [], narrator: null });
  const [error, setError] = useState(null);
  const latest = useRef(people);       // dùng được ngay sau waitFor, không phải chờ vẽ lại
  const segments = useRef(new Map()); // đoạn -> [[tên | null, chữ], ...]
  const known = useRef(new Set());    // các đoạn đã biết, kể cả đoạn không có lời thoại
  const gaveUp = useRef(-1);          // tới đoạn này thì tạm đọc bằng giọng dẫn chuyện
  const ahead = useRef(false);
  const closed = useRef(false);

  useEffect(() => {
    closed.current = false;
    return () => { closed.current = true; };
  }, []);

  const take = useCallback((from, state) => {
    for (let i = from; i < state.ready_to; i++) known.current.add(i);
    Object.entries(state.segments).forEach(([i, parts]) => segments.current.set(Number(i), parts));
    const p = latest.current;
    if (p.characters.length !== state.characters.length || p.narrator !== state.narrator) {
      latest.current = { characters: state.characters, narrator: state.narrator };
      setPeople(latest.current);
    }
    return state;
  }, []);

  const has = useCallback((from, until) => {
    for (let i = from; i <= Math.min(until, total - 1); i++) if (!known.current.has(i)) return false;
    return true;
  }, [total]);

  const ready = useCallback((i) => i <= gaveUp.current || has(i, i), [has]);

  // Chờ tới khi biết người nói của các đoạn from..until. false: không nhận được, hãy dùng giọng dẫn chuyện.
  const ensure = useCallback(async (from, until, agent) => {
    if (has(from, until)) return true;
    try {
      let state = take(from, await api.scanCast(jobId, from, agent));
      while (!has(from, until)) {
        if (closed.current) return false;
        await wait(POLL);
        state = take(from, state.scanning ? await api.getCast(jobId, from) : await api.scanCast(jobId, from, agent));
        if (state.error && !state.scanning && !has(from, until)) throw new Error(state.error);
      }
      setError(null);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }, [has, jobId, take]);

  const waitFor = useCallback(async (i, agent) => {
    if (ready(i)) return;
    if (!await ensure(i, i, agent)) gaveUp.current = i + GIVE_UP;
  }, [ensure, ready]);

  // Nhận trước quãng sắp nghe tới (mỗi lúc một lượt)
  const prepare = useCallback(async (i, agent) => {
    if (ahead.current || i <= gaveUp.current || has(i, i + 30)) return;
    ahead.current = true;
    await ensure(i, i + 30, agent);
    ahead.current = false;
  }, [ensure, has]);

  const retry = useCallback(() => { gaveUp.current = -1; setError(null); }, []);

  // Danh sách nhân vật đã nhận từ những lần nghe trước
  const loadKnown = useCallback(() => {
    api.getCast(jobId, 0).then(state => take(0, state), () => { /* backend cũ: báo lỗi khi bắt đầu nghe */ });
  }, [jobId, take]);

  return useMemo(() => ({
    ...people, error, ready, waitFor, prepare, retry, loadKnown, latest, segmentsOf: (i) => segments.current.get(i),
  }), [people, error, ready, waitFor, prepare, retry, loadKnown]);
}
