import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../lib/api';

const SETTINGS_KEY = 'nt-narrator';
const posKey = (jobId) => `nt-narrator-pos-${jobId}`;
const READABLE = new Set(['p', 'h']);

export const SAMPLE_TEXT =
  'Đêm ấy, căn nhà im lặng đến rợn người. Rồi từ cuối hành lang tối om, có tiếng gõ cửa vang lên, chậm rãi, từng tiếng một.';

const DEFAULT_SETTINGS = {
  engine: 'vieneu-nano',
  voice: 'Anh Khôi',
  rate: 1,
  deep: false,       // giọng trầm, rùng rợn: phát chậm lại và không giữ cao độ -> giọng thấp hơn
  autoScroll: true,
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

/**
 * Bộ đọc truyện: đọc lần lượt từng đoạn (p) và tiêu đề chương (h) của chế độ đọc.
 * - engine VieNeu: gọi backend tạo file WAV, tạo trước vài đoạn kế tiếp để không bị ngắt quãng.
 * - engine 'browser': dùng giọng có sẵn của trình duyệt (Web Speech API).
 */
export function useNarrator({ blocks, jobId, title }) {
  const [settings, setSettings] = useState(loadSettings);
  const [status, setStatus] = useState('idle'); // idle | loading | playing | paused
  const [index, setIndex] = useState(null);
  const [error, setError] = useState(null);
  const [sleepEndsAt, setSleepEndsAt] = useState(null);
  const [previewing, setPreviewing] = useState(null);

  const audioRef = useRef(null);
  const previewRef = useRef(null);
  const clipsRef = useRef(new Map());   // key -> Promise<url>
  const runRef = useRef(0);             // tăng mỗi lần dừng / đổi đoạn để hủy các bước đang chờ
  const abortRef = useRef(null);
  const settingsRef = useRef(settings);
  const sleepTimer = useRef(null);

  settingsRef.current = settings;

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

  const clipKey = (s, i) => `${s.engine}|${s.voice}|${i}`;

  const fetchClip = useCallback((s, i) => {
    const key = clipKey(s, i);
    if (!clipsRef.current.has(key)) {
      const p = api.speak({ engine: s.engine, voice: s.voice, text: cleanText(blocks[i].text) });
      p.catch(() => clipsRef.current.delete(key));
      clipsRef.current.set(key, p);
    }
    return clipsRef.current.get(key);
  }, [blocks]);

  // Giải phóng các đoạn đã đọc xong để không tốn bộ nhớ
  const releaseBefore = useCallback((s, i) => {
    for (const [key, p] of clipsRef.current) {
      const [engine, voice, idx] = key.split('|');
      if (engine !== s.engine || voice !== s.voice || Number(idx) < i - 1) {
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

  const playIndex = useCallback(async (i, run) => {
    const s = settingsRef.current;
    if (i === null || i === undefined) { setStatus('idle'); setIndex(null); return; }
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

    setStatus(prev => (prev === 'playing' ? 'playing' : 'loading'));
    let url;
    try {
      const pending = fetchClip(s, i);
      // Tạo trước vài đoạn kế tiếp (Turbo chậm hơn nên tạo trước nhiều hơn)
      let n = i;
      for (let k = 0; k < (s.engine === 'vieneu-turbo' ? 3 : 2); k++) {
        n = nextReadable(n);
        if (n === null) break;
        fetchClip(s, n);
      }
      setStatus('loading');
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
    audio.onended = () => { if (run === runRef.current) playIndex(nextReadable(i), run); };
    try {
      await audio.play();
      if (run === runRef.current) setStatus('playing');
    } catch (e) {
      if (run === runRef.current) { setError('Trình duyệt chặn tự phát âm thanh. Bấm phát lại.'); setStatus('paused'); }
    }
  }, [blocks, jobId, fetchClip, nextReadable, releaseBefore]); // eslint-disable-line react-hooks/exhaustive-deps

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
    } else if (audioRef.current) {
      audioRef.current.pause();
    }
    setStatus('paused');
  }, []);

  const resume = useCallback(() => {
    if (index === null) return;
    if (settingsRef.current.engine === 'browser') {
      if (window.speechSynthesis.paused) { window.speechSynthesis.resume(); setStatus('playing'); }
      else playFrom(index);
      return;
    }
    const audio = audioRef.current;
    if (audio && audio.src && !error) {
      audio.play().then(() => setStatus('playing')).catch(() => playFrom(index));
    } else {
      playFrom(index);
    }
  }, [index, error, playFrom]);

  const stop = useCallback(() => {
    stopAll();
    setStatus('idle');
    clearSleep();
  }, [stopAll]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = useCallback(() => { const n = nextReadable(index ?? -1); if (n !== null) playFrom(n); }, [index, nextReadable, playFrom]);
  const prev = useCallback(() => { const p = prevReadable(index ?? 0); if (p !== null) playFrom(p); }, [index, prevReadable, playFrom]);

  // Đổi tốc độ / hiệu ứng trầm: áp dụng ngay cho đoạn đang phát
  useEffect(() => {
    if (audioRef.current && settings.engine !== 'browser') applyPlayback(audioRef.current, settings);
  }, [settings.rate, settings.deep, settings.engine]); // eslint-disable-line react-hooks/exhaustive-deps

  // Đổi giọng / engine khi đang đọc: đọc lại đoạn hiện tại bằng giọng mới
  const lastVoice = useRef(`${settings.engine}|${settings.voice}`);
  useEffect(() => {
    const key = `${settings.engine}|${settings.voice}`;
    if (key !== lastVoice.current) {
      lastVoice.current = key;
      if (status === 'playing' || status === 'loading') playFrom(index);
    }
  }, [settings.engine, settings.voice]); // eslint-disable-line react-hooks/exhaustive-deps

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
    chapterOf, playFrom, pause, resume, stop, next, prev, setSleep, preview,
    readableCount: readable.length,
    readablePosition: index === null ? 0 : readable.indexOf(index) + 1,
  };
}
