import React from 'react';
import { UserCheck, Sparkles, Trash2, Plus } from 'lucide-react';

export function GlossaryEditor({
  activeJob,
  glossary,
  loadingGlossary,
  scanLoading,
  scanMessage,
  savingGlossary,
  newTermEn,
  setNewTermEn,
  newTermVi,
  setNewTermVi,
  newTermDesc,
  setNewTermDesc,
  onScan,
  onAdd,
  onRemove,
  onSave
}) {
  const isTranslating = activeJob.status === 'translating';

  return (
    <div className="glass-card">
      <div className="card-title-bar">
        <h2 className="card-title">
          <UserCheck size={20} style={{ color: 'var(--color-accent-blue)' }} /> 
          Bảng từ vựng riêng biệt ({glossary.length} từ)
        </h2>
        <button 
          className="btn btn-secondary" 
          style={{ padding: '6px 12px', fontSize: '0.8rem' }}
          onClick={onScan}
          disabled={scanLoading || isTranslating}
        >
          {scanLoading ? 'Đang quét...' : 'Quét tự động (10 trang đầu)'}
        </button>
      </div>

      {scanMessage && (
        <div className="glossary-scan-alert">
          <Sparkles size={16} /> {scanMessage}
        </div>
      )}

      {/* Danh sách từ vựng hiện tại */}
      <div className="glossary-list">
        {loadingGlossary ? (
          <div style={{ padding: '20px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
            Đang tải danh sách từ vựng...
          </div>
        ) : glossary.length === 0 ? (
          <div style={{ padding: '30px', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
            Chưa có từ vựng nào. Hãy dùng nút quét tự động hoặc nhập thủ công ở dưới.
          </div>
        ) : (
          glossary.map((item, index) => (
            <div key={item.id || index} className="glossary-item-row">
              <span className="glossary-term-en">{item.term_en}</span>
              <span className="glossary-term-vi">{item.term_vi}</span>
              {!isTranslating && (
                <button 
                  className="glossary-action-btn"
                  onClick={() => onRemove(index)}
                  title="Xóa thuật ngữ"
                >
                  <Trash2 size={14} />
                </button>
              )}
              {item.description && (
                <span className="glossary-desc">{item.description}</span>
              )}
            </div>
          ))
        )}
      </div>

      {/* Form thêm từ vựng thủ công (chỉ cho phép khi không dịch) */}
      {!isTranslating && (
        <div style={{ borderTop: '1px dashed rgba(255, 164, 153, 0.3)', marginTop: '16px', paddingTop: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '8px', marginBottom: '8px' }}>
            <input 
              type="text" 
              className="form-input" 
              placeholder="Từ gốc (En)..."
              value={newTermEn}
              onChange={(e) => setNewTermEn(e.target.value)}
              style={{ padding: '8px 12px', fontSize: '0.85rem' }}
            />
            <input 
              type="text" 
              className="form-input" 
              placeholder="Bản dịch (Vi)..."
              value={newTermVi}
              onChange={(e) => setNewTermVi(e.target.value)}
              style={{ padding: '8px 12px', fontSize: '0.85rem' }}
            />
            <button 
              className="btn btn-primary" 
              onClick={onAdd}
              style={{ padding: '8px 12px' }}
            >
              <Plus size={16} />
            </button>
          </div>
          <input 
            type="text" 
            className="form-input" 
            placeholder="Mô tả / Lưu ý xưng hô thêm (không bắt buộc)..."
            value={newTermDesc}
            onChange={(e) => setNewTermDesc(e.target.value)}
            style={{ padding: '8px 12px', fontSize: '0.85rem', width: '100%', marginBottom: '8px' }}
          />
          
          <button 
            className="btn btn-secondary" 
            style={{ width: '100%', padding: '8px', fontSize: '0.85rem' }}
            onClick={onSave}
            disabled={savingGlossary}
          >
            {savingGlossary ? 'Đang lưu...' : 'Lưu tất cả thay đổi bảng từ vựng'}
          </button>
        </div>
      )}
    </div>
  );
}
