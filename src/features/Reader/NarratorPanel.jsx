import React, { useEffect, useMemo, useState } from 'react';
import { Play, Square, RefreshCw, Headphones, X, Skull, Drama } from 'lucide-react';
import { AgentPicker } from '../../components/AgentPicker';

const FILTERS = [
  { id: 'horror', label: 'Gợi ý cho kinh dị' },
  { id: 'all', label: 'Tất cả' },
  { id: 'male', label: 'Nam' },
  { id: 'female', label: 'Nữ' },
];

const SLEEP_OPTIONS = [0, 15, 30, 45, 60, 90];

/**
 * Bảng chọn giọng đọc: engine, giọng (nghe thử từng giọng), tốc độ, giọng trầm, hẹn giờ tắt.
 */
export function NarratorPanel({ narrator, onClose, onReadFromView }) {
  const { settings, setSettings, preview, previewing, error, savedPosition, sleepEndsAt, setSleep, playFrom } = narrator;
  const { engines, enginesError: loadError, loadEngines, cast, castOn, castVoices } = narrator;
  const [filter, setFilter] = useState('horror');
  const [browserVoices, setBrowserVoices] = useState([]);

  useEffect(() => { loadEngines(); }, [loadEngines]);
  useEffect(() => { if (castOn) cast.loadKnown(); }, [castOn]); // eslint-disable-line react-hooks/exhaustive-deps

  // Giọng tiếng Việt có sẵn trong trình duyệt
  useEffect(() => {
    if (!window.speechSynthesis) return undefined;
    const update = () => setBrowserVoices(window.speechSynthesis.getVoices().filter(v => /^vi/i.test(v.lang)));
    update();
    window.speechSynthesis.addEventListener('voiceschanged', update);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', update);
  }, []);

  const allEngines = useMemo(() => {
    const list = (engines || []).map(e => ({ ...e }));
    list.push({
      id: 'browser',
      label: 'Giọng của trình duyệt',
      description: 'Không cần cài gì; giọng tùy trình duyệt (Edge có giọng tự nhiên hơn Chrome).',
      available: browserVoices.length > 0,
      error: browserVoices.length ? null : 'Trình duyệt này không có giọng tiếng Việt.',
      voices: browserVoices.map(v => ({
        name: v.name, description: v.localService ? 'Cài trên máy' : 'Trực tuyến', gender: '', recommended_horror: false,
      })),
    });
    return list;
  }, [engines, browserVoices]);

  const engine = allEngines.find(e => e.id === settings.engine) || allEngines[0];
  const voices = (engine?.voices || []).filter(v => {
    if (filter === 'horror') return v.recommended_horror || engine.id === 'browser';
    if (filter === 'male') return v.gender === 'male';
    if (filter === 'female') return v.gender === 'female';
    return true;
  });

  // Chọn engine khác: tự chọn giọng gợi ý đầu tiên của engine đó
  const chooseEngine = (id) => {
    const e = allEngines.find(x => x.id === id);
    const keep = e?.voices.some(v => v.name === settings.voice);
    const pick = keep ? settings.voice : (e?.voices.find(v => v.recommended_horror) || e?.voices[0])?.name;
    setSettings({ engine: id, voice: pick || settings.voice });
  };

  const sleepLeft = sleepEndsAt ? Math.max(0, Math.round((sleepEndsAt - Date.now()) / 60000)) : 0;

  return (
    <aside className="narrator-panel" aria-label="Cài đặt giọng đọc">
      <div className="narrator-head">
        <span><Headphones size={16} /> Giọng đọc truyện</span>
        <button className="reader-icon-btn" onClick={onClose} aria-label="Đóng bảng giọng đọc"><X size={16} /></button>
      </div>

      <div className="narrator-section">
        <div className="narrator-actions">
          <button className="btn btn-primary btn-sm" onClick={onReadFromView}>
            <Play size={14} /> Đọc từ đoạn đang xem
          </button>
          {savedPosition !== null && (
            <button className="btn btn-secondary btn-sm" onClick={() => playFrom(savedPosition)}>
              Nghe tiếp chỗ cũ
            </button>
          )}
        </div>
        <p className="narrator-hint">Hoặc bấm vào bất kỳ đoạn nào trong truyện để đọc từ đó.</p>
      </div>

      <div className="narrator-section">
        <label className="form-label" htmlFor="nar-engine">Bộ đọc</label>
        <select id="nar-engine" className="form-select" value={settings.engine} onChange={(e) => chooseEngine(e.target.value)}>
          {allEngines.map(e => (
            <option key={e.id} value={e.id} disabled={!e.available}>
              {e.label}{e.available ? '' : ' (chưa dùng được)'}
            </option>
          ))}
        </select>
        {engine && <p className="narrator-hint">{engine.description}</p>}
        {engine?.error && <p className="narrator-error">{engine.error}</p>}
        {!engines && <p className="narrator-hint"><RefreshCw className="animate-spin" size={12} /> Đang nạp danh sách giọng (lần đầu có thể mất khoảng 1 phút)...</p>}
        {loadError && (
          <p className="narrator-error">{loadError} <button className="link-btn" onClick={loadEngines}>Thử lại</button></p>
        )}
      </div>

      <div className="narrator-section">
        <label className="check-row cast-switch">
          <input
            type="checkbox" checked={castOn} disabled={settings.engine === 'browser'}
            onChange={e => { cast.retry(); setSettings({ cast: e.target.checked }); }}
          />
          <span><strong><Drama size={15} /> Phân vai</strong> Mỗi nhân vật một giọng, như kịch truyền thanh</span>
        </label>
        {settings.engine === 'browser' && <p className="narrator-hint">Chỉ dùng được với bộ đọc VieNeu.</p>}
        {castOn && (
          <>
            <AgentPicker value={settings.agent} onChange={agent => setSettings({ agent })} label="Agent nhận xem ai đang nói" />
            {cast.error && (
              <p className="narrator-error" role="alert">
                {cast.error} Tạm đọc bằng giọng dẫn chuyện. <button className="link-btn" onClick={cast.retry}>Thử lại</button>
              </p>
            )}
            {cast.characters.length === 0
              ? <p className="narrator-hint">Bấm đọc: agent xem trước từng quãng để biết ai nói câu nào, lần đầu chờ khoảng 10 giây.</p>
              : (
                <ul className="cast-list" aria-label="Giọng của từng nhân vật">
                  {cast.characters.map(({ name, gender }) => {
                    const voice = castVoices[name];
                    const key = `${engine.id}|${voice}`;
                    return (
                      <li key={name} className={narrator.speaker === name ? 'is-speaking' : ''}>
                        <span className="cast-name" title={name}>{name}{name === cast.narrator && <small> kể chuyện</small>}</span>
                        <select className="form-select" value={voice} onChange={e => narrator.pickVoice(name, e.target.value)} aria-label={`Giọng của ${name}`}>
                          {[gender, gender === 'male' ? 'female' : 'male'].map(g => (
                            <optgroup key={g} label={g === 'male' ? 'Giọng nam' : 'Giọng nữ'}>
                              {(engine.voices || []).filter(v => v.gender === g).map(v => <option key={v.name} value={v.name}>{v.name}</option>)}
                            </optgroup>
                          ))}
                        </select>
                        <button
                          className="voice-try" onClick={() => preview(engine.id, voice)}
                          aria-label={previewing === key ? `Dừng nghe thử giọng của ${name}` : `Nghe thử giọng của ${name}`} title="Nghe thử"
                        >
                          {previewing === key ? <Square size={13} /> : <Play size={13} />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
          </>
        )}
      </div>

      <div className="narrator-section narrator-voices">
        {castOn && <span className="form-label">Giọng dẫn chuyện</span>}
        <div className="narrator-filters" role="group" aria-label="Lọc giọng">
          {FILTERS.map(f => (
            <button key={f.id} className={`chip ${filter === f.id ? 'is-on' : ''}`} onClick={() => setFilter(f.id)}>
              {f.id === 'horror' && <Skull size={12} />} {f.label}
            </button>
          ))}
        </div>
        <div className="voice-list">
          {voices.length === 0 && <div className="narrator-hint">Không có giọng nào khớp bộ lọc.</div>}
          {voices.map(v => {
            const key = `${engine.id}|${v.name}`;
            const selected = settings.voice === v.name;
            return (
              <div key={key} className={`voice-row ${selected ? 'is-selected' : ''}`}>
                <label className="voice-pick">
                  <input
                    type="radio"
                    name="narrator-voice"
                    checked={selected}
                    onChange={() => setSettings({ voice: v.name })}
                  />
                  <span className="voice-name">
                    {v.name} {v.recommended_horror && <span className="voice-tag" title="Phong cách kể chuyện / đọc truyện">kể chuyện</span>}
                  </span>
                  <span className="voice-desc">{v.description}</span>
                </label>
                <button
                  className="voice-try"
                  onClick={() => preview(engine.id, v.name)}
                  aria-label={previewing === key ? `Dừng nghe thử ${v.name}` : `Nghe thử ${v.name}`}
                  title="Nghe thử một đoạn kinh dị ngắn"
                >
                  {previewing === key ? <Square size={13} /> : <Play size={13} />}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="narrator-section">
        <label className="form-label" htmlFor="nar-rate">Tốc độ: {settings.rate.toFixed(2)}×</label>
        <input
          id="nar-rate" type="range" min="0.7" max="1.6" step="0.05"
          value={settings.rate}
          onChange={(e) => setSettings({ rate: parseFloat(e.target.value) })}
        />
        <label className="check-row">
          <input type="checkbox" checked={settings.deep} onChange={(e) => setSettings({ deep: e.target.checked })} />
          Giọng trầm, rùng rợn (hạ cao độ, chậm lại một chút)
        </label>
        <label className="check-row">
          <input type="checkbox" checked={settings.autoScroll} onChange={(e) => setSettings({ autoScroll: e.target.checked })} />
          Tự cuộn theo đoạn đang đọc
        </label>
        <label className="form-label" htmlFor="nar-sleep">Hẹn giờ tắt {sleepEndsAt ? `(còn ~${sleepLeft} phút)` : ''}</label>
        <select id="nar-sleep" className="form-select" defaultValue="0" onChange={(e) => setSleep(parseInt(e.target.value, 10))}>
          {SLEEP_OPTIONS.map(m => <option key={m} value={m}>{m ? `${m} phút` : 'Không hẹn giờ'}</option>)}
        </select>
      </div>

      {error && <p className="narrator-error">{error}</p>}
    </aside>
  );
}
