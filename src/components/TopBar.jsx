import React from 'react';
import { Upload, Minus, Plus, Bell, BellOff, BellRing, Smartphone } from 'lucide-react';

const NOTIFY = {
  granted: { icon: BellRing, label: 'Sẽ báo khi dịch xong' },
  denied: {
    icon: BellOff, label: 'Thông báo đang bị chặn',
    title: 'Trình duyệt đang chặn thông báo. Hãy cho phép thông báo cho trang này trong cài đặt trình duyệt.'
  },
  unsupported: { icon: BellOff, label: 'Không hỗ trợ thông báo', title: 'Trình duyệt không hỗ trợ thông báo.' },
  default: { icon: Bell, label: 'Báo khi dịch xong' },
};

export function TopBar({ onHome, queue, onChangeConcurrency, notifyState, onEnableNotify, onOpenPhone, onAddBook }) {
  const notify = NOTIFY[notifyState] || NOTIFY.default;
  const NotifyIcon = notify.icon;

  return (
    <header className="topbar">
      <div className="topbar-row">
        <button className="brand-title" onClick={onHome} title="Về kệ sách">NOVELTRANS</button>
        <div className="topbar-tools">
          <button className="topbar-link" onClick={onOpenPhone}>
            <Smartphone size={16} /> Đọc trên điện thoại
          </button>
          <button
            className={`topbar-link notify-${notifyState}`}
            onClick={onEnableNotify}
            disabled={notifyState === 'granted' || notifyState === 'unsupported'}
            title={notify.title}
          >
            <NotifyIcon size={16} /> {notify.label}
          </button>
          {queue && (
            <div className="topbar-queue">
              <span>Dịch cùng lúc</span>
              <div className="stepper" role="group" aria-label="Số cuốn dịch cùng lúc">
                <button
                  onClick={() => onChangeConcurrency(queue.max_concurrent - 1)}
                  disabled={queue.max_concurrent <= queue.min}
                  aria-label="Giảm số cuốn dịch cùng lúc"
                ><Minus size={14} /></button>
                <span className="stepper-value">{queue.max_concurrent}</span>
                <button
                  onClick={() => onChangeConcurrency(queue.max_concurrent + 1)}
                  disabled={queue.max_concurrent >= queue.max}
                  aria-label="Tăng số cuốn dịch cùng lúc"
                ><Plus size={14} /></button>
              </div>
            </div>
          )}
          <button className="btn btn-add" onClick={onAddBook}><Upload size={17} /> Thêm sách mới</button>
        </div>
      </div>
      <div className="brand-stripes" aria-hidden="true"><span /><span /><span /></div>
    </header>
  );
}
