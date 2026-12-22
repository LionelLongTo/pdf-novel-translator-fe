import React from 'react';
import { Upload, Trash2, Minus, Plus, Bell, BellOff, BellRing, Smartphone } from 'lucide-react';
import { getStatusInfo, displayName, formatEta } from '../../lib/status';

export function BookList({
  jobs,
  activeJobId,
  onSelectJob,
  onDeleteJob,
  loading,
  error,
  onAddBookClick,
  queue,
  onChangeConcurrency,
  notifyState,
  onEnableNotify,
  onOpenPhone
}) {
  const queuedCount = jobs.filter(j => j.status === 'queued').length;

  return (
    <>
      {queue && (
        <div className="queue-panel">
          <div className="queue-row">
            <span className="queue-label">Dịch cùng lúc</span>
            <div className="stepper" role="group" aria-label="Số cuốn dịch cùng lúc">
              <button
                onClick={() => onChangeConcurrency(queue.max_concurrent - 1)}
                disabled={queue.max_concurrent <= queue.min}
                aria-label="Giảm số cuốn dịch cùng lúc"
              ><Minus size={13} /></button>
              <span className="stepper-value">{queue.max_concurrent}</span>
              <button
                onClick={() => onChangeConcurrency(queue.max_concurrent + 1)}
                disabled={queue.max_concurrent >= queue.max}
                aria-label="Tăng số cuốn dịch cùng lúc"
              ><Plus size={13} /></button>
            </div>
          </div>
          <div className="queue-meta">
            Đang dịch {queue.running} · Chờ {queuedCount}
          </div>
          <button
            className={`notify-btn notify-${notifyState}`}
            onClick={onEnableNotify}
            disabled={notifyState === 'granted' || notifyState === 'unsupported'}
            title={
              notifyState === 'denied'
                ? 'Trình duyệt đang chặn thông báo. Hãy cho phép thông báo cho trang này trong cài đặt trình duyệt.'
                : notifyState === 'unsupported' ? 'Trình duyệt không hỗ trợ thông báo.' : undefined
            }
          >
            {notifyState === 'granted' ? <BellRing size={14} /> : notifyState === 'denied' ? <BellOff size={14} /> : <Bell size={14} />}
            {notifyState === 'granted' ? 'Sẽ báo khi dịch xong'
              : notifyState === 'denied' ? 'Thông báo đang bị chặn'
              : notifyState === 'unsupported' ? 'Không hỗ trợ thông báo'
              : 'Bật thông báo khi dịch xong'}
          </button>
          <button className="notify-btn" onClick={onOpenPhone}>
            <Smartphone size={14} /> Đọc trên điện thoại
          </button>
        </div>
      )}

      <div className="sidebar-section-title">
        <span>Kệ băng của bạn</span>
        <span className="sidebar-count">{error && jobs.length === 0 ? '–' : jobs.length}</span>
      </div>

      <div className="book-list-container">
        {error && (
          <div className="sidebar-error" role="alert">
            <strong>Chưa tải được danh sách sách</strong>
            <span>{error}</span>
            <span>Sách đã dịch không bị xóa. Đang tự thử lại...</span>
          </div>
        )}
        {error && jobs.length === 0 ? null : loading && jobs.length === 0 ? (
          <div className="sidebar-empty">Đang tải danh sách...</div>
        ) : jobs.length === 0 ? (
          <div className="sidebar-empty">Chưa có tài liệu nào. Hãy thêm một cuốn sách PDF hoặc EPUB.</div>
        ) : (
          jobs.map((job) => {
            const status = getStatusInfo(job);
            const name = displayName(job);
            const showProgress = job.status === 'translating' || (job.progress > 0 && job.progress < 100);
            const eta = status.running ? formatEta(job.eta_seconds) : null;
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
                  {eta && <div className="book-eta">Còn {eta}</div>}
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
        <span>Thêm sách mới</span>
      </button>
    </>
  );
}
