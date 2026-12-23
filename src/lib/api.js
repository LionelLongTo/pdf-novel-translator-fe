const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

/**
 * NovelTrans API service client
 */
const phoneRequest = async (path = '', options) => {
  const res = await fetch(`${API_BASE_URL}/phone${path}`, options).catch(() => {
    throw new Error('Chưa kết nối được máy chủ của app (backend).');
  });
  if (res.status === 404) throw new Error('Hãy tắt rồi mở lại NovelTrans để dùng tính năng này.');
  if (!res.ok) throw new Error('Không bật được tính năng đọc trên điện thoại.');
  return res.json();
};

const musicRequest = async (jobId, options) => {
  const res = await fetch(`${API_BASE_URL}/music/${jobId}`, options).catch(() => {
    throw new Error('Chưa kết nối được máy chủ của app (backend).');
  });
  if (res.status === 404) throw new Error('Hãy tắt rồi mở lại NovelTrans để dùng tính năng chọn nhạc.');
  if (!res.ok) throw new Error('Không chọn được nhạc. Hãy thử lại.');
  return res.json();
};

// Hỏi chuyện sách, phân vai, gợi ý sách: đều do agent trả lời qua backend
const agentRequest = async (path, method = 'GET', body) => {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method, ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  }).catch(() => {
    throw new Error('Chưa kết nối được máy chủ của app (backend).');
  });
  if (res.status === 404) throw new Error('Hãy tắt rồi mở lại NovelTrans để dùng tính năng này.');
  if (!res.ok) {
    const { detail } = await res.json().catch(() => ({}));
    throw new Error(typeof detail === 'string' ? detail : 'Agent chưa trả lời được. Hãy thử lại.');
  }
  return res.json();
};

export const api = {
  // Hỏi chuyện cuốn sách: { question, answer, refs: [{ index, text }], agent, whole, percent, asked_at }
  getQuestions: (jobId) => agentRequest(`/ask/${jobId}`),
  askBook: (jobId, { question, index, whole, agent }) => agentRequest(`/ask/${jobId}`, 'POST', { question, index, whole, agent }),
  clearQuestions: (jobId) => agentRequest(`/ask/${jobId}`, 'DELETE'),

  // Phân vai: { characters: [{ name, gender, age }], narrator, scanning, error, ready_to, segments: { đoạn: [[tên | null, chữ]] } }
  getCast: (jobId, start) => agentRequest(`/cast/${jobId}?start=${start}`),
  scanCast: (jobId, index, agent) => agentRequest(`/cast/${jobId}`, 'POST', { index, agent }),

  // Tối nay đọc gì?: { id, title, author, hours, read_percent, why, heads_up, agent, left }
  pickTonight: (request) => agentRequest('/tonight', 'POST', request),

  // Nhạc agent chọn cho cuốn sách: { picking, error, music: { agent, mood, tracks: [{ id, title, channel, why }] } }
  getMusic: (jobId) => musicRequest(jobId),
  pickMusic: (jobId, agent, wish) => musicRequest(jobId, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent, wish })
  }),

  // Trang đọc trên điện thoại: { enabled, running, error, addresses: [{ url, qr }] }
  getPhone: () => phoneRequest(),
  setPhone: (enabled) => phoneRequest('', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled })
  }),
  resetPhoneKey: () => phoneRequest('/reset-key', { method: 'POST' }),

  // Cách xếp tủ sách: { tiers: [{ id, name, books: [mã sách] }] | null }
  async getShelf() {
    const res = await fetch(`${API_BASE_URL}/shelf`);
    if (!res.ok) throw new Error('Không tải được cách xếp tủ sách.');
    return res.json();
  },
  async saveShelf(tiers) {
    const res = await fetch(`${API_BASE_URL}/shelf`, {
      method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tiers })
    });
    if (!res.ok) throw new Error('Không lưu được cách xếp tủ sách.');
  },

  // Vị trí đọc dùng chung giữa các thiết bị: { index, percent, device, updated_at } hoặc null
  async getPosition(jobId) {
    const res = await fetch(`${API_BASE_URL}/translate/${jobId}/position`);
    return res.ok ? res.json() : null;
  },
  async savePosition(jobId, index, percent) {
    const res = await fetch(`${API_BASE_URL}/translate/${jobId}/position`, {
      method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ index, percent })
    });
    if (!res.ok) throw new Error('Không lưu được vị trí đọc.');
    return res.json();
  },

  /**
   * Lấy danh sách tất cả các Job dịch thuật
   */
  async getJobs() {
    const res = await fetch(`${API_BASE_URL}/translate/`).catch(() => {
      throw new Error('Chưa kết nối được máy chủ của app (backend).');
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Không thể tải danh sách tài liệu.');
    }
    return res.json();
  },

  /**
   * Lấy thông tin chi tiết và tiến trình dịch của Job
   */
  async getJobStatus(jobId) {
    const res = await fetch(`${API_BASE_URL}/translate/${jobId}`);
    if (!res.ok) throw new Error('Không thể lấy thông tin chi tiết bản dịch.');
    return res.json();
  },

  /**
   * Lấy danh sách các chunk dịch song ngữ của Job
   */
  async getChunks(jobId) {
    const res = await fetch(`${API_BASE_URL}/translate/${jobId}/chunks`);
    if (!res.ok) throw new Error('Không thể tải các phần văn bản dịch.');
    return res.json();
  },

  /**
   * Tải lên một tệp tin PDF hoặc EPUB để dịch thuật
   */
  async uploadBook(file) {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch(`${API_BASE_URL}/translate/upload`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Lỗi khi tải tệp lên.');
    }
    return res.json();
  },

  /**
   * Bắt đầu hoặc Tiếp tục quá trình dịch thuật
   */
  async startTranslation(jobId, settings = {}) {
    const res = await fetch(`${API_BASE_URL}/translate/${jobId}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Không thể bắt đầu dịch thuật.');
    }
    return res.json();
  },

  /**
   * Tạm dừng quá trình dịch thuật
   */
  async pauseTranslation(jobId) {
    const res = await fetch(`${API_BASE_URL}/translate/${jobId}/pause`, {
      method: 'POST',
    });
    if (!res.ok) throw new Error('Không thể tạm dừng dịch thuật.');
    return res.json();
  },

  /**
   * Reset trạng thái dịch của toàn bộ sách hoặc một khoảng trang nhất định
   */
  async resetTranslation(jobId, startPage = null, endPage = null) {
    let url = `${API_BASE_URL}/translate/${jobId}/reset`;
    const params = [];
    if (startPage !== null) params.push(`start_page=${startPage}`);
    if (endPage !== null) params.push(`end_page=${endPage}`);
    if (params.length > 0) url += `?${params.join('&')}`;

    const res = await fetch(url, {
      method: 'POST',
    });
    if (!res.ok) throw new Error('Không thể đặt lại tiến trình dịch.');
    return res.json();
  },

  /**
   * Lấy danh sách bảng từ vựng (Glossary) của Job
   */
  async getGlossary(jobId) {
    const res = await fetch(`${API_BASE_URL}/jobs/${jobId}/glossary`);
    if (!res.ok) throw new Error('Không thể lấy bảng từ vựng.');
    return res.json();
  },

  /**
   * Lưu bảng từ vựng (Glossary) tùy chỉnh mới cho Job
   */
  async saveGlossary(jobId, items) {
    const res = await fetch(`${API_BASE_URL}/jobs/${jobId}/glossary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(items),
    });
    if (!res.ok) throw new Error('Không thể lưu bảng từ vựng.');
    return res.json();
  },

  /**
   * Lưu cấu hình (văn phong, cổng dịch, chỉ dẫn) của Job
   */
  async saveSettings(jobId, settings) {
    const res = await fetch(`${API_BASE_URL}/translate/${jobId}/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Không thể lưu cấu hình dịch.');
    }
    return res.json();
  },

  /**
   * Quét sách tự động đề xuất từ vựng (Glossary Scan)
   */
  async scanGlossary(jobId) {
    const res = await fetch(`${API_BASE_URL}/jobs/${jobId}/glossary/scan`, {
      method: 'POST',
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Lỗi khi quét từ vựng tự động.');
    }
    return res.json();
  },

  /**
   * Nội dung cho chế độ đọc truyện (chỉ bản tiếng Việt, đã chia đoạn / chương)
   */
  async getReader(jobId) {
    const res = await fetch(`${API_BASE_URL}/translate/${jobId}/reader`);
    if (!res.ok) throw new Error('Không tải được nội dung để đọc.');
    return res.json();
  },

  /**
   * Cài đặt hàng đợi: số cuốn chạy cùng lúc, số cuốn đang chạy, tốc độ đo được của từng provider
   */
  async getQueueSettings() {
    const res = await fetch(`${API_BASE_URL}/queue/settings`);
    if (!res.ok) throw new Error('Không tải được cài đặt hàng đợi.');
    return res.json();
  },

  async updateQueueSettings(maxConcurrent) {
    const res = await fetch(`${API_BASE_URL}/queue/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ max_concurrent: maxConcurrent }),
    });
    if (!res.ok) throw new Error('Không đổi được số cuốn chạy cùng lúc.');
    return res.json();
  },

  /**
   * Giọng đọc truyện: danh sách engine/giọng (VieNeu chạy trên máy) và gợi ý giọng cho truyện kinh dị
   */
  async getTtsEngines() {
    const res = await fetch(`${API_BASE_URL}/tts/engines`);
    if (!res.ok) throw new Error('Không tải được danh sách giọng đọc.');
    return res.json();
  },

  /**
   * Đọc một đoạn văn, trả về URL âm thanh (blob) để phát; signal để hủy khi người dùng chuyển đoạn
   */
  async speak({ engine, voice, text }, signal) {
    const res = await fetch(`${API_BASE_URL}/tts/speak`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ engine, voice, text }),
      signal,
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Không tạo được giọng đọc.');
    }
    return URL.createObjectURL(await res.blob());
  },

  /**
   * Xóa hẳn một cuốn sách (bản dịch, bảng từ vựng, file gốc và file kết quả)
   */
  async deleteJob(jobId) {
    const res = await fetch(`${API_BASE_URL}/translate/${jobId}`, { method: 'DELETE' });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Không thể xóa tài liệu.');
    }
    return res.json();
  },

  /**
   * Sửa tên sách và tác giả (ô bỏ trống = tự nhận lại từ file gốc)
   */
  async updateDetails(jobId, { title, author }) {
    const res = await fetch(`${API_BASE_URL}/translate/${jobId}/details`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, author }),
    });
    if (res.status === 404 || res.status === 405) throw new Error('Hãy tắt rồi mở lại NovelTrans để dùng tính năng này.');
    if (!res.ok) throw new Error('Không lưu được tên sách.');
    return res.json();
  },

  /**
   * Trả về đường dẫn ảnh bìa thu nhỏ
   */
  getCoverUrl(jobId) {
    return `${API_BASE_URL}/translate/${jobId}/cover`;
  },

  /**
   * Trả về đường dẫn tải PDF (force = true: tạo lại PDF với định dạng mới nhất rồi tải)
   */
  getPdfDownloadUrl(jobId, force = false) {
    return `${API_BASE_URL}/translate/${jobId}/download/pdf${force ? '?force=true' : ''}`;
  },

  /**
   * Trả về đường dẫn tải EPUB (backend luôn dựng mới từ bản dịch hiện tại)
   */
  getEpubDownloadUrl(jobId) {
    return `${API_BASE_URL}/translate/${jobId}/download/epub`;
  },

  /**
   * Trả về đường dẫn tải HTML
   */
  getHtmlDownloadUrl(jobId) {
    return `${API_BASE_URL}/translate/${jobId}/download/html`;
  }
};
