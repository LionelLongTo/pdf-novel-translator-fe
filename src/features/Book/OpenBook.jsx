import React from 'react';

/** Cuốn sách mở đặt trên mặt gỗ: hai trang giấy, gáy ở giữa. Dùng cho trang chi tiết và trang thêm sách. */
export function OpenBook({ left, right, ribbon = false, label }) {
  return (
    <section className="open-book paper" aria-label={label}>
      {ribbon && <i className="book-ribbon" aria-hidden="true" />}
      <div className="book-page is-left">{left}</div>
      <div className="book-page is-right">{right}</div>
    </section>
  );
}
