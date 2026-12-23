import React, { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '../../lib/api';

/** Nút "Tải về" mở ra các định dạng đang có. */
export function DownloadMenu({ job, finished, onRebuild }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const link = (href, title, note, onClick) => (
    <a href={href} target="_blank" rel="noreferrer" onClick={() => { setOpen(false); onClick?.(); }}>
      <strong>{title}</strong><small>{note}</small>
    </a>
  );

  return (
    <div className="book-download" ref={box}>
      <button className="book-act" onClick={() => setOpen(v => !v)} aria-expanded={open}><Download size={18} /> <span>Tải về</span></button>
      {open && (
        <div className="book-menu">
          {(job.has_pdf || finished) && link(api.getPdfDownloadUrl(job.id), 'PDF', 'Đọc trên máy tính, in ra giấy')}
          {finished && link(api.getEpubDownloadUrl(job.id), 'EPUB', 'Cho điện thoại và máy đọc sách')}
          {job.has_html && link(api.getHtmlDownloadUrl(job.id), 'HTML', 'Mở bằng trình duyệt')}
          {finished && link(api.getPdfDownloadUrl(job.id, true), 'Tạo lại PDF', 'Dựng lại theo định dạng mới nhất, mất 10 đến 20 giây', onRebuild)}
        </div>
      )}
    </div>
  );
}
