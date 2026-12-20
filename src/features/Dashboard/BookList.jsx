import React from 'react';
import { Upload, Trash2 } from 'lucide-react';
import { getStatusInfo, displayName } from '../../lib/status';

export function BookList({
  jobs,
  activeJobId,
  onSelectJob,
  onDeleteJob,
  loading,
  onAddBookClick
}) {
  return (
    <>
      <div className="sidebar-section-title">
        <span>Kệ băng của bạn</span>
        <span className="sidebar-count">{jobs.length}</span>
      </div>

      <div className="book-list-container">
        {loading && jobs.length === 0 ? (
          <div className="sidebar-empty">Đang tải danh sách...</div>
        ) : jobs.length === 0 ? (
          <div className="sidebar-empty">Chưa có tài liệu nào. Hãy thêm một cuốn sách PDF.</div>
        ) : (
          jobs.map((job) => {
            const status = getStatusInfo(job);
            const name = displayName(job);
            const showProgress = job.status === 'translating' || (job.progress > 0 && job.progress < 100);
            return (
              <div
                key={job.id}
                className={`book-item tone-${status.tone} ${activeJobId === job.id ? 'active' : ''}`}
                onClick={() => onSelectJob(job.id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectJob(job.id); } }}
                role="button"
                tabIndex={0}
                title={job.filename}
              >
                <div className="book-info">
                  <h4 className="book-title">{name}</h4>
                  <div className="book-meta">
                    <span>{job.total_pages} trang</span>
                    <span className={`status-chip tone-${status.tone}`}>
                      {status.running ? `${Math.round(job.progress)}%` : status.label}
                    </span>
                  </div>
                  {showProgress && (
                    <div className="book-progress" aria-hidden="true">
                      <div style={{ width: `${Math.max(0, Math.min(100, job.progress || 0))}%` }} />
                    </div>
                  )}
                </div>
                <button
                  className="book-delete-btn"
                  onClick={(e) => { e.stopPropagation(); onDeleteJob(job); }}
                  disabled={status.running}
                  title={status.running ? 'Đang dịch, hãy tạm dừng trước khi xóa' : 'Xóa cuốn sách này'}
                  aria-label={`Xóa ${name}`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })
        )}
      </div>

      <button className="sidebar-upload-btn" onClick={onAddBookClick}>
        <Upload size={18} />
        <span>Thêm sách PDF mới</span>
      </button>
    </>
  );
}
