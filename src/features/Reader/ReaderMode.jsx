import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback } from 'react';
import { X, List, Minus, Plus, RefreshCw, BookOpen, Headphones, Play, Pause, SkipBack, SkipForward, Square, Moon, LampDesk, MessageCircleQuestion, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../../lib/api';
import { renderInline } from '../../lib/markup';
import { useNarrator } from './useNarrator';
import { NarratorPanel } from './NarratorPanel';
import { useAmbience } from './useAmbience';
import { useBookMusic } from './useBookMusic';
import { AmbiencePanel } from './AmbiencePanel';
import { NightScene } from './NightScene';
import { MusicDock } from './MusicDock';
import { useAsk } from './useAsk';
import { AskPanel } from './AskPanel';
import { ViewMenu } from './ViewMenu';
import { VIEWS, isPaged, measurePages, visibleRange } from './readerView';
import { useAutoScroll, SPEED_MIN, SPEED_MAX } from './useAutoScroll';

const FONT_KEY = 'nt-reader-font';
const VIEW_KEY = 'nt-reader-view';
const SPREAD_MIN = 980; // hẹp hơn mức này thì chế độ hai trang hiện một trang
const posKey = (jobId) => `nt-reader-pos-${jobId}`;
const FONT_MIN = 16;
const FONT_MAX = 30;

/**
 * Chế độ đọc truyện: chỉ bản tiếng Việt, chữ to, mục lục chương, nhớ vị trí đang đọc
 * (lưu ở backend để đọc tiếp trên điện thoại, kèm một bản trong trình duyệt).
 * startIndex: mở ngay ở đoạn này (bấm vào một chương ở trang chi tiết); startPanel: mở sẵn bảng 'narrator' hoặc 'ask'.
 */
export function ReaderMode({ jobId, startIndex, startPanel = null, onClose }) {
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
  const [panel, setPanel] = useState(startPanel); // bảng đang mở bên phải: 'narrator' | 'ambience' | 'ask'
  const [away, setAway] = useState(null); // đang xem đoạn khác: { first, last } là chỗ đang đọc thật, landing: đoạn vừa nhảy tới
  const awayRef = useRef(null);
  awayRef.current = away;
  const [view, setView] = useState(() => {
    const saved = localStorage.getItem(VIEW_KEY);
    return VIEWS.some(v => v.id === saved) ? saved : 'scroll';
  });
  const paged = isPaged(view);
  const [columns, setColumns] = useState(1);
  const [sheet, setSheet] = useState({ page: 0, total: 1 }); // trang đang mở khi lật trang (hai trang mở tính là một)
  const pageRef = useRef(0);
  const placeRef = useRef(0); // đoạn đầu trang đang mở: đổi cỡ cửa sổ thì giữ nguyên đoạn này
  const pagedRef = useRef(paged);
  pagedRef.current = paged;
  const bodyRef = useRef(null);
  const wheelAt = useRef(0);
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
  const asked = useAsk(jobId);
  // Đang nghe đọc truyện thì trang cuộn theo giọng đọc, không tự cuộn nữa
  const auto = useAutoScroll({ boxRef: scrollRef, active: view === 'auto', hold: speaking, fontSize });
  const ambienceOn = ambience.lamp || ambience.rain || ambience.fire || !!music.track;
  const chapters = useMemo(
    () => blocks.map((b, i) => ({ ...b, index: i })).filter(b => b.type === 'h'),
    [blocks]
  );

  const firstVisibleIndex = () => (scrollRef.current ? visibleRange(scrollRef.current, pagedRef.current, pageRef.current).first : 0);
  const lastVisibleIndex = () => (scrollRef.current ? visibleRange(scrollRef.current, pagedRef.current, pageRef.current).last : 0);
  const nodeAt = (index) => scrollRef.current?.querySelector(`[data-bi="${index}"]`);

  // Mở trang số n. Chỉ chạy hiệu ứng khi lật sang trang kề bên
  const showPage = (n, animate = false) => {
    const pages = scrollRef.current && measurePages(scrollRef.current);
    if (!pages) return;
    const page = Math.min(Math.max(n, 0), pages.total - 1);
    pageRef.current = page;
    pages.article.style.transition = animate ? '' : 'none';
    pages.article.style.transform = `translateX(${-page * pages.step}px)`;
    setSheet({ page, total: pages.total });
    setReadPct(pages.total > 1 ? Math.round((page / (pages.total - 1)) * 100) : 100);
  };

  const turnPage = (delta) => {
    showPage(pageRef.current + delta, true);
    placeRef.current = firstVisibleIndex();
    keepPlace();
  };

  // Xem lại đoạn mà agent dẫn ra: nhớ chỗ đang đọc để quay lại, trong lúc đó không lưu vị trí mới
  const showBlock = (index) => {
    if (!away) setAway({ first: firstVisibleIndex(), last: lastVisibleIndex() });
    const node = nodeAt(index);
    if (!node) return;
    if (paged) scrollToBlock(index);
    else node.scrollIntoView({ block: 'center' });
    node.classList.remove('is-found');
    void node.offsetWidth; // chạy lại hiệu ứng khi bấm lần nữa
    node.classList.add('is-found');
  };
  const comeBack = () => {
    scrollToBlock(away.first);
    setAway(null);
  };

  const scrollToBlock = (index, smooth = false) => {
    const node = nodeAt(index);
    if (!node) return;
    if (!pagedRef.current) {
      node.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
      return;
    }
    showPage(measurePages(scrollRef.current).pageOf(node));
    placeRef.current = index;
    keepPlace();
  };

  // Khôi phục vị trí đọc lần trước (một lần, sau khi nội dung đã hiện)
  useEffect(() => {
    if (!blocks.length || restoredRef.current) return;
    restoredRef.current = true;
    const saved = syncRef.current.index ?? parseInt(localStorage.getItem(posKey(jobId)), 10);
    const target = startIndex ?? saved;
    if (Number.isFinite(target)) {
      // Mở ở chương khác chỗ đang đọc: giữ chỗ cũ để quay lại được, đọc tiếp một lúc mới tính là chỗ mới
      if (startIndex > 0 && saved > 0 && Math.abs(saved - startIndex) > 20) setAway({ first: saved, last: saved, landing: startIndex });
      placeRef.current = Math.min(target, blocks.length - 1);
      requestAnimationFrame(() => scrollToBlock(placeRef.current));
    }
  }, [blocks.length, jobId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Đổi cỡ chữ thì giữ nguyên đoạn đang đọc: nhớ đoạn đó, cuộn lại sau khi đã vẽ xong với cỡ chữ mới
  const changeFont = (delta) => {
    if (anchorRef.current === null) anchorRef.current = paged ? placeRef.current : firstVisibleIndex();
    setFontSize(f => Math.min(FONT_MAX, Math.max(FONT_MIN, f + delta)));
  };

  const changeView = (next) => {
    anchorRef.current = paged ? placeRef.current : firstVisibleIndex();
    localStorage.setItem(VIEW_KEY, next);
    setView(next);
    auto.setRunning(next === 'auto');
  };

  useLayoutEffect(() => {
    const box = scrollRef.current;
    if (anchorRef.current === null || !box) return;
    const article = box.querySelector('.reader-article');
    if (article && !paged) article.style.transform = '';
    box.scrollTop = 0;
    scrollToBlock(anchorRef.current);
    anchorRef.current = null;
  }, [fontSize, view]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lật trang: chia lại trang khi đổi cỡ cửa sổ, mở / đóng bảng bên phải, hoặc phông chữ vừa tải xong
  useLayoutEffect(() => {
    if (!paged || !blocks.length) return undefined;
    let alive = true;
    const fit = () => {
      if (!alive || !scrollRef.current) return;
      const stage = bodyRef.current.querySelector('.reader-stage');
      const style = getComputedStyle(stage);
      const room = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      setColumns(view === 'spread' && room >= SPREAD_MIN ? 2 : 1);
      const node = nodeAt(placeRef.current);
      if (node) showPage(measurePages(scrollRef.current).pageOf(node));
    };
    const watcher = new ResizeObserver(fit);
    watcher.observe(scrollRef.current);
    watcher.observe(bodyRef.current);
    fit();
    document.fonts?.ready.then(fit);
    return () => { alive = false; watcher.disconnect(); };
  }, [paged, view, columns, blocks]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tô sáng đoạn đang đọc (đổi class trực tiếp để không phải vẽ lại cả nghìn đoạn) và tự cuộn theo
  useEffect(() => {
    const box = scrollRef.current;
    if (!box) return;
    box.querySelectorAll('.is-reading').forEach(n => n.classList.remove('is-reading'));
    if (narrator.index === null || !narratorActive) return;
    const node = box.querySelector(`[data-bi="${narrator.index}"]`);
    if (!node) return;
    node.classList.add('is-reading');
    if (narrator.settings.autoScroll && paged) {
      if (measurePages(box).pageOf(node) !== pageRef.current) scrollToBlock(narrator.index);
    } else if (narrator.settings.autoScroll) {
      const r = node.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      if (r.top < b.top + 40 || r.bottom > b.bottom - 120) node.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [narrator.index, narratorActive, narrator.settings.autoScroll]); // eslint-disable-line react-hooks/exhaustive-deps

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
      if (e.target.closest?.('input, textarea, select') || e.ctrlKey || e.altKey || e.metaKey) return;
      const onButton = e.target.closest?.('button, a, summary'); // phím cách trên một nút là bấm nút đó
      if (paged) {
        const turn = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key] || (e.key === ' ' && !onButton && (e.shiftKey ? -1 : 1));
        if (turn) { e.preventDefault(); turnPage(turn); }
      } else if (view === 'auto' && e.key === ' ' && !onButton) {
        e.preventDefault();
        auto.setRunning(!auto.running);
      }
      if (e.key === '[') changeFont(-1);
      if (e.key === ']') changeFont(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // đăng ký lại mỗi lần vẽ để dùng changeFont/showToc mới nhất

  // Lưu chỗ đang đọc sau khi dừng cuộn / lật trang nửa giây
  const keepPlace = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const box = scrollRef.current;
      if (!box) return;
      const index = pagedRef.current ? placeRef.current : firstVisibleIndex();
      const visit = awayRef.current;
      if (visit) {
        if (visit.landing === undefined || Math.abs(index - visit.landing) <= 20) return;
        setAway(null);
      }
      localStorage.setItem(posKey(jobId), String(index));
      const sync = syncRef.current;
      if (index === sync.index) return;
      sync.index = index;
      const max = box.scrollHeight - box.clientHeight;
      const pages = pagedRef.current ? measurePages(box) : null;
      const done = pages ? (pages.total > 1 ? pageRef.current / (pages.total - 1) : 1) : max > 0 ? box.scrollTop / max : 1;
      api.savePosition(jobId, index, Math.min(100, Math.round(done * 100)))
        .then(p => { sync.stamp = p.updated_at; }, () => { sync.index = null; }); // lỗi: lần sau lưu lại
    }, 500);
  };

  const onScroll = () => {
    const box = scrollRef.current;
    if (!box) return;
    if (paged) {
      // Trình duyệt tự cuộn (Ctrl+F, bôi đen kéo sang trang kế): đổi thành lật tới trang đó
      if (box.scrollLeft) {
        const jump = Math.round(box.scrollLeft / measurePages(box).step);
        box.scrollLeft = 0;
        if (jump) turnPage(jump);
      }
      box.scrollTop = 0;
      return;
    }
    const max = box.scrollHeight - box.clientHeight;
    setReadPct(max > 0 ? Math.round((box.scrollTop / max) * 100) : 100);
    keepPlace();
  };

  const onWheel = (e) => {
    if (!paged || Math.abs(e.deltaY) < 4 || e.ctrlKey || e.timeStamp - wheelAt.current < 320) return;
    wheelAt.current = e.timeStamp;
    turnPage(e.deltaY > 0 ? 1 : -1);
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
            className={`reader-icon-btn ${panel === 'ask' ? 'is-on' : ''}`}
            onClick={() => togglePanel('ask')}
            aria-label="Hỏi chuyện cuốn sách" title="Hỏi chuyện cuốn sách (không lộ kết)" disabled={!blocks.length}
          >
            <MessageCircleQuestion size={17} />
          </button>
          <button
            className={`reader-icon-btn ${panel === 'ambience' || ambienceOn ? 'is-on' : ''}`}
            onClick={() => togglePanel('ambience')}
            aria-label="Không khí đọc: đèn, mưa, lò sưởi, nhạc" title="Không khí đọc: đèn, mưa, lò sưởi, nhạc"
          >
            <LampDesk size={17} />
          </button>
          <ViewMenu view={view} onChange={changeView} disabled={!blocks.length} />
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

      <div className={`reader-body ${paged && panel ? 'has-panel' : ''}`} ref={bodyRef}>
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

        {panel === 'ask' && (
          <AskPanel
            book={asked} percent={blocks.length ? readPct : 0}
            getIndex={() => away?.last ?? lastVisibleIndex()}
            onJump={showBlock} onClose={() => setPanel(null)}
          />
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

        <div className={`reader-stage ${paged ? 'is-paged' : ''} ${paged && columns === 2 ? 'is-spread' : ''}`}>
          {paged && (
            <button className="page-turn" onClick={() => turnPage(-1)} disabled={sheet.page === 0} aria-label="Trang trước" title="Trang trước (←)"><ChevronLeft size={30} /></button>
          )}
          <div className="reader-leaf">
            <div className="reader-scroll" ref={scrollRef} onScroll={onScroll} onWheel={onWheel}>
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
            {paged && blocks.length > 0 && (
              <div className="page-number">
                <span>{sheet.page * columns + 1}</span>
                {columns === 2 && <span>{sheet.page * 2 + 2}</span>}
              </div>
            )}
          </div>
          {paged && (
            <button className="page-turn" onClick={() => turnPage(1)} disabled={sheet.page >= sheet.total - 1} aria-label="Trang sau" title="Trang sau (→)"><ChevronRight size={30} /></button>
          )}
        </div>
      </div>

      {view === 'auto' && !narratorActive && blocks.length > 0 && (
        <div className="auto-bar" role="group" aria-label="Tự cuộn">
          <button className="auto-play" onClick={() => auto.setRunning(!auto.running)}>
            {auto.running ? <><Pause size={17} /> Dừng cuộn</> : <><Play size={17} /> Tự cuộn</>}
          </button>
          <button className="reader-icon-btn" onClick={() => auto.setSpeed(auto.speed - 1)} disabled={auto.speed <= SPEED_MIN} aria-label="Cuộn chậm hơn" title="Chậm hơn"><Minus size={16} /></button>
          <span>Tốc độ {auto.speed}</span>
          <button className="reader-icon-btn" onClick={() => auto.setSpeed(auto.speed + 1)} disabled={auto.speed >= SPEED_MAX} aria-label="Cuộn nhanh hơn" title="Nhanh hơn"><Plus size={16} /></button>
        </div>
      )}

      {away && (
        <div className="reader-jump" role="status">
          <button onClick={comeBack}>Quay lại chỗ đang đọc</button>
          <button onClick={() => setAway(null)} aria-label="Đọc tiếp từ đây" title="Đọc tiếp từ đây"><X size={16} /></button>
        </div>
      )}

      {otherPos && !away && (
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
              {narrator.status === 'paused' ? 'Đã tạm dừng'
                : narrator.identifying ? <><RefreshCw className="animate-spin" size={13} /> Đang xem ai nói câu nào, khoảng 10 giây...</>
                  : narrator.speaker ? `${narrator.speaker} đang nói`
                    : narrator.status === 'loading' ? <><RefreshCw className="animate-spin" size={13} /> Đang tạo giọng...</> : 'Đang đọc'}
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
