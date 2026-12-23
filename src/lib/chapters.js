// Mục lục của một cuốn, dựng từ các tiêu đề trong bản dịch (block 'h', hoặc các mục đánh số 'sec' nếu sách không có tiêu đề).

const DIGITS = { một: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, lăm: 5, sáu: 6, bảy: 7, bẩy: 7, tám: 8, chín: 9 };

// "mười hai" -> 12, "ba mươi tư" -> 34, "một trăm linh năm" -> 105; null nếu không phải chữ số
function wordsToNumber(text) {
  let total = 0;
  let unit = null;
  for (const word of text.toLowerCase().split(/\s+/)) {
    if (word in DIGITS) unit = DIGITS[word];
    else if (word === 'mười') { total += 10; unit = null; }
    else if (word === 'mươi' && unit) { total += unit * 10; unit = null; }
    else if (word === 'trăm' && unit) { total += unit * 100; unit = null; }
    else if (word !== 'linh' && word !== 'lẻ') return null;
  }
  return total + (unit || 0) || null;
}

const PART = /^(phần|quyển|tập|hồi)\s+(\d+|[ivxlc]+|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười)(?=$|[\s:.])/i;
const clean = (text) => text.replace(/[*_]+/g, '').trim();

function parseHeading(text) {
  const lines = text.split('\n').map(clean).filter(Boolean);
  // Số mục con dính vào cuối tiêu đề: "ANDERSON VẤP NGÃ / 1"
  if (lines.length > 1 && /^\d+$/.test(lines[lines.length - 1])) lines.pop();
  const full = lines.join(' ');
  if (PART.test(full)) return { part: true, title: lines.join(': ') };

  const chapter = full.match(/^chương\s+(.+)$/i);
  const rest = chapter ? chapter[1] : full;
  const digits = rest.match(/^(\d{1,3})(?:\s*[.:–-]\s*|\s+|$)(.*)$/);
  if (digits && (chapter || !digits[2] || lines.length > 1 || /^\d+\s*[.:]/.test(rest))) {
    return { num: Number(digits[1]), title: digits[2] };
  }
  if (chapter) {
    const [name, ...more] = rest.split(/\s*[:.–]\s*/);
    const num = wordsToNumber(name);
    if (num) return { num, title: more.join(' ') };
  }
  return { title: full };
}

/**
 * Trả về { unit, items: [{ index, num?, title, part? }] }; items rỗng khi sách không chia chương.
 * names: tên sách, tác giả - in như tiêu đề ở trang bìa nhưng không phải chương.
 */
export function chaptersOf(blocks, names = []) {
  const skip = names.filter(Boolean).map(n => n.toLowerCase());
  const items = [];
  blocks.forEach((block, index) => {
    if (block.type !== 'h') return;
    const item = { index, ...parseHeading(block.text) };
    if (!item.num && !item.part) {
      if (skip.includes(item.title.toLowerCase())) return;
      // Dòng văn bị nhận nhầm thành tiêu đề, hoặc tên sách / tác giả ở trang bìa (tiêu đề nọ nối tiêu đề kia)
      if (/[.!?,;…]$/.test(block.text.trim()) || (item.title.length > 40 && !/^\S*\p{Lu}{2}/u.test(block.text))) return;
      const next = blocks.findIndex((b, i) => i > index && b.type === 'h');
      if (next > 0 && blocks.slice(index + 1, next).reduce((n, b) => n + b.text.length, 0) < 300) return;
    }
    const last = items[items.length - 1];
    if (last && item.num && last.num === item.num && last.title === item.title) items.pop(); // tiêu đề lặp ở đầu trang
    items.push(item);
  });
  // Chương 1 nằm cuối cùng là đoạn đọc thử của cuốn sau
  if (items.length > 5 && items[items.length - 1].num === 1) items.pop();
  if (items.length > 1) return { unit: 'chương', items };

  // Không có tiêu đề: dùng các mục đánh số. Số quay về 1 nghĩa là sang phần mới
  const sections = blocks.map((b, index) => ({ index, num: b.type === 'sec' ? parseInt(b.text, 10) : NaN })).filter(s => s.num);
  if (sections.length < 3) return { unit: 'chương', items: [] };
  const restarts = sections.filter((s, i) => i > 0 && s.num <= sections[i - 1].num).length;
  if (!restarts) return { unit: 'chương', items: sections.map(s => ({ ...s, title: '' })) };
  return {
    unit: 'phần',
    items: sections.filter((s, i) => i === 0 || s.num <= sections[i - 1].num).map((s, i) => ({ index: s.index, num: i + 1, title: '' })),
  };
}

// Tên gọi trong câu: "chương 22", "phần 3", hoặc tên riêng như "Mở đầu"
export const chapterName = (item, unit) => (item.num ? `${unit} ${item.num}` : item.title);
