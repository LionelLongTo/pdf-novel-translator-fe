import React, { useRef, useState } from 'react';
import { Upload, RefreshCw, AlertCircle } from 'lucide-react';
import { api } from '../lib/api';

export function DragDropUpload({ onUploadStart, onUploadSuccess, onUploadError, uploading, error }) {
  const fileInputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = async (file) => {
    if (!file || uploading) return;

    if (!/\.(pdf|epub)$/i.test(file.name)) {
      onUploadError('Chỉ hỗ trợ tệp PDF hoặc EPUB.');
      return;
    }

    onUploadStart();
    try {
      const result = await api.uploadBook(file);
      onUploadSuccess(result);
    } catch (err) {
      onUploadError(err.message || 'Có lỗi xảy ra trong quá trình upload.');
    } finally {
      // Cho phép chọn lại đúng file đó lần sau
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="upload-wrapper">
      <div
        className={`upload-container ${dragging ? 'is-dragging' : ''} ${uploading ? 'is-busy' : ''}`}
        onClick={() => !uploading && fileInputRef.current?.click()}
        onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !uploading) { e.preventDefault(); fileInputRef.current?.click(); } }}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]); }}
        role="button"
        tabIndex={0}
        aria-label="Chọn hoặc kéo thả file PDF hoặc EPUB"
      >
        <div className="upload-icon-circle">
          {uploading ? <RefreshCw className="animate-spin" size={34} /> : <Upload size={34} />}
        </div>
        <h3 className="upload-heading">{uploading ? 'Đang tải lên & phân tích...' : 'Kéo & thả file PDF hoặc EPUB vào đây'}</h3>
        <p className="upload-subheading">
          {uploading ? 'Vui lòng đợi trong giây lát.' : 'hoặc bấm để chọn file tiểu thuyết từ máy tính'}
        </p>

        <input
          type="file"
          ref={fileInputRef}
          onChange={(e) => handleFile(e.target.files[0])}
          accept=".pdf,.epub,application/pdf,application/epub+zip"
          hidden
        />
      </div>

      {error && (
        <div className="alert alert-error upload-error">
          <AlertCircle size={18} /> <span>{error}</span>
        </div>
      )}
    </div>
  );
}
