import { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { chaptersOf } from '../../lib/chapters';

const SYLLABLES_PER_MINUTE = 260; // khớp với app/services/tonight_service.py
const countWords = (blocks) => blocks.reduce((n, b) => n + b.text.split(/\s+/).length, 0);

function excerptAt(blocks, from) {
  const block = blocks.slice(from, from + 60).find(b => b.type === 'p' && b.text.length > 60);
  if (!block) return '';
  const text = block.text.replace(/[*_]+/g, '');
  return text.length <= 180 ? text : `${text.slice(0, 180).replace(/\s+\S*$/, '').replace(/[,;:.]$/, '')}…`;
}

/**
 * Phần nội dung cần cho trang chi tiết: mục lục, chỗ đang đọc, đoạn đang đọc dở, thời gian đọc còn lại.
 * `version` đổi thì tải lại (dịch thêm được một phần, hoặc vừa đóng chế độ đọc).
 */
export function useBookPages(job, readable, version) {
  const { id: jobId, author, display_name: name } = job;
  const [state, setState] = useState({ jobId: null, blocks: [], position: null, error: null });

  useEffect(() => {
    if (!readable) return undefined;
    let alive = true;
    Promise.all([api.getReader(jobId), api.getPosition(jobId).catch(() => null)]).then(
      ([content, position]) => alive && setState({ jobId, blocks: content.blocks, position, error: null }),
      (e) => alive && setState(s => ({ ...s, jobId, error: e.message }))
    );
    return () => { alive = false; };
  }, [jobId, readable, version]);

  const mine = state.jobId === jobId;
  const { blocks, position } = state;

  return useMemo(() => {
    if (!mine) return { loading: readable, chapters: [], unit: 'chương', current: -1, percent: 0, excerpt: '', minutesLeft: 0, error: null };
    const { items, unit } = chaptersOf(blocks, [author, name]);
    const started = !!position && position.index > 0;
    const at = started ? Math.min(position.index, blocks.length - 1) : 0;
    let current = -1;
    if (started) items.forEach((item, i) => { if (!item.part && item.index <= at) current = i; });
    const opening = items.find(item => !item.part)?.index ?? 0;
    return {
      loading: false,
      error: state.error,
      chapters: items,
      unit,
      current,
      started,
      percent: started ? position.percent : 0,
      finished: started && position.percent >= 99,
      excerpt: excerptAt(blocks, started ? at : opening),
      minutesLeft: Math.round(countWords(blocks.slice(at)) / SYLLABLES_PER_MINUTE),
    };
  }, [mine, readable, blocks, position, state.error, author, name]);
}
