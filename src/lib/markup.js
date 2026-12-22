import React from 'react';

// Đổi *nghiêng* / **đậm** (markdown do AI sinh ra) thành thẻ React, giữ nguyên phần chữ còn lại
export function renderInline(text, keyPrefix = 'm') {
  const parts = String(text || '').split(/(\*\*[^*\n]+\*\*|\*(?!\s)[^*\n]+\*)/g);
  return parts.map((part, i) => {
    if (/^\*\*[^*\n]+\*\*$/.test(part)) return React.createElement('strong', { key: `${keyPrefix}-${i}` }, part.slice(2, -2));
    if (/^\*(?!\s)[^*\n]+\*$/.test(part)) return React.createElement('em', { key: `${keyPrefix}-${i}` }, part.slice(1, -1));
    return part;
  });
}
