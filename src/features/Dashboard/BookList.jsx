import React from 'react';
import { Upload } from 'lucide-react';

export function BookList({ 
  jobs, 
  activeJobId, 
  onSelectJob, 
  loading, 
  onAddBookClick 
}) {
  return (
    <>
      <h3 className="sidebar-section-title">Danh sách tài liệu</h3>
      
      <div className="book-list-container">
        {loading ? (
          <div style={{ textAlign: 'center', padding: '20px', color: 'var(--color-text-muted)' }}>
            Đang tải danh sách...
          </div>
        ) : jobs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '20px', color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
            Chưa có tài liệu dịch thuật nào.
          </div>
        ) : (
          jobs.map((job) => (
            <div 
              key={job.id} 
              className={`book-item ${activeJobId === job.id ? 'active' : ''}`}
              onClick={() => onSelectJob(job.id)}
            >
              <div className="book-icon">📖</div>
              <div className="book-info">
                <h4 className="book-title" title={job.filename}>{job.filename}</h4>
                <div className="book-meta">
                  <span>Trang: {job.total_pages}</span>
                  <span style={{ 
                    color: job.status === 'completed' ? 'var(--color-accent-green)' : 
                           job.status === 'translating' ? 'var(--color-accent-blue)' : 'var(--color-text-muted)',
                    fontWeight: 'bold'
                  }}>
                    {job.status === 'completed' ? 'Hoàn thành' : 
                     job.status === 'translating' ? `${Math.round(job.progress)}%` : 'Tạm dừng'}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Nút Upload ở bottom sidebar */}
      <div className="sidebar-upload-btn" onClick={onAddBookClick}>
        <Upload size={20} />
        <span>Thêm sách PDF mới</span>
      </div>
    </>
  );
}
