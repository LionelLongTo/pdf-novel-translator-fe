import React, { useEffect, useRef, useState } from 'react';
import { VIEWS } from './readerView';

/** Nút chọn chế độ xem: cuộn dọc, lật từng trang, hai trang, tự cuộn. */
export function ViewMenu({ view, onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const current = VIEWS.find(v => v.id === view);
  const Icon = current.icon;

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    // Bắt Esc trước trang đọc, để Esc chỉ đóng bảng chọn
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  return (
    <div className="view-menu" ref={box}>
      <button
        className="reader-icon-btn" onClick={() => setOpen(v => !v)} disabled={disabled}
        aria-expanded={open} aria-label={`Chế độ đọc: ${current.label}`} title={`Chế độ đọc: ${current.label}`}
      >
        <Icon size={17} />
      </button>
      {open && (
        <div className="view-list" role="group" aria-label="Chế độ đọc">
          {VIEWS.map(({ id, label, note, icon: Item }) => (
            <button key={id} aria-pressed={id === view} onClick={() => { setOpen(false); if (id !== view) onChange(id); }}>
              <Item size={18} />
              <span><strong>{label}</strong><small>{note}</small></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
