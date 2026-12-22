import React, { useEffect } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

export function ResetModal({
  onClose,
  onReset,
  resetStartPage,
  setResetStartPage,
  resetEndPage,
  setResetEndPage
}) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="reset-title" className="modal-title"><RotateCcw size={22} /> Dịch lại</h2>

        <div className="modal-body">
          <p>Đặt lại toàn bộ sách để dịch lại từ đầu, hoặc chỉ dịch lại một khoảng trang (ví dụ sau khi sửa bảng từ vựng hay văn phong).</p>
          <div className="alert alert-error">
            <AlertCircle size={16} />
            <span>Các phần đã dịch trong khoảng bị ảnh hưởng sẽ bị xóa để AI dịch lại với cài đặt mới.</span>
          </div>
        </div>

        <div className="modal-section">
          <h4>Chỉ dịch lại theo khoảng trang</h4>
          <div className="range-row">
            <input
              type="number"
              min="1"
              className="form-input"
              placeholder="Từ trang"
              value={resetStartPage}
              onChange={(e) => setResetStartPage(e.target.value)}
              aria-label="Từ trang"
            />
            <span>đến</span>
            <input
              type="number"
              min="1"
              className="form-input"
              placeholder="Đến trang"
              value={resetEndPage}
              onChange={(e) => setResetEndPage(e.target.value)}
              aria-label="Đến trang"
            />
          </div>
          <button
            className="btn btn-danger btn-block"
            onClick={() => onReset(true)}
            disabled={!resetStartPage || !resetEndPage}
          >
            Dịch lại khoảng trang này
          </button>
        </div>

        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>Hủy bỏ</button>
          <button className="btn btn-danger" onClick={() => onReset(false)}>Dịch lại toàn bộ sách</button>
        </div>
      </div>
    </div>
  );
}
