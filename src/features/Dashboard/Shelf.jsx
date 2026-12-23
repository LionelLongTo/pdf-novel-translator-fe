import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, Download, MoonStar, Pencil, Plus, RefreshCw, Trash2, Undo2 } from 'lucide-react';
import { api } from '../../lib/api';
import { bindingOf } from '../../lib/binding';
import { fillTiers, moveBook, moveTier, newTierId, removeTier, sameTiers, useShelfLayout } from '../../lib/shelfLayout';
import { getStatusInfo, displayName, formatEta } from '../../lib/status';
import { TonightModal } from './TonightModal';

// Kích thước khớp với .shelf-row trong index.css
const ROW_HEIGHT = 380;
const COVER_HEIGHT = 322;
const CASE_FRAME = 32; // hai thành tủ
const ROW_PADDING = 36;
const GAP = 1;
const COVER_ROOM = 290; // lúc tự chia tầng, chừa chỗ cho cuốn được rút ra
const OUT_MARGIN = [20, 24]; // lề trái, phải của cuốn được rút ra
const NARROW = 700; // hẹp hơn mức này thì tầng kệ cuộn ngang
const PLAIN_RATIO = 0.68;
const TURN = (24 * Math.PI) / 180; // góc xoay của cuốn được rút ra, khớp với .book3d
const SELECTED_KEY = 'nt-shelf-selected';
const MAX_TIERS = 60;
const DRAG_START = 6; // nhích quá chừng này mới là kéo, dưới mức này vẫn là bấm

const spineWidth = (job) => Math.max(36, Math.min(104, Math.round(24 + (job.total_pages || 0) * 0.105)));
const coverWidthOf = (job) => Math.round(COVER_HEIGHT * (job.cover_ratio || PLAIN_RATIO));
const outWidth = (job) => Math.round(coverWidthOf(job) * Math.cos(TURN) + spineWidth(job) * Math.sin(TURN));
const roomAt = (width, scale) => width / scale - CASE_FRAME - ROW_PADDING;

const compare = (a, b) => a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' });
const byTitle = (a, b) => compare(displayName(a), displayName(b));
const SORTS = {
  title: { label: 'Theo tên sách', order: byTitle },
  author: { label: 'Theo tác giả', order: (a, b) => !a.author - !b.author || compare(a.author || '', b.author || '') || byTitle(a, b) },
  color: { label: 'Theo màu gáy', order: (a, b) => bindingOf(a).hue - bindingOf(b).hue || byTitle(a, b) },
};

function toRows(books, width) {
  const rows = [[]];
  let used = 0;
  books.forEach(book => {
    const w = spineWidth(book) + GAP;
    if (rows[rows.length - 1].length && used + w > width) {
      rows.push([]);
      used = 0;
    }
    rows[rows.length - 1].push(book);
    used += w;
  });
  return rows;
}

// Chọn độ phóng để tủ sách vừa khít chiều cao màn hình; nhiều tầng quá thì giữ cỡ thường và cuộn.
// saved = null (chưa tự xếp): chia sách thành tầng theo bề rộng cửa sổ.
function arrange(saved, books, byId, width, height) {
  const tiersAt = (scale) => {
    if (saved) return saved;
    const room = roomAt(width, scale);
    return toRows(books, room - (room > NARROW ? COVER_ROOM : 0))
      .map((row, i) => ({ id: `auto-${i}`, name: '', books: row.map(b => b.id) }));
  };
  if (!width) return { tiers: tiersAt(1), scale: 1 };
  const spare = 100; // tiêu đề và khoảng trống trên dưới
  for (let scale = 1.5; scale >= 0.74; scale -= 0.05) {
    const tiers = tiersAt(scale);
    let count = boardsOf(tiers, byId, roomAt(width, scale)).length;
    if (count * ROW_HEIGHT * scale + spare <= height && (scale > 0.99 || count === 1 || (count === 2 && scale > 0.79))) {
      // Còn chỗ cho cả một tầng nữa thì thêm tầng trống
      while (!saved && (count + 1) * ROW_HEIGHT * scale + spare <= height) {
        tiers.push({ id: `auto-${count}`, name: '', books: [] });
        count += 1;
      }
      return { tiers, scale };
    }
  }
  return { tiers: tiersAt(1), scale: 1 };
}

// Mỗi tầng là một tấm ván; tầng nhiều sách hơn bề rộng tủ thì nối sang ván dưới
function boardsOf(tiers, byId, room) {
  return tiers.flatMap((tier, index) => toRows(tier.books.map(id => byId.get(id)).filter(Boolean), room)
    .map((books, part) => ({ tier, index, part, books })));
}

// Ván đã chật thì bìa của cuốn rút ra đè lên gáy bên cạnh, các cuốn khác đứng yên
function outMargins(books, job, room) {
  const widthOf = (list) => list.reduce((sum, b) => sum + spineWidth(b) + GAP, 0);
  const extra = outWidth(job) + OUT_MARGIN[0] + OUT_MARGIN[1] - spineWidth(job);
  const over = room > NARROW ? Math.max(0, extra - (room - widthOf(books))) : 0;
  const right = Math.min(over, widthOf(books.slice(books.indexOf(job) + 1)));
  return { marginLeft: OUT_MARGIN[0] - (over - right), marginRight: OUT_MARGIN[1] - right };
}

// Chỗ cuốn đang kéo sẽ đứng, tính từ con trỏ: tầng nào, trước cuốn nào
function dropTarget(room, tiers, id, pointer, ghostLeft) {
  const view = room.getBoundingClientRect();
  const y = Math.max(view.top + 1, Math.min(view.bottom - 1, pointer.y));
  const gapTo = (r) => Math.max(r.top - y, y - r.bottom, 0);
  let board = null;
  room.querySelectorAll('.shelf-row').forEach(el => {
    if (!board || gapTo(el.getBoundingClientRect()) < gapTo(board.getBoundingClientRect())) board = el;
  });
  if (!board) return null;
  const tier = tiers.find(t => t.id === board.dataset.tier);
  if (!tier) return null;
  const row = board.querySelector('.shelf-books');
  const scale = board.getBoundingClientRect().width / board.offsetWidth;
  let left = row.getBoundingClientRect().left + (parseFloat(getComputedStyle(row).paddingLeft) - row.scrollLeft) * scale;
  let last = null;
  for (const el of row.querySelectorAll('[data-book]')) {
    if (el.dataset.book === id) continue;
    const style = getComputedStyle(el);
    const span = el.getBoundingClientRect().width + (parseFloat(style.marginLeft) + parseFloat(style.marginRight) + GAP) * scale;
    if (ghostLeft < left + span / 2) return { tierId: tier.id, beforeId: el.dataset.book };
    left += span;
    last = el.dataset.book;
  }
  const others = tier.books.filter(b => b !== id);
  return { tierId: tier.id, beforeId: last ? others[others.indexOf(last) + 1] : null };
}

// Tên trên gáy: ưu tiên một dòng (chữ nhỏ nhất 16px), không vừa mới xuống dòng và thu nhỏ tiếp
function SpineTitle({ text, width, fontsReady }) {
  const boxRef = useRef(null);
  useLayoutEffect(() => {
    const box = boxRef.current;
    const label = box.firstElementChild;
    let size = 23;
    box.style.fontSize = `${size}px`;
    label.style.whiteSpace = 'nowrap';
    const style = getComputedStyle(box);
    const maxHeight = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const shrinkTo = (min) => {
      while (size > min && (label.offsetHeight > maxHeight || label.offsetWidth > width - 14)) {
        size -= 0.5;
        box.style.fontSize = `${size}px`;
      }
    };
    shrinkTo(16);
    if (label.offsetHeight > maxHeight) {
      size = 21;
      box.style.fontSize = `${size}px`;
      label.style.whiteSpace = 'normal';
      shrinkTo(10);
    }
  }, [text, width, fontsReady]);
  return <span className="spine-title" ref={boxRef}><span>{text}</span></span>;
}

// Mặt gáy: tên sách, tác giả và hoa văn ép nhũ
function SpineFace({ job, width, fontsReady }) {
  return (
    <>
      <span className="spine-rule" />
      <SpineTitle text={displayName(job)} width={width} fontsReady={fontsReady} />
      <span className="spine-mark" />
      {job.author && <span className="spine-author">{job.author}</span>}
      <span className="spine-rule is-foot" />
    </>
  );
}

function Spine({ job, selected, carried, margins, onSelect, onPress, onNudge, fontsReady }) {
  const name = displayName(job);
  const label = [name, job.author, job.read_percent > 0 && `đã đọc ${job.read_percent}%`].filter(Boolean).join(', ');
  const binding = bindingOf(job);
  const thick = spineWidth(job);
  const coverWidth = coverWidthOf(job);
  const width = selected ? outWidth(job) : thick;
  return (
    <button
      className={`spine ${selected ? 'is-out' : `cloth ${binding.className}`}${carried ? ' is-carried' : ''}`}
      style={{ ...binding.vars, ...margins, width, height: selected ? COVER_HEIGHT : binding.height }}
      onClick={() => onSelect(job.id)}
      onPointerDown={e => onPress(e, job)}
      onKeyDown={e => onNudge(e, job)}
      data-book={job.id}
      aria-keyshortcuts="Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown"
      aria-label={label}
      aria-pressed={selected}
      title={name}
    >
      {selected ? (
        <span className="book3d" style={{ '--thick': `${thick}px`, width: coverWidth, left: Math.round(thick * Math.sin(TURN)) }}>
          <span className={`book3d-spine cloth ${binding.className}`}>
            <SpineFace job={job} width={thick} fontsReady={fontsReady} />
          </span>
          <span className={`book3d-front ${job.cover_ratio ? '' : `cloth ${binding.className}`}`}>
            {job.cover_ratio
              ? <img src={api.getCoverUrl(job.id)} alt="" draggable={false} />
              : <span className="plain-cover"><strong>{name}</strong>{job.author && <span>{job.author}</span>}</span>}
          </span>
        </span>
      ) : (
        <>
          <SpineFace job={job} width={thick} fontsReady={fontsReady} />
          {job.read_percent > 0 && <span className="spine-ribbon" />}
        </>
      )}
    </button>
  );
}

// Cạnh trước của tấm ván: biển tên tầng và các nút của tầng
function TierEdge({ tier, index, count, naming, onNaming, onRename, onMove, onRemove }) {
  const cancelled = useRef(false);
  const label = tier.name || `tầng ${index + 1}`;
  return (
    <>
      {naming ? (
        <input
          className="tier-name"
          defaultValue={tier.name}
          maxLength={60}
          placeholder="Tên tầng, ví dụ Kinh dị"
          aria-label={`Tên của ${label}`}
          autoFocus
          onFocus={e => { cancelled.current = false; e.target.select(); }}
          onKeyDown={e => {
            if (e.key === 'Escape') cancelled.current = true;
            if (e.key === 'Escape' || (e.key === 'Enter' && !e.nativeEvent.isComposing)) e.currentTarget.blur();
          }}
          onBlur={e => {
            onNaming(null);
            if (!cancelled.current) onRename(e.target.value.trim());
          }}
        />
      ) : (
        <button className={`tier-name ${tier.name ? '' : 'is-blank'}`} onClick={() => onNaming(tier.id)} title="Đổi tên tầng">
          {tier.name || 'Đặt tên tầng'}
        </button>
      )}
      <span className="tier-tools">
        <button onClick={() => onMove(-1)} disabled={index === 0} title="Đưa tầng lên" aria-label={`Đưa ${label} lên`}><ArrowUp size={15} /></button>
        <button onClick={() => onMove(1)} disabled={index === count - 1} title="Đưa tầng xuống" aria-label={`Đưa ${label} xuống`}><ArrowDown size={15} /></button>
        <button onClick={onRemove} disabled={count === 1} title="Bỏ tầng (sách dồn sang tầng bên cạnh)" aria-label={`Bỏ ${label}`}><Trash2 size={15} /></button>
      </span>
    </>
  );
}

// Sách chưa dịch xong: chồng nằm ngang trên bàn dịch
function DeskBook({ job, onOpen }) {
  const status = getStatusInfo(job);
  const binding = bindingOf(job);
  const percent = Math.round(job.progress || 0);
  const eta = status.running ? formatEta(job.eta_seconds) : null;
  const label = !percent && ['pending', 'scanned'].includes(job.status) ? 'Chưa dịch' : status.label;
  const note = [percent > 0 && `${percent}%`, status.running ? eta && `còn ${eta}` : label].filter(Boolean).join(' · ');
  return (
    <button className={`desk-book cloth ${binding.className}`} style={binding.vars} onClick={() => onOpen(job.id)} title={`Mở ${displayName(job)}`}>
      <span className="desk-title">{displayName(job)}</span>
      <span className="desk-note">{note || label}</span>
      {percent > 0 && <span className="desk-progress" aria-hidden="true"><i style={{ width: `${Math.min(100, percent)}%` }} /></span>}
    </button>
  );
}

export function Shelf({ jobs, loading, error, queue, onRead, onOpen, onEdit }) {
  const roomRef = useRef(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const [fontsReady, setFontsReady] = useState(false);
  const [pickedId, setPickedId] = useState(() => localStorage.getItem(SELECTED_KEY));
  const layout = useShelfLayout();
  const [drag, setDrag] = useState(null); // cuốn đang kéo: { id, tiers, scale, x, y }
  const [naming, setNaming] = useState(null); // tầng đang đổi tên
  const ghostRef = useRef(null);
  const skipClick = useRef(false);
  const stopDrag = useRef(null);
  const refocus = useRef(null);
  const [showTonight, setShowTonight] = useState(false);

  const finished = useMemo(() => jobs.filter(j => getStatusInfo(j).done), [jobs]);
  const unfinished = useMemo(() => jobs.filter(j => !getStatusInfo(j).done), [jobs]);
  const queuedCount = jobs.filter(j => j.status === 'queued').length;

  // Cuốn được rút ra: cuốn vừa chọn, nếu chưa chọn thì cuốn đọc gần đây nhất
  const selected = finished.find(j => j.id === pickedId)
    || [...finished].sort((a, b) => (b.last_read_at || '').localeCompare(a.last_read_at || ''))[0];

  useLayoutEffect(() => {
    const measure = () => {
      const room = roomRef.current;
      const style = getComputedStyle(room);
      setSize({
        width: room.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
        height: room.clientHeight,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(roomRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let alive = true;
    document.fonts?.ready.then(() => alive && setFontsReady(true));
    return () => { alive = false; };
  }, []);

  useEffect(() => () => stopDrag.current?.(), []);

  // Chuyển tầng bằng bàn phím xong thì con trỏ bàn phím vẫn ở cuốn đó
  useLayoutEffect(() => {
    if (!refocus.current) return;
    roomRef.current.querySelector(`[data-book="${refocus.current}"]`)?.focus();
    refocus.current = null;
  });

  const select = (id) => {
    setPickedId(id);
    localStorage.setItem(SELECTED_KEY, id);
  };

  const byId = useMemo(() => new Map(finished.map(j => [j.id, j])), [finished]);
  const saved = layout.tiers && fillTiers(layout.tiers, finished.map(j => j.id), new Set(jobs.map(j => j.id)));
  const settled = arrange(saved, finished, byId, width, height);
  const { tiers, scale } = drag || settled;
  const room = roomAt(width, scale);
  const boards = width ? boardsOf(tiers, byId, room) : [];
  const carried = drag && byId.get(drag.id);

  // Kéo sách: sách trên kệ dạt ra ngay khi rê tới, thả thì lưu, Esc thì trả về chỗ cũ
  const press = (e, job) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const box = e.currentTarget.getBoundingClientRect();
    const start = { x: e.clientX, y: e.clientY };
    const pointer = { ...start };
    const thick = spineWidth(job) * scale;
    const grab = { x: Math.min(start.x - box.left, thick / 2), y: start.y - box.top };
    let live = null;
    let frame = 0;

    const place = () => {
      const x = pointer.x - grab.x;
      const y = pointer.y - grab.y;
      if (ghostRef.current) ghostRef.current.style.translate = `${x}px ${y}px`;
      const target = dropTarget(roomRef.current, settled.tiers, job.id, pointer, x);
      const next = target ? moveBook(settled.tiers, job.id, target.tierId, target.beforeId) : settled.tiers;
      if (!live || !sameTiers(next, live.tiers)) {
        live = { id: job.id, tiers: next, scale, x, y };
        setDrag(live);
      }
    };
    // Rê sát mép trên hoặc dưới thì tủ tự cuộn
    const scroll = () => {
      const view = roomRef.current.getBoundingClientRect();
      const step = pointer.y < view.top + 50 ? -9 : pointer.y > view.bottom - 50 ? 9 : 0;
      const before = roomRef.current.scrollTop;
      roomRef.current.scrollTop += step;
      if (roomRef.current.scrollTop !== before) place();
      frame = requestAnimationFrame(scroll);
    };
    const move = (ev) => {
      pointer.x = ev.clientX;
      pointer.y = ev.clientY;
      if (!live) {
        if (Math.hypot(pointer.x - start.x, pointer.y - start.y) < DRAG_START) return;
        document.body.classList.add('is-carrying');
        frame = requestAnimationFrame(scroll);
      }
      place();
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('keydown', key, true);
      cancelAnimationFrame(frame);
      document.body.classList.remove('is-carrying');
      stopDrag.current = null;
    };
    const cancel = () => {
      stop();
      setDrag(null);
    };
    const drop = () => {
      stop();
      if (!live) return;
      skipClick.current = true;
      setTimeout(() => { skipClick.current = false; }, 50);
      setDrag(null);
      if (!sameTiers(live.tiers, settled.tiers)) layout.change(live.tiers);
    };
    const key = (ev) => {
      if (ev.key !== 'Escape' || !live) return;
      ev.stopPropagation();
      cancel();
      skipClick.current = true;
      // Nút chuột còn đang giữ: bỏ qua cú bấm sinh ra khi thả
      window.addEventListener('pointerup', () => setTimeout(() => { skipClick.current = false; }, 50), { once: true });
    };
    skipClick.current = false;
    stopDrag.current?.();
    stopDrag.current = stop;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('blur', cancel);
    window.addEventListener('keydown', key, true);
  };

  // Xếp bằng bàn phím: Shift + mũi tên
  const nudge = (e, job) => {
    if (!e.shiftKey || !e.key.startsWith('Arrow') || drag) return;
    e.preventDefault();
    const at = tiers.findIndex(t => t.books.includes(job.id));
    const row = tiers[at].books.filter(id => byId.has(id));
    const i = row.indexOf(job.id);
    let next = null;
    if (e.key === 'ArrowLeft' && i > 0) next = moveBook(tiers, job.id, tiers[at].id, row[i - 1]);
    if (e.key === 'ArrowRight' && i < row.length - 1) next = moveBook(tiers, job.id, tiers[at].id, row[i + 2]);
    if (e.key === 'ArrowUp' && at > 0) next = moveBook(tiers, job.id, tiers[at - 1].id);
    if (e.key === 'ArrowDown' && at < tiers.length - 1) next = moveBook(tiers, job.id, tiers[at + 1].id);
    if (!next) return;
    refocus.current = job.id;
    layout.change(next);
  };

  const pick = (id) => { if (!skipClick.current) select(id); };

  const addTier = () => {
    const id = newTierId();
    layout.change([...tiers, { id, name: '', books: [] }]);
    setNaming(id);
  };

  const renameTier = (tier, name) => {
    if (name !== tier.name) layout.change(tiers.map(t => (t.id === tier.id ? { ...t, name } : t)));
  };

  // Tự xếp: sắp trong từng tầng; chưa chia tầng lần nào thì sắp cả tủ
  const sortBooks = (kind) => {
    const { order } = SORTS[kind];
    const next = saved
      ? tiers.map(t => ({
        ...t,
        books: [...t.books.map(id => byId.get(id)).filter(Boolean).sort(order).map(b => b.id), ...t.books.filter(id => !byId.has(id))],
      }))
      : arrange(null, [...finished].sort(order), byId, width, height).tiers;
    if (!sameTiers(next, tiers)) layout.change(next);
  };

  const reading = selected?.read_percent > 0;

  return (
    <main className="shelf-page">
      <div className="shelf-room" ref={roomRef}>
        <div className="shelf-top">
          <h1 className="shelf-heading">Kệ sách đã dịch <span>{error && !jobs.length ? '–' : finished.length}</span></h1>
          {finished.length > 0 && (
            <div className="shelf-tools">
              <span className="shelf-hint">Kéo sách để xếp chỗ</span>
              <button className="shelf-tonight" onClick={() => setShowTonight(true)}><MoonStar size={16} /> Tối nay đọc gì?</button>
              {layout.canUndo && <button onClick={layout.undo}><Undo2 size={16} /> Hoàn tác</button>}
              <select value="" onChange={e => sortBooks(e.target.value)} aria-label="Tự xếp sách trong từng tầng">
                <option value="" disabled>Tự xếp...</option>
                {Object.entries(SORTS).map(([kind, { label }]) => <option key={kind} value={kind}>{label}</option>)}
              </select>
              <button onClick={addTier} disabled={tiers.length >= MAX_TIERS}><Plus size={16} /> Thêm tầng</button>
            </div>
          )}
        </div>
        {error && (
          <div className="shelf-error" role="alert">
            <strong>Chưa tải được danh sách sách</strong>
            <span>{error} Sách đã dịch không bị xóa. Đang tự thử lại...</span>
          </div>
        )}
        <div className="bookcase" style={{ zoom: scale }}>
          {boards.map(({ tier, index, part, books }) => (
            <div className="shelf-row" key={`${tier.id}/${part}`} data-tier={tier.id}>
              <div className="shelf-books">
                {books.map(job => {
                  const out = job.id === selected?.id && job.id !== drag?.id;
                  return (
                    <Spine
                      key={job.id}
                      job={job}
                      selected={out}
                      carried={job.id === drag?.id}
                      margins={out ? outMargins(books, job, room) : undefined}
                      onSelect={pick}
                      onPress={press}
                      onNudge={nudge}
                      fontsReady={fontsReady}
                    />
                  );
                })}
                {finished.length > 0 && !books.length && <p className="shelf-empty is-hint">Kéo sách vào đây</p>}
                {index === 0 && !finished.length && !error && (
                  <p className="shelf-empty">
                    {loading && !jobs.length
                      ? <><RefreshCw className="animate-spin" size={18} /> Đang tải sách...</>
                      : 'Chưa có cuốn nào dịch xong. Sách dịch xong sẽ tự lên kệ này.'}
                  </p>
                )}
              </div>
              <div className="shelf-edge">
                {finished.length > 0 && part === 0 && (
                  <TierEdge
                    tier={tier}
                    index={index}
                    count={tiers.length}
                    naming={naming === tier.id}
                    onNaming={setNaming}
                    onRename={name => renameTier(tier, name)}
                    onMove={step => layout.change(moveTier(tiers, index, step))}
                    onRemove={() => layout.change(removeTier(tiers, index))}
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {showTonight && (
        <TonightModal
          onClose={() => setShowTonight(false)}
          onPick={select}
          onRead={id => { setShowTonight(false); onRead(id); }}
        />
      )}

      {carried && (
        <div className="carry" ref={ghostRef} style={{ translate: `${drag.x}px ${drag.y}px`, scale: drag.scale }} aria-hidden="true">
          <span
            className={`spine cloth ${bindingOf(carried).className}`}
            style={{ ...bindingOf(carried).vars, width: spineWidth(carried), height: bindingOf(carried).height }}
          >
            <SpineFace job={carried} width={spineWidth(carried)} fontsReady={fontsReady} />
          </span>
        </div>
      )}

      {(selected || unfinished.length > 0) && (
        <div className="shelf-desk">
          {selected && (
            <section className="shelf-info" aria-label="Cuốn đang chọn">
              <h2>
                {displayName(selected)}
                <button className="icon-btn" onClick={() => onEdit(selected)} title="Sửa tên sách, tác giả" aria-label="Sửa tên sách, tác giả">
                  <Pencil size={16} />
                </button>
              </h2>
              <p className="shelf-byline">
                {[selected.author, `${selected.total_pages} trang`, reading ? `đã đọc ${selected.read_percent}%` : 'chưa đọc']
                  .filter(Boolean).join(' · ')}
              </p>
              <div className="shelf-actions">
                <button className="btn btn-danger" onClick={() => onRead(selected.id)}>
                  <BookOpen size={16} /> {reading ? 'Đọc tiếp' : 'Đọc sách'}
                </button>
                <a className="btn btn-on-dark" href={api.getPdfDownloadUrl(selected.id)} target="_blank" rel="noreferrer">
                  <Download size={16} /> Tải PDF
                </a>
                <a className="btn btn-on-dark" href={api.getEpubDownloadUrl(selected.id)} target="_blank" rel="noreferrer">
                  <Download size={16} /> Tải EPUB
                </a>
                <button className="btn btn-on-dark" onClick={() => onOpen(selected.id)}>Chi tiết bản dịch</button>
              </div>
            </section>
          )}
          {unfinished.length > 0 && (
            <section className="shelf-pile" aria-label="Sách chưa dịch xong">
              <h2>
                Đang trên bàn dịch
                {queue && (queue.running > 0 || queuedCount > 0) && <span>Đang dịch {queue.running} · Chờ {queuedCount}</span>}
              </h2>
              <div className="desk-books">
                {unfinished.map(job => <DeskBook key={job.id} job={job} onOpen={onOpen} />)}
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
