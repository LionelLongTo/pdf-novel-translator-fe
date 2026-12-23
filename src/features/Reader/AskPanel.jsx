import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, MessageCircleQuestion, RefreshCw, SendHorizontal, X } from 'lucide-react';
import { AgentPicker } from '../../components/AgentPicker';
import { agentLabel, useAgent } from '../../lib/agents';

const SUGGESTIONS = [
  'Trước đó có gì? Kể lại ngắn gọn giúp tôi.',
  'Đến giờ có những nhân vật nào, họ là ai?',
  'Giải thích giúp tôi đoạn vừa rồi.',
  'Có chi tiết nào đáng ngờ mà tôi dễ bỏ qua?',
];

/**
 * Bảng "Hỏi chuyện cuốn sách": agent chỉ được biết tới đoạn đang xem nên không lộ những gì ở phía sau.
 */
export function AskPanel({ book, percent, getIndex, onJump, onClose }) {
  const { items, asking, error } = book;
  const [question, setQuestion] = useState('');
  const [whole, setWhole] = useState(false);
  const [agent, setAgent] = useAgent();
  const endRef = useRef(null);

  // Luôn thấy câu mới nhất
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [items.length, asking, error]);

  const send = async (text) => {
    const q = text.trim();
    if (!q || asking) return;
    setQuestion('');
    if (!await book.ask(q, { index: getIndex(), whole, agent })) setQuestion(q);
  };

  return (
    <aside className="narrator-panel ask-panel" aria-label="Hỏi chuyện cuốn sách">
      <div className="narrator-head">
        <span><MessageCircleQuestion size={16} /> Hỏi chuyện cuốn sách</span>
        <button className="reader-icon-btn" onClick={onClose} aria-label="Đóng bảng hỏi chuyện"><X size={16} /></button>
      </div>

      <div className="ask-log">
        {!items.length && !asking && (
          <p className="ask-intro">Hỏi gì về truyện cũng được. Câu trả lời chỉ dựa vào phần bạn đã đọc, nên không lộ chuyện phía sau.</p>
        )}
        {items.map(item => (
          <div key={item.asked_at} className="ask-item">
            <p className="ask-q">{item.question}</p>
            <p className="ask-a">{item.answer}</p>
            {item.refs.map(ref => (
              <button key={ref.index} className="ask-ref" onClick={() => onJump(ref.index)} title="Xem lại đoạn này trong truyện">
                <BookOpen size={13} /> <span>{ref.text}</span>
              </button>
            ))}
            <small>{agentLabel(item.agent)} · {item.whole ? 'tính cả cuốn' : `lúc đọc tới ${item.percent}%`}</small>
          </div>
        ))}
        {asking && (
          <div className="ask-item" role="status">
            <p className="ask-q">{asking}</p>
            <p className="narrator-hint"><RefreshCw className="animate-spin" size={13} /> {agentLabel(agent)} đang lật lại sách, khoảng 10 giây...</p>
          </div>
        )}
        {error && <p className="narrator-error" role="alert">{error}</p>}
        <div ref={endRef} />
      </div>

      <form className="ask-form" onSubmit={e => { e.preventDefault(); send(question); }}>
        {!asking && (
          <div className="narrator-filters" role="group" aria-label="Câu hỏi gợi ý">
            {SUGGESTIONS.slice(0, items.length ? 2 : 4).map(s => (
              <button key={s} type="button" className="chip" onClick={() => send(s)}>{s}</button>
            ))}
          </div>
        )}
        <div className="ask-input">
          <textarea
            className="form-input" rows={2} maxLength={500} value={question} autoFocus
            onChange={e => setQuestion(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(question); } }}
            placeholder="Ví dụ: Nhân vật này xuất hiện từ khi nào?" aria-label="Câu hỏi về cuốn sách"
          />
          <button className="btn btn-primary" type="submit" disabled={!!asking || !question.trim()} aria-label="Gửi câu hỏi" title="Gửi (Enter)">
            <SendHorizontal size={17} />
          </button>
        </div>
        <label className="check-row">
          <input type="checkbox" checked={whole} onChange={e => setWhole(e.target.checked)} />
          {whole ? 'Đã đọc xong: được nói cả kết truyện' : `Đã đọc xong cuốn này (đang chỉ tính tới chỗ bạn xem, ${percent}%)`}
        </label>
        <div className="ask-foot">
          <AgentPicker value={agent} onChange={setAgent} disabled={!!asking} label="Agent trả lời" />
          {items.length > 0 && <button type="button" className="link-btn" onClick={book.clear} disabled={!!asking}>Xóa các câu đã hỏi</button>}
        </div>
      </form>
    </aside>
  );
}
