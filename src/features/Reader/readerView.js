import { AlignJustify, BookOpen, ChevronsDown, FileText } from 'lucide-react';

// Các chế độ xem trong trang đọc
export const VIEWS = [
  { id: 'scroll', label: 'Cuộn dọc', note: 'Cả cuốn là một dải dài', icon: AlignJustify },
  { id: 'page', label: 'Lật từng trang', note: 'Mỗi lần một trang giấy', icon: FileText },
  { id: 'spread', label: 'Hai trang', note: 'Như cuốn sách mở trên bàn', icon: BookOpen },
  { id: 'auto', label: 'Tự cuộn', note: 'Chữ tự trôi, chỉnh được tốc độ', icon: ChevronsDown },
];

export const isPaged = (view) => view === 'page' || view === 'spread';

const indexOf = (node) => parseInt(node.dataset.bi, 10);

// Các khối nằm theo đúng thứ tự trên màn hình nên tìm nhị phân được (sách dài có gần 8.000 khối)
function firstWhere(nodes, test) {
  let low = 0;
  let high = nodes.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (test(nodes[mid])) high = mid;
    else low = mid + 1;
  }
  return low;
}

/**
 * Đo đạc trang giấy khi lật trang. Nội dung chảy thành nhiều cột ngang, lật trang là dời cả dải sang trái;
 * vị trí luôn tính so với mép trái của bài nên đúng cả khi đang chạy hiệu ứng.
 */
export function measurePages(box) {
  const article = box.querySelector('.reader-article');
  if (!article) return null;
  const gap = parseFloat(getComputedStyle(article).columnGap) || 0;
  const step = box.clientWidth + gap;
  return {
    article,
    step,
    total: Math.max(1, Math.ceil((article.scrollWidth + gap) / step - 0.02)),
    pageOf: (node) => Math.max(0, Math.floor((node.getClientRects()[0].left - article.getBoundingClientRect().left + 2) / step)),
  };
}

/** Khối đầu và khối cuối đang hiện trên màn hình. */
export function visibleRange(box, paged, page) {
  const nodes = box.querySelectorAll('[data-bi]');
  if (!nodes.length) return { first: 0, last: 0 };
  let first;
  let end; // khối đầu tiên nằm ngoài màn hình
  if (paged) {
    const { pageOf } = measurePages(box);
    first = firstWhere(nodes, n => pageOf(n) >= page);
    end = firstWhere(nodes, n => pageOf(n) > page);
    if (first >= end) first = end - 1; // cả trang là phần giữa của một đoạn dài
  } else {
    const view = box.getBoundingClientRect();
    first = firstWhere(nodes, n => n.getBoundingClientRect().bottom > view.top + 8);
    end = firstWhere(nodes, n => n.getBoundingClientRect().top >= view.bottom - 20);
  }
  first = Math.min(Math.max(first, 0), nodes.length - 1);
  return { first: indexOf(nodes[first]), last: indexOf(nodes[Math.max(first, end - 1)]) };
}
