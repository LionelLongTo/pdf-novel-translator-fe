import React, { useState } from 'react';
import { CloudRain, Flame, LampDesk, Music, Play, RefreshCw, Sparkles, X } from 'lucide-react';

const SCENES = [
  { label: 'Đêm mưa', icon: CloudRain, set: { lamp: true, rain: true, fire: false } },
  { label: 'Bên lò sưởi', icon: Flame, set: { lamp: true, rain: false, fire: true } },
  { label: 'Mưa và lò sưởi', icon: LampDesk, set: { lamp: true, rain: true, fire: true } },
  { label: 'Tắt hết', icon: X, set: { lamp: false, rain: false, fire: false } },
];

const AGENTS = [
  { id: 'haiku', label: 'Claude Haiku' },
  { id: 'hydrogen', label: 'Gemini Hydrogen' },
];

function Level({ icon: Icon, label, on, value, min = 5, slider, onToggle, onValue }) {
  return (
    <div className="amb-level">
      <label className="amb-switch">
        <input type="checkbox" checked={on} onChange={e => onToggle(e.target.checked)} />
        <Icon size={16} /> {label}
      </label>
      <input
        type="range" min={min} max="100" value={value} disabled={!on}
        aria-label={slider} onChange={e => onValue(Number(e.target.value))}
      />
    </div>
  );
}

/**
 * Bảng "Không khí đọc": đèn bàn, tiếng mưa, lò sưởi và nhạc do agent chọn theo cuốn sách.
 */
export function AmbiencePanel({ settings, update, book, onClose }) {
  const [wish, setWish] = useState('');
  const { music, picking, error } = book;
  const isScene = (set) => Object.entries(set).every(([k, v]) => settings[k] === v);
  const agentLabel = (id) => AGENTS.find(a => a.id === id)?.label;

  return (
    <aside className="narrator-panel" aria-label="Không khí đọc">
      <div className="narrator-head">
        <span><LampDesk size={16} /> Không khí đọc</span>
        <button className="reader-icon-btn" onClick={onClose} aria-label="Đóng bảng không khí đọc"><X size={16} /></button>
      </div>

      <div className="narrator-section">
        <div className="narrator-filters" role="group" aria-label="Chọn nhanh">
          {SCENES.map(({ label, icon: Icon, set }) => (
            <button key={label} className={`chip ${isScene(set) ? 'is-on' : ''}`} aria-pressed={isScene(set)} onClick={() => update(set)}>
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>
        <Level
          icon={LampDesk} label="Đèn bàn" slider="Độ sáng của đèn" min={10}
          on={settings.lamp} value={settings.glow}
          onToggle={lamp => update({ lamp })} onValue={glow => update({ glow })}
        />
        <Level
          icon={CloudRain} label="Tiếng mưa" slider="Âm lượng tiếng mưa"
          on={settings.rain} value={settings.rainVolume}
          onToggle={rain => update({ rain })} onValue={rainVolume => update({ rainVolume })}
        />
        <Level
          icon={Flame} label="Lò sưởi" slider="Âm lượng lò sưởi"
          on={settings.fire} value={settings.fireVolume}
          onToggle={fire => update({ fire })} onValue={fireVolume => update({ fireVolume })}
        />
      </div>

      <form className="narrator-section" onSubmit={e => { e.preventDefault(); if (!picking) book.pick(settings.agent, wish); }}>
        <span className="form-label"><Music size={14} /> Nhạc theo cuốn sách</span>
        <div className="narrator-filters" role="radiogroup" aria-label="Agent chọn nhạc">
          {AGENTS.map(a => (
            <button
              key={a.id} type="button" role="radio" aria-checked={settings.agent === a.id} disabled={!!picking}
              className={`chip ${settings.agent === a.id ? 'is-on' : ''}`} onClick={() => update({ agent: a.id })}
            >
              {a.label}
            </button>
          ))}
        </div>
        <input
          className="form-input" value={wish} maxLength={200} disabled={!!picking}
          onChange={e => setWish(e.target.value)}
          placeholder="Muốn gì thêm? Ví dụ: chỉ piano, chậm" aria-label="Ý muốn thêm khi chọn nhạc (không bắt buộc)"
        />
        <button className="btn btn-primary btn-sm" type="submit" disabled={!!picking}>
          {picking
            ? <><RefreshCw className="animate-spin" size={14} /> {agentLabel(picking)} đang tìm nhạc...</>
            : <><Sparkles size={14} /> {music ? 'Chọn nhạc khác' : 'Chọn nhạc cho cuốn này'}</>}
        </button>
        {picking
          ? <p className="narrator-hint">Thường mất 30 giây tới 1 phút. Bạn cứ đọc tiếp, chọn xong nhạc sẽ tự phát.</p>
          : !music && <p className="narrator-hint">Agent dựa vào tên sách và đoạn đang đọc để tìm nhạc không lời trên YouTube.</p>}
        {error && <p className="narrator-error" role="alert">{error}</p>}
      </form>

      {music && (
        <div className="narrator-section">
          {music.mood && <p className="amb-mood">{music.mood}</p>}
          <label className="form-label" htmlFor="amb-music">Âm lượng nhạc</label>
          <input
            id="amb-music" type="range" min="5" max="100" value={settings.musicVolume}
            onChange={e => update({ musicVolume: Number(e.target.value) })}
          />
          <div className="amb-tracks">
            {music.tracks.map((t, i) => (
              <button
                key={t.id} className={`amb-track ${book.index === i ? 'is-playing' : ''}`}
                aria-current={book.index === i || undefined} onClick={() => { book.setError(null); book.play(i); }}
              >
                {book.index === i ? <Music size={15} /> : <Play size={15} />}
                <span>
                  <strong>{t.title}</strong>
                  <small>{[t.channel, t.why].filter(Boolean).join(' · ')}</small>
                </span>
              </button>
            ))}
          </div>
          <p className="narrator-hint">{agentLabel(music.agent)} chọn. Bấm vào một bài để nghe.</p>
        </div>
      )}
    </aside>
  );
}
