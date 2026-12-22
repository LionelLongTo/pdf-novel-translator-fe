import React from 'react';
import { Sliders, AlertCircle, Play, Pause, RotateCcw, CheckCircle2 } from 'lucide-react';
import { ProgressBar } from '../../components/ProgressBar';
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

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Cổng dịch (Provider)</label>
          <select 
            className="form-select"
            value={translatorProvider}
            onChange={(e) => setTranslatorProvider(e.target.value)}
          >
            <option value="openrouter">OpenRouter API (Tài khoản OpenRouter)</option>
            <option value="google">Google Gemini API (Xoay vòng 5 Keys cá nhân)</option>
            <option value="alibaba">Alibaba Model Studio (Qwen Singapore)</option>
            <option value="antigravity">Antigravity CLI (agy - tài khoản Google)</option>
            <option value="claude">Claude CLI (claude - tài khoản Claude)</option>
          </select>
        </div>

        {translatorProvider === 'claude' && (
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Mẫu mô hình (Model)</label>
            <select
              className="form-select"
              value={translatorModel}
              onChange={(e) => setTranslatorModel(e.target.value)}
            >
              <option value="sonnet">Claude Sonnet (cân bằng chất lượng & hạn mức)</option>
              <option value="opus">Claude Opus (dịch hay nhất, tốn hạn mức hơn)</option>
              <option value="haiku">Claude Haiku (nhanh, tiết kiệm)</option>
            </select>
            <small className="form-hint">
              Nếu Claude từ chối dịch một đoạn, đoạn đó sẽ tự chuyển sang Antigravity CLI.
            </small>
          </div>
        )}

        {translatorProvider === 'antigravity' && (
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Mẫu mô hình (Model)</label>
            <select
              className="form-select"
              value={translatorModel}
              onChange={(e) => setTranslatorModel(e.target.value)}
            >
              {/* Danh sách lấy từ lệnh `agy models` */}
              <optgroup label="Gemini 4 Neon">
                <option value="gemini-4-neon-low">Gemini 4 Neon (Low)</option>
                <option value="gemini-4-neon-medium">Gemini 4 Neon (Medium)</option>
                <option value="gemini-4-neon-high">Gemini 4 Neon (High)</option>
                <option value="gemini-4-neon-xhigh">Gemini 4 Neon (XHigh)</option>
              </optgroup>
              <optgroup label="Gemini 4 Carbon">
                <option value="gemini-4-carbon-low">Gemini 4 Carbon (Low)</option>
                <option value="gemini-4-carbon-medium">Gemini 4 Carbon (Medium)</option>
                <option value="gemini-4-carbon-high">Gemini 4 Carbon (High)</option>
              </optgroup>
              <optgroup label="Gemini 4 Hydrogen">
                <option value="gemini-4-hydrogen-low">Gemini 4 Hydrogen (Low)</option>
                <option value="gemini-4-hydrogen-medium">Gemini 4 Hydrogen (Medium)</option>
                <option value="gemini-4-hydrogen-high">Gemini 4 Hydrogen (High)</option>
                <option value="gemini-4-hydrogen-xhigh">Gemini 4 Hydrogen (XHigh)</option>
              </optgroup>
            </select>
          </div>
        )}

        {translatorProvider === 'alibaba' && (
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Mẫu mô hình (Model)</label>
            <select 
              className="form-select"
              value={translatorModel}
              onChange={(e) => setTranslatorModel(e.target.value)}
            >
              <optgroup label="DeepSeek (Ưu tiên)">
                <option value="deepseek-v4-pro">DeepSeek V4 Pro (Cực mạnh)</option>
                <option value="deepseek-v4-flash">DeepSeek V4 Flash (Nhanh & rẻ)</option>
                <option value="deepseek-v3.2">DeepSeek V3.2 (Bản ổn định)</option>
              </optgroup>
              <optgroup label="GLM (Zhipu)">
                <option value="glm-5.2">GLM-5.2 (Thông minh vượt trội)</option>
                <option value="glm-5.1">GLM-5.1 (Bản tiền nhiệm)</option>
              </optgroup>
              <optgroup label="Qwen (Alibaba)">
                <option value="qwen3.7-plus">Qwen 3.7 Plus (Mới nhất)</option>
                <option value="qwen-plus">Qwen Plus (Cân bằng & Tốc độ)</option>
                <option value="qwen3.7-max-preview">Qwen 3.7 Max Preview (Cực mạnh)</option>
                <option value="qwen-max">Qwen Max (Thông minh nhất)</option>
                <option value="qwen3.6-plus">Qwen 3.6 Plus (Ổn định)</option>
              </optgroup>
            </select>
          </div>
        )}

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
