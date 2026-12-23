import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

/** Tờ giấy trượt ra từ mép phải: cấu hình dịch, bảng từ vựng, đọc song ngữ. */
export function BookSheet({ label, wide = false, onClose, children }) {
  const sheet = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const before = document.activeElement;
    sheet.current.focus();
    const onKey = (e) => {
      // Hộp xác nhận mở đè lên thì Esc thuộc về hộp đó
      if (e.key === 'Escape' && !document.querySelector('.modal-overlay')) close.current();
      if (e.key !== 'Tab' || document.querySelector('.modal-overlay')) return;
      const items = [...sheet.current.querySelectorAll('button, a[href], input, select, textarea, summary')].filter(n => !n.matches(':disabled'));
      const edge = e.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge || (e.shiftKey && document.activeElement === sheet.current)) {
        e.preventDefault();
        (e.shiftKey ? items[items.length - 1] : items[0])?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, []);

  return (
    <div className="sheet-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className={`book-sheet paper ${wide ? 'is-wide' : ''}`} ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label}>
        <button className="sheet-close" onClick={onClose} aria-label="Đóng" title="Đóng (Esc)"><X size={20} /></button>
        {children}
      </aside>
    </div>
  );
}
