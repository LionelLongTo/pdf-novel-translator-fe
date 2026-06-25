import React from 'react';
import { Sliders, AlertCircle, Play, Pause, RotateCcw } from 'lucide-react';
import { ProgressBar } from '../../components/ProgressBar';

export function TranslationControl({ 
  activeJob, 
  toneStyle, 
  setToneStyle, 
  customInstructions, 
  setCustomInstructions, 
  translatorProvider,
  setTranslatorProvider,
  onStart, 
  onPause, 
  onResetClick 
}) {
  const isTranslating = activeJob.status === 'translating';

  return (
    <div className="glass-card">
      <div className="card-title-bar">
        <h2 className="card-title">
          <Sliders size={20} style={{ color: 'var(--color-accent-pink)' }} /> 
          Cấu hình & Bảng điều khiển
        </h2>
      </div>

      <ProgressBar progress={activeJob.progress} />

      {activeJob.error_message && (
        <div style={{ 
          color: '#dc2626', 
          background: '#fee2e2', 
          padding: '10px 14px', 
          borderRadius: '8px', 
          fontSize: '0.85rem', 
          marginBottom: '16px', 
          display: 'flex', 
          alignItems: 'center', 
          gap: '8px' 
        }}>
          <AlertCircle size={16} /> Lỗi: {activeJob.error_message}
        </div>
      )}

      {/* Form thay đổi phong cách (chỉ sửa khi đang tạm dừng / pending) */}
      <fieldset disabled={isTranslating} style={{ border: 'none', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Cổng dịch (Provider)</label>
          <select 
            className="form-select"
            value={translatorProvider}
            onChange={(e) => setTranslatorProvider(e.target.value)}
          >
            <option value="openrouter">OpenRouter API (Tài khoản OpenRouter)</option>
            <option value="google">Google Gemini API (Xoay vòng 5 Keys cá nhân)</option>
          </select>
        </div>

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
        <div style={{ 
          marginTop: '16px', 
          background: 'rgba(255,255,255,0.4)', 
          borderRadius: '10px', 
          padding: '12px', 
          border: '1px solid var(--color-glass-border)' 
        }}>
          <h4 style={{ 
            fontFamily: 'var(--font-display)', 
            fontWeight: 700, 
            fontSize: '0.85rem', 
            color: 'var(--color-text-muted)', 
            textTransform: 'uppercase', 
            marginBottom: '4px' 
          }}>
            Tóm tắt cốt truyện cuộn chiếu:
          </h4>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-text-main)', lineHeight: 1.4, whiteSpace: 'pre-line' }}>
            {activeJob.running_summary}
          </p>
        </div>
      )}

      {/* Action controls */}
      <div className="action-buttons" style={{ marginTop: '20px' }}>
        {isTranslating ? (
          <button className="btn btn-danger" onClick={onPause}>
            <Pause size={16} /> Tạm dừng dịch thuật
          </button>
        ) : (
          <button className="btn btn-primary" onClick={onStart}>
            <Play size={16} /> 
            {activeJob.status === 'pending' ? 'Bắt đầu dịch thuật' : 'Tiếp tục dịch thuật'}
          </button>
        )}

        <button className="btn btn-secondary" onClick={onResetClick}>
          <RotateCcw size={16} /> Khởi động lại...
        </button>
      </div>
    </div>
  );
}
