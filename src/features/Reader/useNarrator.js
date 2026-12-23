import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { assignVoices, useCast } from './useCast';

const SETTINGS_KEY = 'nt-narrator';
const posKey = (jobId) => `nt-narrator-pos-${jobId}`;
const castKey = (jobId) => `nt-cast-${jobId}`; // giọng tự chọn cho nhân vật: { bộ đọc: { tên: giọng } }
const PIECE_MAX = 900;    // đoạn dài hơn thì tạo giọng từng khúc (backend nhận tối đa 3000 ký tự mỗi lần)
const NANO_GAP = 160;     // giọng Nano không có khoảng lặng ở cuối: nghỉ một nhịp giữa các mẩu
const READABLE = new Set(['p', 'h']);

export const SAMPLE_TEXT =
  'Đêm ấy, căn nhà im lặng đến rợn người. Rồi từ cuối hành lang tối om, có tiếng gõ cửa vang lên, chậm rãi, từng tiếng một.';

const DEFAULT_SETTINGS = {
  engine: 'vieneu-nano',
  voice: 'Anh Khôi',
  rate: 1,
  deep: false,       // giọng trầm, rùng rợn: phát chậm lại và không giữ cao độ -> giọng thấp hơn
  autoScroll: true,
  cast: false,       // phân vai: mỗi nhân vật một giọng (chỉ với VieNeu)
  agent: 'haiku',    // agent nhận xem ai đang nói
};

const loadSettings = () => {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
};

const cleanText = (t) => String(t || '').replace(/\*{1,2}([^*\n]+)\*{1,2}/g, '$1').replace(/\*/g, '').replace(/\n/g, '. ').trim();

// Chia đoạn dài thành các câu cho giọng của trình duyệt (Chrome hay tự ngắt câu đọc quá dài)
const splitSentences = (text) => (text.match(/[^.!?…]+[.!?…]*["”’)]*\s*/g) || [text]).map(s => s.trim()).filter(Boolean);

// Cắt đoạn quá dài ở chỗ hết câu
const pieces = (text) => {
  if (text.length <= PIECE_MAX) return [text];
  const list = [''];
  splitSentences(text).forEach(sentence => {
    if (list[list.length - 1] && list[list.length - 1].length + sentence.length > PIECE_MAX) list.push('');
    list[list.length - 1] = `${list[list.length - 1]} ${sentence}`.trim();
  });
  return list;
};

const loadPicked = (jobId) => {
  try {
    return JSON.parse(localStorage.getItem(castKey(jobId)) || '{}');
  } catch {
    return {};
  }
};

/**
 * Bộ đọc truyện: đọc lần lượt từng đoạn (p) và tiêu đề chương (h) của chế độ đọc.
 * - engine VieNeu: gọi backend tạo file WAV, tạo trước vài đoạn kế tiếp để không bị ngắt quãng.
 *   Bật phân vai thì mỗi đoạn được chia thành lời dẫn và lời thoại, mỗi nhân vật một giọng.
 * - engine 'browser': dùng giọng có sẵn của trình duyệt (Web Speech API).
 */
export function useNarrator({ blocks, jobId, title }) {
  const [settings, setSettings] = useState(loadSettings);
  const [status, setStatus] = useState('idle'); // idle | loading | playing | paused
  const [index, setIndex] = useState(null);
  const [error, setError] = useState(null);
  const [sleepEndsAt, setSleepEndsAt] = useState(null);
  const [previewing, setPreviewing] = useState(null);
  const [engines, setEngines] = useState(null);
  const [enginesError, setEnginesError] = useState(null);
  const [picked, setPicked] = useState(() => loadPicked(jobId));
  const [speaker, setSpeaker] = useState(null);     // nhân vật đang nói (phân vai)
  const [identifying, setIdentifying] = useState(false); // đang chờ agent nhận người nói
  const cast = useCast({ jobId, total: blocks.length });

  const audioRef = useRef(null);
  const previewRef = useRef(null);
  const clipsRef = useRef(new Map());   // key -> Promise<url>
  const runRef = useRef(0);             // tăng mỗi lần dừng / đổi đoạn để hủy các bước đang chờ
  const abortRef = useRef(null);
  const settingsRef = useRef(settings);
  const sleepTimer = useRef(null);
  const heldRef = useRef(false);        // tạm dừng khi chưa có tiếng: bấm phát thì đọc lại từ đầu đoạn
  const enginesRef = useRef(null);      // Promise danh sách giọng

  settingsRef.current = settings;

  const loadEngines = useCallback(() => {
    if (!enginesRef.current) {
      setEnginesError(null);
      enginesRef.current = api.getTtsEngines().then(
        list => { castRef.current.engines = list; setEngines(list); return list; },
        e => { enginesRef.current = null; setEngines([]); setEnginesError(e.message); return []; }
      );
    }
    return enginesRef.current;
  }, []);

  const castOn = settings.cast && settings.engine !== 'browser';
  const voicesFor = useCallback((s, people, list, chosen) => assignVoices({
    characters: people.characters, narrator: people.narrator, narratorVoice: s.voice,
    voices: (list || []).find(e => e.id === s.engine)?.voices || [],
    picked: chosen[s.engine] || {},
  }), []);
  const castVoices = useMemo(() => voicesFor(settings, cast, engines, picked),
    [voicesFor, cast.characters, cast.narrator, engines, settings.engine, settings.voice, picked]); // eslint-disable-line react-hooks/exhaustive-deps
  const castRef = useRef();
  castRef.current = { ...castRef.current, cast, picked };

  const pickVoice = useCallback((name, voice) => setPicked(all => {
    const engine = settingsRef.current.engine;
    const next = { ...all, [engine]: { ...all[engine], [name]: voice } };
    localStorage.setItem(castKey(jobId), JSON.stringify(next));
    return next;
  }), [jobId]);

  useEffect(() => { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }, [settings]);

  const readable = useMemo(
    () => blocks.map((b, i) => (READABLE.has(b.type) && cleanText(b.text) ? i : null)).filter(i => i !== null),
    [blocks]
  );
  const nextReadable = useCallback((i) => readable.find(r => r > i) ?? null, [readable]);
  const prevReadable = useCallback((i) => [...readable].reverse().find(r => r < i) ?? null, [readable]);

  const chapterOf = useCallback((i) => {
    for (let k = i; k >= 0; k--) if (blocks[k]?.type === 'h') return blocks[k].text.replace(/\n/g, ' · ');
    return '';
  }, [blocks]);

  const getAudio = () => {
    if (!audioRef.current) audioRef.current = new Audio();
    return audioRef.current;
  };

  const applyPlayback = (audio, s) => {
    audio.playbackRate = s.rate * (s.deep ? 0.88 : 1);
    audio.preservesPitch = !s.deep;
    audio.mozPreservesPitch = !s.deep;
    audio.webkitPreservesPitch = !s.deep;
  };

  // Các mẩu cần đọc của đoạn i: [{ text, voice, who }]
  const partsOf = useCallback((s, i) => {
    const { cast: people, engines: list, picked: chosen } = castRef.current;
    const segments = (s.cast && s.engine !== 'browser' && people.segmentsOf(i)) || [[null, blocks[i].text]];
    const voices = segments.length > 1 || segments[0][0] ? voicesFor(s, people.latest.current, list, chosen) : {};
    const parts = [];
    segments.forEach(([who, raw]) => {
      const text = cleanText(raw);
      const voice = (who && voices[who]) || s.voice;
      const last = parts[parts.length - 1];
      if (last && (last.voice === voice || !/[\p{L}\p{N}]/u.test(text))) last.text += ` ${text}`;
      else parts.push({ text, voice, who });
    });
    return parts.flatMap(p => pieces(p.text).map(text => ({ ...p, text })));
  }, [blocks, voicesFor]);

  const fetchClip = useCallback((s, i, k, part) => {
    const key = `${s.engine}|${part.voice}|${i}|${k}`;
    if (!clipsRef.current.has(key)) {
      const p = api.speak({ engine: s.engine, voice: part.voice, text: part.text });
      p.catch(() => clipsRef.current.delete(key));
      clipsRef.current.set(key, p);
    }
    return clipsRef.current.get(key);
  }, []);

  // Giải phóng các đoạn đã đọc xong để không tốn bộ nhớ
  const releaseBefore = useCallback((s, i) => {
    for (const [key, p] of clipsRef.current) {
      const [engine, , idx] = key.split('|');
      if (engine !== s.engine || Number(idx) < i - 1 || Number(idx) > i + 20) {
        p.then(url => URL.revokeObjectURL(url)).catch(() => {});
        clipsRef.current.delete(key);
      }
    }
  }, []);

  const stopAll = useCallback(() => {
    runRef.current += 1;
    if (abortRef.current) abortRef.current.abort();
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.onended = null; }
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
    heldRef.current = false;
    setIdentifying(false);
  }, []);

  const browserVoice = (name) =>
    (window.speechSynthesis?.getVoices() || []).find(v => v.name === name) ||
    (window.speechSynthesis?.getVoices() || []).find(v => /^vi/i.test(v.lang));

  const speakBrowser = (text, s, run) => new Promise((resolve, reject) => {
    const parts = splitSentences(text);
    let k = 0;
    const next = () => {
      if (run !== runRef.current) return resolve(false);
      if (k >= parts.length) return resolve(true);
      const u = new SpeechSynthesisUtterance(parts[k++]);
      const v = browserVoice(s.voice);
      if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = 'vi-VN'; }
      u.rate = s.rate * (s.deep ? 0.9 : 1);
      u.pitch = s.deep ? 0.7 : 1;
      u.onend = next;
      u.onerror = (e) => (e.error === 'interrupted' || e.error === 'canceled' ? resolve(false) : reject(new Error('Trình duyệt không đọc được đoạn này.')));
      window.speechSynthesis.speak(u);
    };
    next();
  });

  const playIndex = useCallback(async (i, run, k = 0) => {
    const s = settingsRef.current;
    if (i === null || i === undefined) { setStatus('idle'); setIndex(null); setSpeaker(null); return; }
    setIndex(i);
    setError(null);
    localStorage.setItem(posKey(jobId), String(i));
    updateMediaSession(i);

    if (s.engine === 'browser') {
      setStatus('playing');
      try {
        const done = await speakBrowser(cleanText(blocks[i].text), s, run);
        if (done && run === runRef.current) playIndex(nextReadable(i), run);
      } catch (e) {
        if (run === runRef.current) { setError(e.message); setStatus('paused'); }
      }
      return;
    }

    setStatus('loading');
    if (s.cast) {
      await loadEngines();
      if (run !== runRef.current) return;
      if (!castRef.current.cast.ready(i)) {
        setSpeaker(null);
        setIdentifying(true);
        await castRef.current.cast.waitFor(i, s.agent);
        if (run !== runRef.current) return;
        setIdentifying(false);
      }
      castRef.current.cast.prepare(i, s.agent);
    }
    const parts = partsOf(s, i);
    const part = parts[k];
    setSpeaker(part.who);
    let url;
    try {
      const pending = fetchClip(s, i, k, part);
      // Tạo trước vài mẩu kế tiếp (Turbo chậm hơn, mẩu phân vai ngắn hơn: tạo trước nhiều hơn)
      let left = s.cast ? 6 : s.engine === 'vieneu-turbo' ? 3 : 2;
      for (let n = i, m = k + 1, list = parts; left > 0; m++) {
        if (m >= list.length) {
          n = nextReadable(n);
          if (n === null || (s.cast && !castRef.current.cast.ready(n))) break;
          list = partsOf(s, n);
          m = 0;
        }
        fetchClip(s, n, m, list[m]).catch(() => { /* báo lỗi khi đọc tới mẩu này */ });
        left -= 1;
      }
      url = await pending;
    } catch (e) {
      if (run === runRef.current) { setError(e.message); setStatus('paused'); }
      return;
    }
    if (run !== runRef.current) return;
    releaseBefore(s, i);
    const audio = getAudio();
    audio.src = url;
    applyPlayback(audio, s);
    audio.onended = () => {
      if (run !== runRef.current) return;
      if (k + 1 >= parts.length) playIndex(nextReadable(i), run);
      else if (s.engine === 'vieneu-nano') setTimeout(() => { if (run === runRef.current) playIndex(i, run, k + 1); }, NANO_GAP);
      else playIndex(i, run, k + 1);
    };
    try {
      await audio.play();
      if (run === runRef.current) setStatus('playing');
    } catch (e) {
      if (run === runRef.current) { setError('Trình duyệt chặn tự phát âm thanh. Bấm phát lại.'); setStatus('paused'); }
    }
  }, [blocks, jobId, fetchClip, partsOf, loadEngines, nextReadable, releaseBefore]); // eslint-disable-line react-hooks/exhaustive-deps

  const playFrom = useCallback((i) => {
    if (i === null || i === undefined) return;
    const start = READABLE.has(blocks[i]?.type) ? i : nextReadable(i);
    stopAll();
    stopPreview();
    const run = runRef.current;
    playIndex(start, run);
  }, [blocks, nextReadable, playIndex, stopAll]); // eslint-disable-line react-hooks/exhaustive-deps

  const pause = useCallback(() => {
    if (settingsRef.current.engine === 'browser') {
      window.speechSynthesis.pause();
    } else if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    } else {
      // Đang chờ tạo giọng hoặc giữa hai mẩu: bỏ lượt này, bấm phát thì đọc lại đoạn
      stopAll();
      heldRef.current = true;
    }
    setStatus('paused');
  }, [stopAll]);

  const resume = useCallback(() => {
    if (index === null) return;
    if (settingsRef.current.engine === 'browser') {
      if (window.speechSynthesis.paused) { window.speechSynthesis.resume(); setStatus('playing'); }
      else playFrom(index);
      return;
    }
    const audio = audioRef.current;
    if (audio && audio.src && !error && !heldRef.current) {
      audio.play().then(() => setStatus('playing')).catch(() => playFrom(index));
    } else {
      playFrom(index);
    }
  }, [index, error, playFrom]);

  const stop = useCallback(() => {
    stopAll();
    setStatus('idle');
    setSpeaker(null);
    clearSleep();
  }, [stopAll]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = useCallback(() => { const n = nextReadable(index ?? -1); if (n !== null) playFrom(n); }, [index, nextReadable, playFrom]);
  const prev = useCallback(() => { const p = prevReadable(index ?? 0); if (p !== null) playFrom(p); }, [index, prevReadable, playFrom]);

  // Đổi tốc độ / hiệu ứng trầm: áp dụng ngay cho đoạn đang phát
  useEffect(() => {
    if (audioRef.current && settings.engine !== 'browser') applyPlayback(audioRef.current, settings);
  }, [settings.rate, settings.deep, settings.engine]); // eslint-disable-line react-hooks/exhaustive-deps

  // Đổi giọng / engine khi đang đọc: đọc lại đoạn hiện tại bằng giọng mới
  const voiceKey = `${settings.engine}|${settings.voice}|${castOn}|${castOn ? JSON.stringify(picked[settings.engine]) : ''}`;
  const lastVoice = useRef(voiceKey);
  useEffect(() => {
    const key = voiceKey;
    if (key !== lastVoice.current) {
      lastVoice.current = key;
      if (status === 'playing' || status === 'loading') playFrom(index);
    }
  }, [voiceKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hẹn giờ tắt
  const clearSleep = () => {
    if (sleepTimer.current) clearTimeout(sleepTimer.current);
    sleepTimer.current = null;
    setSleepEndsAt(null);
  };
  const setSleep = useCallback((minutes) => {
    clearSleep();
    if (!minutes) return;
    const ends = Date.now() + minutes * 60000;
    setSleepEndsAt(ends);
    sleepTimer.current = setTimeout(() => { pause(); setSleepEndsAt(null); }, minutes * 60000);
  }, [pause]);

  // Nghe thử một giọng
  const stopPreview = () => {
    if (previewRef.current) previewRef.current.pause();
    if (window.speechSynthesis && settingsRef.current.engine === 'browser' && status !== 'playing') window.speechSynthesis.cancel();
    setPreviewing(null);
  };
  const preview = useCallback(async (engine, voice) => {
    if (previewing === `${engine}|${voice}`) { stopPreview(); return; }
    if (status === 'playing') pause();
    stopPreview();
    setPreviewing(`${engine}|${voice}`);
    setError(null);
    const s = { ...settingsRef.current, engine, voice };
    try {
      if (engine === 'browser') {
        window.speechSynthesis.cancel();
        await speakBrowser(SAMPLE_TEXT, s, runRef.current);
        setPreviewing(p => (p === `${engine}|${voice}` ? null : p));
        return;
      }
      const url = await api.speak({ engine, voice, text: SAMPLE_TEXT });
      if (!previewRef.current) previewRef.current = new Audio();
      const a = previewRef.current;
      a.src = url;
      applyPlayback(a, s);
      a.onended = () => { setPreviewing(null); URL.revokeObjectURL(url); };
      await a.play();
    } catch (e) {
      setError(e.message);
      setPreviewing(null);
    }
  }, [previewing, status, pause]); // eslint-disable-line react-hooks/exhaustive-deps

  // Điều khiển bằng phím media / bảng media của Windows khi đang làm việc ở cửa sổ khác
  function updateMediaSession(i) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: chapterOf(i) || title || 'NovelTrans',
        artist: title || 'NovelTrans',
        album: 'NovelTrans · Đọc truyện',
      });
    } catch { /* trình duyệt cũ */ }
  }
  useEffect(() => {
    if (!('mediaSession' in navigator)) return undefined;
    const ms = navigator.mediaSession;
    const handlers = { play: resume, pause, nexttrack: next, previoustrack: prev, stop };
    Object.entries(handlers).forEach(([k, fn]) => { try { ms.setActionHandler(k, fn); } catch { /* không hỗ trợ */ } });
    ms.playbackState = status === 'playing' ? 'playing' : status === 'paused' ? 'paused' : 'none';
    return () => Object.keys(handlers).forEach(k => { try { ms.setActionHandler(k, null); } catch { /* ignore */ } });
  }, [resume, pause, next, prev, stop, status]);

  // Dọn dẹp khi đóng chế độ đọc
  useEffect(() => () => {
    stopAll();
    if (previewRef.current) previewRef.current.pause();
    if (sleepTimer.current) clearTimeout(sleepTimer.current);
    for (const p of clipsRef.current.values()) p.then(url => URL.revokeObjectURL(url)).catch(() => {});
    clipsRef.current.clear();
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
  }, [stopAll]);

  const savedPosition = useMemo(() => {
    const v = parseInt(localStorage.getItem(posKey(jobId)), 10);
    return Number.isFinite(v) ? v : null;
  }, [jobId]);

  return {
    settings,
    setSettings: (patch) => setSettings(s => ({ ...s, ...patch })),
    status, index, error, sleepEndsAt, previewing, savedPosition,
    engines, enginesError, loadEngines,
    cast, castOn, castVoices, pickVoice, speaker, identifying,
    chapterOf, playFrom, pause, resume, stop, next, prev, setSleep, preview,
    readableCount: readable.length,
    readablePosition: index === null ? 0 : readable.indexOf(index) + 1,
  };
}
