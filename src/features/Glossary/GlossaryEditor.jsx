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
  const isTranslating = activeJob.status === 'translating' && activeJob.is_running !== false;

  return (
    <div className="glass-card">
      <div className="card-title-bar">
        <h2 className="card-title">
          <UserCheck size={20} /> 
          Bảng từ vựng <span className="card-count">{glossary.length}</span>
        </h2>
        <button 
          className="btn btn-secondary btn-sm" 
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
          <div className="list-empty">Đang tải danh sách từ vựng...</div>
        ) : glossary.length === 0 ? (
          <div className="list-empty">Chưa có từ vựng nào. Hãy dùng nút quét tự động hoặc nhập thủ công ở dưới.</div>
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
        <div className="glossary-form">
          <div className="glossary-form-row">
            <input 
              type="text" 
              className="form-input" 
              placeholder="Từ gốc (En)..."
              value={newTermEn}
              onChange={(e) => setNewTermEn(e.target.value)}
              aria-label="Từ gốc tiếng Anh"
            />
            <input 
              type="text" 
              className="form-input" 
              placeholder="Bản dịch (Vi)..."
              value={newTermVi}
              onChange={(e) => setNewTermVi(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') onAdd(); }}
              aria-label="Bản dịch tiếng Việt"
            />
            <button 
              className="btn btn-primary" 
              onClick={onAdd}
              aria-label="Thêm từ vựng"
              title="Thêm từ vựng"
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
            aria-label="Mô tả hoặc lưu ý xưng hô"
          />
          
          <button 
            className="btn btn-secondary btn-block" 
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
