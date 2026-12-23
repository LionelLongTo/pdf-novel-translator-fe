import React, { useEffect, useRef } from 'react';
import { chapterName } from '../../lib/chapters';

const isCaps = (text) => text.length > 3 && text === text.toUpperCase();

/**
 * Mục lục: chương chỉ có số thì xếp thành bảng số, chương có tên thì xếp thành danh sách.
 * Đã đọc: đậm; chưa đọc: nhạt; đang đọc: khoanh đỏ. Chưa mở sách lần nào thì tất cả đều đậm.
 */
export function ChapterIndex({ pages, onOpen }) {
  const { chapters, current, unit, started } = pages;
  const box = useRef(null);
  const named = chapters.filter(c => c.num && c.title).length > chapters.length / 3;

  // Sách nhiều chương: cuộn sẵn tới chương đang đọc
  useEffect(() => {
    const cell = box.current?.querySelector('[aria-current]');
    if (cell) box.current.scrollTop = cell.offsetTop - box.current.clientHeight / 2;
  }, [chapters, current]);

  return (
    <nav className={`book-index ${named ? 'is-list' : ''}`} ref={box} aria-label="Mục lục">
      {chapters.map((c, i) => {
        if (c.part) return <h4 key={c.index} className={isCaps(c.title) ? 'is-caps' : ''}>{c.title}</h4>;
        const state = i === current ? 'is-current' : started && i > current ? 'is-ahead' : '';
        const word = !c.num;
        const name = chapterName(c, unit);
        return (
          <button
            key={c.index}
            className={`${state} ${word ? 'is-word' : ''}`}
            style={word && !named ? { gridColumn: `span ${Math.min(8, Math.ceil(c.title.length / 3) + 1)}` } : undefined}
            aria-current={i === current ? 'true' : undefined}
            aria-label={named ? undefined : `Đọc từ ${name}`}
            title={named ? undefined : `Đọc từ ${name}`}
            onClick={() => onOpen(c.index)}
          >
            {c.num && <b>{c.num}</b>}
            {(word || named) && <span className={isCaps(c.title) ? 'is-caps' : ''}>{c.title}</span>}
          </button>
        );
      })}
    </nav>
  );
}
