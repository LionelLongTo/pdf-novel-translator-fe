import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, MoonStar, RefreshCw, Sparkles } from 'lucide-react';
import { AgentPicker } from '../../components/AgentPicker';
import { agentLabel, useAgent } from '../../lib/agents';
import { api } from '../../lib/api';

const MOODS = ['Ngắn thôi', 'Rùng rợn', 'Ít máu me', 'Càng bạo liệt càng tốt', 'Nhẹ đầu, dễ ngủ', 'Nhiều bí ẩn', 'Đọc nốt cuốn dở'];

/**
 * "Tối nay đọc gì?": nói tâm trạng, agent rút một cuốn trên kệ và nói lý do.
 */
export function TonightModal({ onClose, onPick, onRead }) {
  const [moods, setMoods] = useState([]);
  const [wish, setWish] = useState('');
  const [agent, setAgent] = useAgent();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [book, setBook] = useState(null);
  const [skip, setSkip] = useState([]);
  const [askedFor, setAskedFor] = useState('');
  const alive = useRef(true);
  const mood = [...moods, wish.trim()].filter(Boolean).join(', ');
  const changed = mood !== askedFor; // đổi ý sau khi đã có gợi ý: mời chọn lại

  useEffect(() => {
    alive.current = true;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { alive.current = false; window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  const ask = async (skipped) => {
    setBusy(true);
    setError(null);
    try {
      const found = await api.pickTonight({ mood, skip: skipped, agent });
      if (!alive.current) return;
      setBook(found);
      setAskedFor(mood);
      setSkip(skipped);
      onPick(found.id);
    } catch (e) {
      if (alive.current) setError(e.message);
    }
    if (alive.current) setBusy(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form
        className="modal-card tonight" role="dialog" aria-modal="true" aria-labelledby="tonight-title"
        onClick={e => e.stopPropagation()} onSubmit={e => { e.preventDefault(); if (!busy) ask([]); }}
      >
        <h2 id="tonight-title" className="modal-title"><MoonStar size={18} /> Tối nay đọc gì?</h2>
        <div className="modal-body">
          <div className="narrator-filters" role="group" aria-label="Tâm trạng tối nay">
            {MOODS.map(m => (
              <button
                key={m} type="button" className={`chip ${moods.includes(m) ? 'is-on' : ''}`} aria-pressed={moods.includes(m)} disabled={busy}
                onClick={() => setMoods(list => (list.includes(m) ? list.filter(x => x !== m) : [...list, m]))}
              >
                {m}
              </button>
            ))}
          </div>
          <input
            className="form-input" value={wish} maxLength={200} disabled={busy} autoFocus onChange={e => setWish(e.target.value)}
            placeholder="Hoặc nói theo ý bạn: trời mưa, muốn sợ một chút..." aria-label="Bạn muốn đọc gì tối nay (không bắt buộc)"
          />
          <AgentPicker value={agent} onChange={setAgent} disabled={busy} label="Agent gợi ý" />

          {error && <p className="narrator-error" role="alert">{error}</p>}
          {book && (
            <div className={`tonight-book ${busy ? 'is-old' : ''}`} aria-live="polite">
              <img src={api.getCoverUrl(book.id)} alt="" onError={e => { e.currentTarget.hidden = true; }} />
              <div>
                <h3>{book.title}</h3>
                <p className="tonight-facts">
                  {[book.author, `khoảng ${book.hours} giờ đọc`, book.read_percent > 0 && `đã đọc ${book.read_percent}%`].filter(Boolean).join(' · ')}
                </p>
                <p className="tonight-why">{book.why}</p>
                {book.heads_up && <p className="tonight-note"><strong>Báo trước:</strong> {book.heads_up}</p>}
                <small>{agentLabel(book.agent)} gợi ý</small>
              </div>
            </div>
          )}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Đóng</button>
          {book && !busy && changed && <button type="submit" className="btn btn-secondary">Chọn lại</button>}
          {book && !busy && !changed && book.left > 0 && (
            <button type="button" className="btn btn-secondary" onClick={() => ask([...skip, book.id])}>Cuốn khác</button>
          )}
          {(!book || busy) ? (
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? <><RefreshCw className="animate-spin" size={15} /> Đang chọn, khoảng 10 giây...</> : <><Sparkles size={15} /> Chọn cho tôi</>}
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => onRead(book.id)}><BookOpen size={15} /> Đọc luôn</button>
          )}
        </div>
      </form>
    </div>
  );
}
