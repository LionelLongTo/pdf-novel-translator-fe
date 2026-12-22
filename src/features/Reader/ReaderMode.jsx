import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback } from 'react';
import { X, List, Minus, Plus, RefreshCw, BookOpen, Headphones, Play, Pause, SkipBack, SkipForward, Square, Moon, LampDesk } from 'lucide-react';
import { api } from '../../lib/api';
import { renderInline } from '../../lib/markup';
import { useNarrator } from './useNarrator';
import { NarratorPanel } from './NarratorPanel';
import { useAmbience } from './useAmbience';
import { useBookMusic } from './useBookMusic';
import { AmbiencePanel } from './AmbiencePanel';
import { NightScene } from './NightScene';
import { MusicDock } from './MusicDock';

const FONT_KEY = 'nt-reader-font';
const posKey = (jobId) => `nt-reader-pos-${jobId}`;
const FONT_MIN = 16;
const FONT_MAX = 30;

/**
 * Chế độ đọc truyện: chỉ bản tiếng Việt, chữ to, mục lục chương, nhớ vị trí đang đọc
 * (lưu ở backend để đọc tiếp trên điện thoại, kèm một bản trong trình duyệt).
 */
export function ReaderMode({ jobId, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [fontSize, setFontSize] = useState(() => {
    const saved = parseInt(localStorage.getItem(FONT_KEY), 10);
    return Number.isFinite(saved) ? Math.min(FONT_MAX, Math.max(FONT_MIN, saved)) : 20;
  });
  const [showToc, setShowToc] = useState(false);
  const [readPct, setReadPct] = useState(0);
  const scrollRef = useRef(null);
  const restoredRef = useRef(false);
  const saveTimer = useRef(null);
  const syncRef = useRef({ index: null, stamp: null });  // vị trí đã lưu ở backend
  const [otherPos, setOtherPos] = useState(null);  // vị trí mới hơn, đọc trên điện thoại
  const anchorRef = useRef(null);  // đoạn cần giữ nguyên trên màn hình khi đổi cỡ chữ
  const [panel, setPanel] = useState(null); // bảng đang mở bên phải: 'narrator' | 'ambience'
  const showNarrator = panel === 'narrator';
  const togglePanel = (name) => setPanel(p => (p === name ? null : name));

  const load = useCallback(async () => {
    setError(null);
    try {
      const [content, position] = await Promise.all([api.getReader(jobId), api.getPosition(jobId).catch(() => null)]);
      if (position) syncRef.current = { index: position.index, stamp: position.updated_at };
      setData(content);
    } catch (e) {
      setError(e.message);
    }
  }, [jobId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => { localStorage.setItem(FONT_KEY, String(fontSize)); }, [fontSize]);


  const blocks = useMemo(() => data?.blocks || [], [data]);
  const narrator = useNarrator({ blocks, jobId, title: data?.title });
  const narratorActive = narrator.status !== 'idle';
  const speaking = narrator.status === 'playing' || narrator.status === 'loading';
  const { settings: ambience, update: setAmbience } = useAmbience(speaking);
  const setMusicOn = useCallback((musicOn) => setAmbience({ musicOn }), [setAmbience]);
  const music = useBookMusic({ jobId, autoPlay: ambience.musicOn, onPlayingChange: setMusicOn });
  const ambienceOn = ambience.lamp || ambience.rain || ambience.fire || !!music.track;
  const chapters = useMemo(
    () => blocks.map((b, i) => ({ ...b, index: i })).filter(b => b.type === 'h'),
    [blocks]
  );

  // Khối đầu tiên đang hiện trên màn hình
  const firstVisibleIndex = () => {
    const box = scrollRef.current;
    if (!box) return 0;
    const top = box.getBoundingClientRect().top + 8;
    const nodes = box.querySelectorAll('[data-bi]');
    for (const node of nodes) {
      if (node.getBoundingClientRect().bottom > top) return parseInt(node.dataset.bi, 10);
    }
    return 0;
  };

  const scrollToBlock = (index, smooth = false) => {
    const node = scrollRef.current?.querySelector(`[data-bi="${index}"]`);
    if (node) node.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
  };

  // Khôi phục vị trí đọc lần trước (một lần, sau khi nội dung đã hiện)
  useEffect(() => {
    if (!blocks.length || restoredRef.current) return;
    restoredRef.current = true;
    const saved = syncRef.current.index ?? parseInt(localStorage.getItem(posKey(jobId)), 10);
    if (Number.isFinite(saved) && saved > 0) {
      requestAnimationFrame(() => scrollToBlock(Math.min(saved, blocks.length - 1)));
    }
  }, [blocks.length, jobId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Đổi cỡ chữ thì giữ nguyên đoạn đang đọc: nhớ đoạn đó, cuộn lại sau khi đã vẽ xong với cỡ chữ mới
  const changeFont = (delta) => {
    if (anchorRef.current === null) anchorRef.current = firstVisibleIndex();
    setFontSize(f => Math.min(FONT_MAX, Math.max(FONT_MIN, f + delta)));
  };

  useLayoutEffect(() => {
    if (anchorRef.current !== null) {
      scrollToBlock(anchorRef.current);
      anchorRef.current = null;
    }
  }, [fontSize]);

  // Tô sáng đoạn đang đọc (đổi class trực tiếp để không phải vẽ lại cả nghìn đoạn) và tự cuộn theo
  useEffect(() => {
    const box = scrollRef.current;
    if (!box) return;
    box.querySelectorAll('.is-reading').forEach(n => n.classList.remove('is-reading'));
    if (narrator.index === null || !narratorActive) return;
    const node = box.querySelector(`[data-bi="${narrator.index}"]`);
    if (!node) return;
    node.classList.add('is-reading');
    if (narrator.settings.autoScroll) {
      const r = node.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      if (r.top < b.top + 40 || r.bottom > b.bottom - 120) node.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [narrator.index, narratorActive, narrator.settings.autoScroll]);

  // Bấm vào một đoạn khi bảng giọng đọc đang mở (hoặc đang nghe) để đọc từ đoạn đó
  const onArticleClick = (e) => {
    if (!showNarrator && !narratorActive) return;
    if (window.getSelection && String(window.getSelection()).length > 0) return;
    const node = e.target.closest('[data-bi]');
    if (node) narrator.playFrom(parseInt(node.dataset.bi, 10));
  };

  // Esc để đóng, phím [ ] để đổi cỡ chữ
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (showToc) setShowToc(false);
        else if (panel) setPanel(null);
        else onClose();
      }
      if (e.target.closest?.('input, textarea')) return;
      if (e.key === '[') changeFont(-1);
      if (e.key === ']') changeFont(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // đăng ký lại mỗi lần vẽ để dùng changeFont/showToc mới nhất

  const onScroll = () => {
    const box = scrollRef.current;
    if (!box) return;
    const max = box.scrollHeight - box.clientHeight;
    setReadPct(max > 0 ? Math.round((box.scrollTop / max) * 100) : 100);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const index = firstVisibleIndex();
      localStorage.setItem(posKey(jobId), String(index));
      const sync = syncRef.current;
      if (index === sync.index) return;
      sync.index = index;
      api.savePosition(jobId, index, max > 0 ? Math.min(100, Math.round((box.scrollTop / max) * 100)) : 100)
        .then(p => { sync.stamp = p.updated_at; }, () => { sync.index = null; }); // lỗi: lần cuộn sau lưu lại
    }, 500);
  };

  // Quay lại cửa sổ này sau khi đã đọc tiếp trên điện thoại: mời nhảy tới chỗ mới
  useEffect(() => {
    const check = async () => {
      const p = await api.getPosition(jobId).catch(() => null);
      const sync = syncRef.current;
      if (!p || p.device === 'pc' || p.updated_at === sync.stamp) return;
      sync.stamp = p.updated_at;
      if (Math.abs(p.index - firstVisibleIndex()) >= 2) setOtherPos(p);
    };
    window.addEventListener('focus', check);
    return () => window.removeEventListener('focus', check);
  }, [jobId]);

  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
  }, []);

  // Nội dung sách chỉ vẽ lại khi dữ liệu đổi (không vẽ lại mỗi lần chuyển đoạn đọc)
  const articleBody = useMemo(() => blocks.map((b, i) => {
    if (b.type === 'h') {
      return (
        <h2 key={i} data-bi={i} className="reader-chapter">
          {b.text.split('\n').map((line, j) => <span key={j}>{renderInline(line, `${i}-${j}`)}</span>)}
        </h2>
      );
    }
    if (b.type === 'sec') return <div key={i} data-bi={i} className="reader-sec">{b.text}</div>;
    if (b.type === 'brk') return <div key={i} data-bi={i} className="reader-brk">✦ ✦ ✦</div>;
    if (b.type === 'toc') return <div key={i} data-bi={i} className="reader-toc-line">{renderInline(b.text, i)}</div>;
    return <p key={i} data-bi={i}>{renderInline(b.text, i)}</p>;
  }), [blocks]);

  const sleepLeft = narrator.sleepEndsAt ? Math.max(0, Math.round((narrator.sleepEndsAt - Date.now()) / 60000)) : 0;

  return (
    <div
      className={`reader-mode ${ambience.lamp ? 'is-night' : ''} ${music.track ? 'has-music' : ''}`}
      style={{ '--glow': ambience.glow / 100 }}
      role="dialog" aria-modal="true" aria-label="Chế độ đọc truyện">
      <header className="reader-bar">
        <button className="reader-icon-btn" onClick={() => setShowToc(v => !v)} aria-label="Mục lục" title="Mục lục" disabled={!chapters.length}>
          <List size={18} />
        </button>
        <div className="reader-title">
          <BookOpen size={16} />
          <span>{data?.title || 'Đang tải...'}</span>
        </div>
        <div className="reader-controls">
          <button
            className={`reader-icon-btn ${showNarrator || narratorActive ? 'is-on' : ''}`}
            onClick={() => togglePanel('narrator')}
            aria-label="Giọng đọc truyện" title="Nghe truyện" disabled={!blocks.length}
          >
            <Headphones size={17} />
          </button>
          <button
            className={`reader-icon-btn ${panel === 'ambience' || ambienceOn ? 'is-on' : ''}`}
            onClick={() => togglePanel('ambience')}
            aria-label="Không khí đọc: đèn, mưa, lò sưởi, nhạc" title="Không khí đọc: đèn, mưa, lò sưởi, nhạc"
          >
            <LampDesk size={17} />
          </button>
          <span className="reader-pct">{readPct}%</span>
          <button className="reader-icon-btn" onClick={() => changeFont(-1)} disabled={fontSize <= FONT_MIN} aria-label="Giảm cỡ chữ" title="Giảm cỡ chữ ([)">
            <Minus size={16} />
          </button>
          <span className="reader-font">{fontSize}px</span>
          <button className="reader-icon-btn" onClick={() => changeFont(1)} disabled={fontSize >= FONT_MAX} aria-label="Tăng cỡ chữ" title="Tăng cỡ chữ (])">
            <Plus size={16} />
          </button>
          <button className="reader-icon-btn" onClick={onClose} aria-label="Đóng chế độ đọc" title="Đóng (Esc)">
            <X size={18} />
          </button>
        </div>
        <div className="reader-progress" style={{ width: `${readPct}%` }} aria-hidden="true" />
      </header>

      <div className="reader-body">
        {showToc && (
          <nav className="reader-toc" aria-label="Mục lục chương">
            <div className="reader-toc-title">Mục lục</div>
            {chapters.map(ch => (
              <button key={ch.index} onClick={() => { scrollToBlock(ch.index, true); setShowToc(false); }}>
                {ch.text.replace(/\n/g, ' · ')}
              </button>
            ))}
          </nav>
        )}

        {showNarrator && (
          <NarratorPanel
            narrator={narrator}
            onClose={() => setPanel(null)}
            onReadFromView={() => narrator.playFrom(firstVisibleIndex())}
          />
        )}

        {panel === 'ambience' && (
          <AmbiencePanel settings={ambience} update={setAmbience} book={music} onClose={() => setPanel(null)} />
        )}

        {ambience.lamp && <NightScene rain={ambience.rain} fire={ambience.fire} />}

        {music.track && (
          <MusicDock
            track={music.track}
            count={music.count}
            volume={speaking ? Math.round(ambience.musicVolume * 0.35) : ambience.musicVolume}
            onStep={music.step}
            onClose={music.stop}
            onError={message => { music.stop(); music.setError(message); setPanel('ambience'); }}
          />
        )}

        <div className="reader-scroll" ref={scrollRef} onScroll={onScroll}>
          {error ? (
            <div className="reader-empty">
              <p>{error}</p>
              <button className="btn btn-secondary" onClick={load}><RefreshCw size={14} /> Thử lại</button>
            </div>
          ) : !data ? (
            <div className="reader-empty"><RefreshCw className="animate-spin" size={22} /> Đang tải nội dung...</div>
          ) : !blocks.length ? (
            <div className="reader-empty">Chưa có phần nào được dịch xong để đọc.</div>
          ) : (
            <article
              className={`reader-article ${showNarrator || narratorActive ? 'is-narrating' : ''}`}
              style={{ fontSize: `${fontSize}px` }}
              onClick={onArticleClick}
            >
              <h1 className="reader-book-title">{data.title}</h1>
              {data.translated_chunks < data.total_chunks && (
                <p className="reader-note">
                  Đang đọc bản dịch dở dang: {data.translated_chunks}/{data.total_chunks} phân đoạn đã dịch xong.
                </p>
              )}
              {articleBody}
              <div className="reader-end">— Hết phần đã dịch —</div>
            </article>
          )}
        </div>
      </div>

      {otherPos && (
        <div className="reader-jump" role="status">
          <button onClick={() => { scrollToBlock(Math.min(otherPos.index, blocks.length - 1)); setOtherPos(null); }}>
            Đọc tiếp chỗ đang đọc trên điện thoại ({otherPos.percent}%)
          </button>
          <button onClick={() => setOtherPos(null)} aria-label="Bỏ qua"><X size={16} /></button>
        </div>
      )}

      {narratorActive && (
        <div className="narrator-bar" role="region" aria-label="Điều khiển giọng đọc">
          <div className="narrator-bar-info">
            <span className="narrator-bar-status">
              {narrator.status === 'loading' ? <><RefreshCw className="animate-spin" size={13} /> Đang tạo giọng...</>
                : narrator.status === 'paused' ? 'Đã tạm dừng' : 'Đang đọc'}
            </span>
            <span className="narrator-bar-where">
              {narrator.chapterOf(narrator.index ?? 0) || data?.title} · đoạn {narrator.readablePosition}/{narrator.readableCount}
              {narrator.sleepEndsAt ? <> · <Moon size={12} /> tắt sau ~{sleepLeft} phút</> : null}
            </span>
          </div>
          <div className="narrator-bar-controls">
            <button className="reader-icon-btn" onClick={narrator.prev} aria-label="Đoạn trước" title="Đoạn trước"><SkipBack size={16} /></button>
            {narrator.status === 'paused'
              ? <button className="narrator-play" onClick={narrator.resume} aria-label="Đọc tiếp"><Play size={18} /></button>
              : <button className="narrator-play" onClick={narrator.pause} aria-label="Tạm dừng"><Pause size={18} /></button>}
            <button className="reader-icon-btn" onClick={narrator.next} aria-label="Đoạn sau" title="Đoạn sau"><SkipForward size={16} /></button>
            <button className="reader-icon-btn" onClick={narrator.stop} aria-label="Dừng đọc" title="Dừng đọc"><Square size={15} /></button>
          </div>
          {narrator.error && <div className="narrator-bar-error">{narrator.error}</div>}
        </div>
      )}
    </div>
  );
}
