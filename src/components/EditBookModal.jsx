import React, { useEffect, useState } from 'react';
import { displayName } from '../lib/status';

export function EditBookModal({ job, busy, onCancel, onSave }) {
  const [title, setTitle] = useState(displayName(job));
  const [author, setAuthor] = useState(job.author || '');

  // Esc để đóng
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  return (
    <div className="modal-overlay" onClick={() => !busy && onCancel()}>
      <form
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-book-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onSave({ title, author }); }}
      >
        <h2 id="edit-book-title" className="modal-title">Sửa tên sách</h2>
        <div className="modal-body">
          <div className="form-group">
            <label className="form-label" htmlFor="edit-title">Tên sách</label>
            <input id="edit-title" className="form-input" maxLength={255} value={title} autoFocus
              onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="edit-author">Tác giả</label>
            <input id="edit-author" className="form-input" maxLength={255} value={author}
              onChange={(e) => setAuthor(e.target.value)} />
          </div>
          <p>Bỏ trống ô nào thì app tự lấy lại từ file gốc: <em>{job.filename}</em></p>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>Hủy bỏ</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Đang lưu...' : 'Lưu'}</button>
        </div>
      </form>
    </div>
  );
}
