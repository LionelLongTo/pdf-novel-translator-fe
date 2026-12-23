import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';

/**
 * Hỏi chuyện cuốn sách. Đặt ở trang đọc để đóng bảng giữa chừng vẫn nhận được câu trả lời.
 */
export function useAsk(jobId) {
  const [items, setItems] = useState([]);
  const [asking, setAsking] = useState(null); // câu đang chờ trả lời
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    api.getQuestions(jobId).then(list => alive && setItems(list), () => { /* backend cũ: báo lỗi khi hỏi */ });
    return () => { alive = false; };
  }, [jobId]);

  // Trả về true nếu đã có câu trả lời
  const ask = useCallback(async (question, options) => {
    setAsking(question);
    setError(null);
    try {
      const item = await api.askBook(jobId, { question, ...options });
      setItems(list => [...list, item]);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setAsking(null);
    }
  }, [jobId]);

  const clear = useCallback(async () => {
    try {
      setItems(await api.clearQuestions(jobId));
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, [jobId]);

  return { items, asking, error, ask, clear };
}
