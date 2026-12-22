import React from 'react';

export function EmptyState({ children }) {
  return (
    <div className="empty-state">
      <div className="hero-stripes" aria-hidden="true"><span /><span /><span /><span /></div>
      <div className="hero-kicker">Insert tape · Press play</div>
      <h2 className="hero-title">NOVELTRANS AI</h2>
      <p className="hero-sub">
        Dịch tiểu thuyết tiếng Anh, Pháp, Tây Ban Nha, Đức, Ý, Nga, Hà Lan, Nhật, Trung sang tiếng Việt bằng AI: giữ nguyên cấu trúc sách,
        xưng hô đúng ngữ cảnh và quản lý tên nhân vật trong bảng từ vựng.
      </p>
      {children}
    </div>
  );
}
