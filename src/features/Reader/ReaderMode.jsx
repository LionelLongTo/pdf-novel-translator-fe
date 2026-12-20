import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback } from 'react';
import { X, List, Minus, Plus, RefreshCw, BookOpen } from 'lucide-react';
import { api } from '../../lib/api';
import { renderInline } from '../../lib/markup';

const FONT_KEY = 'nt-reader-font';
const posKey = (jobId) => `nt-reader-pos-${jobId}`;
const FONT_MIN = 16;
const FONT_MAX = 30;

/**
 * Chế độ đọc truyện: chỉ bản tiếng Việt, chữ to, mục lục chương, nhớ vị trí đang đọc (lưu trong trình duyệt).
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
  const anchorRef = useRef(null);  // đoạn cần giữ nguyên trên màn hình khi đổi cỡ chữ

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await api.getReader(jobId));
    } catch (e) {
      setError(e.message);
    }
  }, [jobId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => { localStorage.setItem(FONT_KEY, String(fontSize)); }, [fontSize]);


  const blocks = data?.blocks || [];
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
    const saved = parseInt(localStorage.getItem(posKey(jobId)), 10);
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

  // Esc để đóng, phím [ ] để đổi cỡ chữ
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { showToc ? setShowToc(false) : onClose(); }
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
      localStorage.setItem(posKey(jobId), String(firstVisibleIndex()));
    }, 300);
  };

  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
  }, []);

  return (
    <div className="reader-mode" role="dialog" aria-modal="true" aria-label="Chế độ đọc truyện">
      <header className="reader-bar">
        <button className="reader-icon-btn" onClick={() => setShowToc(v => !v)} aria-label="Mục lục" title="Mục lục" disabled={!chapters.length}>
          <List size={18} />
        </button>
        <div className="reader-title">
          <BookOpen size={16} />
          <span>{data?.title || 'Đang tải...'}</span>
        </div>
        <div className="reader-controls">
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
            <article className="reader-article" style={{ fontSize: `${fontSize}px` }}>
              <h1 className="reader-book-title">{data.title}</h1>
              {data.translated_chunks < data.total_chunks && (
                <p className="reader-note">
                  Đang đọc bản dịch dở dang: {data.translated_chunks}/{data.total_chunks} phân đoạn đã dịch xong.
                </p>
              )}
              {blocks.map((b, i) => {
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
              })}
              <div className="reader-end">— Hết phần đã dịch —</div>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
