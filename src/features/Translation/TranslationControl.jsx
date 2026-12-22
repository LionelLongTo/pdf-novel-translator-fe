import React from 'react';
import { Sliders, AlertCircle, Play, Pause, RotateCcw, CheckCircle2 } from 'lucide-react';
import { ProgressBar } from '../../components/ProgressBar';
import { ProviderModelFields } from '../../components/ProviderModelFields';
import { SOURCE_LANGUAGES } from '../../lib/languages';

export function TranslationControl({ 
  activeJob, 
  statusInfo = {},
  toneStyle, 
  setToneStyle, 
  customInstructions, 
  setCustomInstructions, 
  translatorProvider,
  setTranslatorProvider,
  translatorModel,
  setTranslatorModel,
  envDefaults,
  sourceLanguage,
  setSourceLanguage,
  onStart, 
  onPause, 
  onResetClick 
}) {
  // Chỉ khóa form khi vòng dịch đang chạy thật (job 'translating' bị gián đoạn vẫn cho sửa và chạy tiếp)
  const isTranslating = !!statusInfo.running;
  const isCompleted = !!statusInfo.done;

  return (
    <div className="glass-card">
      <div className="card-title-bar">
        <h2 className="card-title">
          <Sliders size={20} style={{ color: 'var(--color-accent-pink)' }} /> 
          Cấu hình & Bảng điều khiển
        </h2>
      </div>

      <ProgressBar progress={activeJob.progress} active={isTranslating} />

      {statusInfo.queued && (
        <div className="alert alert-info">
          <AlertCircle size={16} />
          <span>
            Sách đang ở vị trí #{activeJob.queue_position || 1} trong hàng đợi và sẽ tự bắt đầu dịch khi có chỗ trống.
            Bạn vẫn có thể đổi cấu hình, rồi bấm "Lưu cấu hình" để áp dụng.
          </span>
        </div>
      )}

      {statusInfo.interrupted && (
        <div className="alert alert-warning">
          <AlertCircle size={16} />
          <span>Tiến trình dịch đã bị gián đoạn (thường do server khởi động lại). Bấm "Tiếp tục dịch" để chạy tiếp từ phân đoạn dở dang.</span>
        </div>
      )}

      {activeJob.error_message && (
        <div className="alert alert-error">
          <AlertCircle size={16} />
          <span>Lỗi: {activeJob.error_message}</span>
        </div>
      )}

      {/* Form thay đổi phong cách (chỉ sửa khi đang tạm dừng / pending) */}
      <fieldset disabled={isTranslating} className="control-fieldset">
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" htmlFor="control-language">Ngôn ngữ gốc của sách</label>
          <select
            id="control-language"
            className="form-select"
            value={sourceLanguage}
            onChange={(e) => setSourceLanguage(e.target.value)}
          >
            {SOURCE_LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </div>

        <ProviderModelFields
          idPrefix="control"
          provider={translatorProvider}
          model={translatorModel}
          envDefaults={envDefaults}
          onProviderChange={setTranslatorProvider}
          onModelChange={setTranslatorModel}
          groupStyle={{ marginBottom: 0 }}
        />

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Văn phong dịch thuật</label>
          <select 
            className="form-select"
            value={toneStyle}
            onChange={(e) => setToneStyle(e.target.value)}
          >
            <option value="literary">Văn học mềm mại (Literary)</option>
            <option value="detective">Ly kỳ, trinh thám (Detective)</option>
            <option value="modern">Hiện đại, đời thường (Modern)</option>
            <option value="classic">Cổ điển, trang trọng (Classic)</option>
            <option value="horror">Kinh dị, giật gân (Horror - Stephen King, Jeremy Bates)</option>
          </select>
        </div>


        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Lưu ý xưng hô nhân vật bổ sung</label>
          <textarea 
            className="form-textarea"
            rows="3"
            placeholder="Ví dụ: Nhân vật chính nam tên Arthur gọi Lily là 'em' xưng 'tôi'..."
            value={customInstructions}
            onChange={(e) => setCustomInstructions(e.target.value)}
          />
        </div>
      </fieldset>

      {/* Tóm tắt diễn biến cốt truyện (nếu có) */}
      {activeJob.running_summary && (
        <details className="summary-box">
          <summary>Tóm tắt cốt truyện cuộn chiếu</summary>
          <p>{activeJob.running_summary}</p>
        </details>
      )}

      {/* Action controls */}
      <div className="action-buttons">
        {isTranslating ? (
          <button className="btn btn-danger" onClick={onPause}>
            <Pause size={16} /> Tạm dừng dịch
          </button>
        ) : statusInfo.queued ? (
          <>
            <button className="btn btn-primary" onClick={onStart}>
              <Play size={16} /> Lưu cấu hình
            </button>
            <button className="btn btn-ghost-danger" onClick={onPause}>
              <Pause size={16} /> Rời hàng đợi
            </button>
          </>
        ) : isCompleted ? (
          <span className="done-note"><CheckCircle2 size={16} /> Đã dịch xong toàn bộ</span>
        ) : (
          <button className="btn btn-primary" onClick={onStart}>
            <Play size={16} />
            {['pending', 'scanned'].includes(activeJob.status) && !activeJob.progress ? 'Bắt đầu dịch' : 'Tiếp tục dịch'}
          </button>
        )}

        <button className="btn btn-secondary" onClick={onResetClick}>
          <RotateCcw size={16} /> Dịch lại...
        </button>
      </div>
    </div>
  );
}
