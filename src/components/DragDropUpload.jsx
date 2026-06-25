import React, { useRef } from 'react';
import { Upload, RefreshCw, AlertCircle } from 'lucide-react';

export function DragDropUpload({ onUploadStart, onUploadSuccess, onUploadError, uploading, error }) {
  const fileInputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      onUploadError('Chỉ hỗ trợ định dạng tệp PDF.');
      return;
    }

    onUploadStart();
    try {
      // Gọi qua API để tải lên
      const { api } = await import('../lib/api');
      const result = await api.uploadPdf(file);
      onUploadSuccess(result);
    } catch (err) {
      onUploadError(err.message || 'Có lỗi xảy ra trong quá trình upload.');
    }
  };

  const handleChange = (e) => {
    handleFile(e.target.files[0]);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    handleFile(e.dataTransfer.files[0]);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      <div 
        className="upload-container" 
        onClick={() => fileInputRef.current?.click()}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        style={{ width: '100%', maxWidth: '600px' }}
      >
        <div className="upload-icon-circle">
          <Upload size={36} />
        </div>
        <h3 className="upload-heading">Kéo & Thả file PDF tại đây</h3>
        <p className="upload-subheading">hoặc click để duyệt tìm file tiểu thuyết từ máy tính của bạn</p>
        
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleChange} 
          accept=".pdf" 
          style={{ display: 'none' }} 
        />
      </div>

      {uploading && (
        <div style={{ marginTop: '20px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-accent-blue)', fontWeight: 'bold' }}>
          <RefreshCw className="animate-spin" size={20} /> Đang tải lên và phân tích tài liệu, vui lòng đợi...
        </div>
      )}

      {error && (
        <div style={{ marginTop: '20px', display: 'flex', alignItems: 'center', gap: '8px', color: '#dc2626', background: '#fee2e2', padding: '12px 20px', borderRadius: '8px' }}>
          <AlertCircle size={20} /> {error}
        </div>
      )}
    </div>
  );
}
