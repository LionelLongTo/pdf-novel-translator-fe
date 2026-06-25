import React from 'react';

export function EmptyState({ children }) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon">🌴</span>
      <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.8rem' }}>
        Chào mừng bạn đến với NovelTrans AI
      </h2>
      <p style={{ color: 'var(--color-text-muted)', maxWidth: '500px', marginBottom: '16px' }}>
        Hệ thống dịch thuật tiểu thuyết tiếng Anh chuyên nghiệp sử dụng AI, giữ nguyên cấu trúc gốc, xưng hô phù hợp và quản lý nhân vật trực quan.
      </p>
      {children}
    </div>
  );
}
