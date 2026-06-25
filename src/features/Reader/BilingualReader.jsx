import React from 'react';
import { BookOpen, Search, RefreshCw } from 'lucide-react';

export function BilingualReader({
  chunks,
  loadingChunks,
  searchQuery,
  setSearchQuery,
  onRefresh
}) {
  // Lọc các chunks theo query tìm kiếm
  const filteredChunks = chunks.filter(chunk => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    const origText = (chunk.original_text || '').toLowerCase();
    const transText = (chunk.translated_text || '').toLowerCase();
    return origText.includes(query) || transText.includes(query);
  });

  return (
    <div className="glass-card dashboard-grid-full">
      <div className="card-title-bar">
        <h2 className="card-title">
          <BookOpen size={20} style={{ color: 'var(--color-accent-pink)' }} /> 
          Xem thử bản dịch song ngữ
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Search box */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input 
              type="text" 
              className="form-input"
              placeholder="Tìm kiếm nội dung..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ padding: '6px 12px 6px 32px', fontSize: '0.85rem', borderRadius: '18px', width: '220px' }}
            />
            <Search size={14} style={{ position: 'absolute', left: '10px', color: 'var(--color-text-muted)' }} />
          </div>
          <button 
            className="btn btn-secondary"
            style={{ padding: '6px 12px', fontSize: '0.85rem' }}
            onClick={onRefresh}
          >
            <RefreshCw size={14} /> Tải lại
          </button>
        </div>
      </div>

      <div className="bilingual-reader-container">
        <div className="reader-pages-list">
          {loadingChunks ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
              <RefreshCw className="animate-spin" size={24} style={{ marginBottom: '8px' }} /> Đang đồng bộ các phần bản dịch...
            </div>
          ) : filteredChunks.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
              {searchQuery ? 'Không tìm thấy nội dung phù hợp với tìm kiếm.' : 'Chưa có phân đoạn dịch nào hoàn tất hoặc bản dịch trống.'}
            </div>
          ) : (
            filteredChunks.map((chunk) => (
              <div key={chunk.id} className="page-block">
                <div className="page-header-label">
                  <span>Phân đoạn: Trang {chunk.start_page} - {chunk.end_page}</span>
                  <span style={{ 
                    color: chunk.status === 'completed' ? 'var(--color-accent-green)' : 
                           chunk.status === 'translating' ? 'var(--color-accent-blue)' : 
                           chunk.status === 'failed' ? '#dc2626' : 'var(--color-text-muted)',
                    fontWeight: 'bold'
                  }}>
                    {chunk.status === 'completed' ? 'Đã dịch' : 
                     chunk.status === 'translating' ? 'Đang dịch...' : 
                     chunk.status === 'failed' ? 'Thất bại' : 'Đang chờ'}
                  </span>
                </div>
                
                <div className="bilingual-grid">
                  <div className="english-panel">
                    {chunk.original_text || <span style={{ fontStyle: 'italic', color: 'var(--color-text-muted)' }}>[Đang đọc trích xuất văn bản...]</span>}
                  </div>
                  <div className="vietnamese-panel">
                    {chunk.translated_text ? (
                      chunk.translated_text
                    ) : chunk.status === 'failed' ? (
                      <span style={{ color: '#dc2626' }}>Lỗi: {chunk.error_message || 'Không thể dịch phân đoạn này.'}</span>
                    ) : (
                      <span style={{ fontStyle: 'italic', color: 'var(--color-text-muted)' }}>[Đang chờ dịch thuật bằng AI...]</span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
