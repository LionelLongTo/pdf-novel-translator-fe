import React, { useMemo } from 'react';
import { BookOpen, Search, RefreshCw } from 'lucide-react';

const PAGE_MARK = /^-+\s*(?:page|trang)\s*(\d+)\s*-+$/i;

// Đổi *nghiêng* / **đậm** (markdown do AI sinh ra) thành thẻ React, giữ nguyên phần chữ còn lại
function renderInline(text, keyPrefix) {
  const parts = text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g);
  return parts.map((part, i) => {
    if (/^\*\*[^*\n]+\*\*$/.test(part)) return <strong key={`${keyPrefix}-${i}`}>{part.slice(2, -2)}</strong>;
    if (/^\*[^*\n]+\*$/.test(part)) return <em key={`${keyPrefix}-${i}`}>{part.slice(1, -1)}</em>;
    return part;
  });
}

// Mỗi dòng là một đoạn văn; dòng '--- PAGE N ---' hiện thành nhãn trang nhỏ
function RichText({ text }) {
  const lines = text.split('\n');
  return lines.map((raw, idx) => {
    const line = raw.trim();
    if (!line) return null;
    const mark = line.match(PAGE_MARK);
    if (mark) return <div key={idx} className="reader-page-mark">Trang {mark[1]}</div>;
    return <p key={idx}>{renderInline(line, idx)}</p>;
  });
}

const CHUNK_STATUS = {
  completed: { label: 'Đã dịch', tone: 'green' },
  translating: { label: 'Đang dịch...', tone: 'cyan' },
  failed: { label: 'Thất bại', tone: 'red' },
};

export function BilingualReader({
  chunks,
  loadingChunks,
  searchQuery,
  setSearchQuery,
  onRefresh
}) {
  const filteredChunks = useMemo(() => {
    if (!searchQuery) return chunks;
    const query = searchQuery.toLowerCase();
    return chunks.filter(chunk =>
      (chunk.original_text || '').toLowerCase().includes(query) ||
      (chunk.translated_text || '').toLowerCase().includes(query)
    );
  }, [chunks, searchQuery]);

  const doneCount = chunks.filter(c => c.status === 'completed').length;

  return (
    <div className="glass-card dashboard-grid-full">
      <div className="card-title-bar">
        <h2 className="card-title">
          <BookOpen size={20} />
          Đọc song ngữ <span className="card-count">{doneCount}/{chunks.length}</span>
        </h2>
        <div className="reader-tools">
          <div className="search-box">
            <Search size={14} />
            <input
              type="text"
              className="form-input"
              placeholder="Tìm trong bản gốc / bản dịch..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Tìm kiếm nội dung"
            />
          </div>
          <button className="btn btn-secondary btn-sm" onClick={onRefresh}>
            <RefreshCw size={14} /> Tải lại
          </button>
        </div>
      </div>

      <div className="reader-pages-list">
        {loadingChunks ? (
          <div className="list-empty">
            <RefreshCw className="animate-spin" size={22} /> Đang đồng bộ các phần bản dịch...
          </div>
        ) : filteredChunks.length === 0 ? (
          <div className="list-empty">
            {searchQuery ? 'Không tìm thấy nội dung phù hợp với tìm kiếm.' : 'Chưa có phân đoạn dịch nào.'}
          </div>
        ) : (
          filteredChunks.map((chunk) => {
            const st = CHUNK_STATUS[chunk.status] || { label: 'Đang chờ', tone: 'muted' };
            return (
              <div key={chunk.id} className="page-block">
                <div className="page-header-label">
                  <span>Trang {chunk.start_page} – {chunk.end_page}</span>
                  <span className={`status-chip tone-${st.tone}`}>{st.label}</span>
                </div>

                <div className="bilingual-grid">
                  <div className="english-panel">
                    <div className="panel-lang">EN</div>
                    {chunk.original_text
                      ? <RichText text={chunk.original_text} />
                      : <span className="panel-placeholder">[Đang trích xuất văn bản...]</span>}
                  </div>
                  <div className="vietnamese-panel">
                    <div className="panel-lang">VI</div>
                    {chunk.translated_text ? (
                      <RichText text={chunk.translated_text} />
                    ) : chunk.status === 'failed' ? (
                      <span className="panel-error">Lỗi: {chunk.error_message || 'Không thể dịch phân đoạn này.'}</span>
                    ) : (
                      <span className="panel-placeholder">[Đang chờ dịch...]</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
