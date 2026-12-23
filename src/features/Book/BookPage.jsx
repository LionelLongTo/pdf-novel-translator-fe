import React, { useState } from 'react';
import {
  AlertCircle, BookOpen, Columns2, Headphones, Languages, MessageCircleQuestion,
  Pause, Pencil, Play, RefreshCw, SlidersHorizontal, Trash2
} from 'lucide-react';
import { displayName, formatEta, TONE_LABELS } from '../../lib/status';
import { languageLabel } from '../../lib/languages';
import { chapterName } from '../../lib/chapters';
import { OpenBook } from './OpenBook';
import { BookCover } from './BookCover';
import { BookSheet } from './BookSheet';
import { ChapterIndex } from './ChapterIndex';
import { DownloadMenu } from './DownloadMenu';
import { useBookPages } from './useBookPages';

const number = (n) => n.toLocaleString('vi-VN');
const plainEta = (seconds) => (formatEta(seconds) || '').replace('~', 'khoảng ');

function readingTime(minutes) {
  if (minutes < 60) return `khoảng ${Math.max(5, Math.round(minutes / 5) * 5)} phút`;
  return `khoảng ${number(Math.round(minutes / 30) / 2)} giờ`;
}

/** Dòng tình hình dịch, thay cho dòng "đang đọc" khi sách chưa dịch xong. */
function translationLine(job, status) {
  const percent = `${Math.round(job.progress)}%`;
  if (status.running) return { title: `Đang dịch, đã xong ${percent}`, side: job.eta_seconds == null ? '' : `còn ${plainEta(job.eta_seconds)}` };
  if (status.queued) return { title: `Đang chờ, thứ ${job.queue_position || 1} trong hàng đợi`, side: job.eta_seconds == null ? '' : `dịch hết ${plainEta(job.eta_seconds)}` };
  if (status.interrupted) return { title: `Bị ngắt giữa chừng ở ${percent}`, side: '' };
  if (job.status === 'failed') return { title: `Dừng vì lỗi ở ${percent}`, side: '' };
  if (job.status === 'scanning') return { title: 'Đang quét từ vựng', side: '' };
  if (job.progress > 0) return { title: `Đang tạm dừng, đã dịch ${percent}`, side: '' };
  return { title: 'Chưa dịch', side: job.eta_seconds == null ? '' : `dịch hết ${plainEta(job.eta_seconds)}` };
}

/**
 * Trang chi tiết một cuốn, trình bày như cuốn sách mở: bìa bên trái, tên sách và mục lục bên phải.
 * settings / glossary / bilingual: nội dung của ba tờ giấy trượt ra.
 */
export function BookPage({ job, status, version, terms, settings, glossary, bilingual, onRead, onStart, onPause, onEdit, onDelete, onRebuild }) {
  const [sheet, setSheet] = useState(null); // 'settings' | 'glossary' | 'bilingual'
  const readable = job.progress > 0;
  // Đang dịch: mỗi lần xong thêm một phần thì mục lục dài thêm
  const pages = useBookPages(job, readable, `${version}-${Math.floor(job.progress)}`);
  const name = displayName(job);
  const chapter = pages.chapters[pages.current];
  const countable = pages.chapters.filter(c => !c.part).length;

  const reading = pages.finished ? { title: 'Đã đọc xong', side: '' }
    : pages.started
      ? { title: chapter ? `Đang đọc ${chapterName(chapter, pages.unit)}` : `Đã đọc ${pages.percent}%`, side: `còn ${readingTime(pages.minutesLeft)}` }
      : { title: countable ? `${countable} ${pages.unit}` : 'Chưa đọc', side: pages.loading ? '' : `đọc hết ${readingTime(pages.minutesLeft)}` };
  const line = status.done ? reading : translationLine(job, status);
  const share = status.done ? pages.percent : job.progress;
  const problem = job.error_message
    || (status.interrupted && 'NovelTrans đã tắt trong lúc dịch. Bấm "Dịch tiếp" để làm nốt từ chỗ dở.');

  const canStart = !status.done && !status.running && !status.queued && job.status !== 'scanning';
  const read = (
    <button className={canStart ? 'book-act' : 'book-go'} onClick={() => onRead(pages.finished ? { index: 0 } : {})}>
      <BookOpen size={19} /> <span>{!status.done ? 'Đọc trước' : pages.finished ? 'Đọc lại từ đầu' : pages.started ? 'Đọc tiếp' : 'Đọc sách'}</span>
    </button>
  );

  return (
    <>
      <OpenBook
        ribbon={pages.started && !pages.finished}
        label={name}
        left={
          <>
            <BookCover job={job} />
            <p className="book-facts">
              {number(job.total_pages)} trang, {number(job.total_words)} từ<br />
              {languageLabel(job.source_language).replace('Tiếng', 'Dịch từ tiếng')}, giọng {(TONE_LABELS[job.tone_style] || job.tone_style).toLowerCase()}
            </p>
          </>
        }
        right={
          <>
            <h1 className={`book-name ${name.length > 34 ? 'is-long' : name.length > 15 ? 'is-medium' : ''}`} title={job.filename}>{name}</h1>
            {job.author && <p className="book-author">{job.author}</p>}
            <div className="book-ornament" aria-hidden="true"><i /></div>

            <h2 className="book-line"><b>{line.title}</b><span>{line.side}</span></h2>
            {(status.done ? pages.started && !pages.chapters.length : readable || status.running) && (
              <div className={`page-edge ${status.running ? 'is-running' : ''}`} style={{ '--at': `${share}%` }} aria-hidden="true"><i /></div>
            )}
            {problem && <p className="book-problem"><AlertCircle size={17} /> <span>{problem}</span></p>}

            {pages.loading ? (
              <p className="book-wait"><RefreshCw className="animate-spin" size={17} /> Đang mở sách...</p>
            ) : pages.error ? (
              <p className="book-wait">Không mở được mục lục: {pages.error}</p>
            ) : (
              <>
                {pages.chapters.length > 0 && <ChapterIndex pages={pages} onOpen={(index) => onRead({ index })} />}
                {pages.excerpt && <p className="book-excerpt">{pages.excerpt}</p>}
                {status.queued && <p className="book-excerpt">Cuốn đứng trước dịch xong thì cuốn này tự bắt đầu.</p>}
                {!readable && canStart && <p className="book-excerpt">Xem lại cách dịch ở mục "Chỉnh bản dịch", rồi bấm bắt đầu. Dịch được tới đâu bạn đọc được tới đó.</p>}
              </>
            )}

            <div className="book-acts">
              {canStart && <button className="book-go" onClick={onStart}><Play size={18} /> <span>{readable ? 'Dịch tiếp' : 'Bắt đầu dịch'}</span></button>}
              {readable && read}
              {readable && <button className="book-act" onClick={() => onRead({ panel: 'narrator' })}><Headphones size={18} /> <span>Nghe</span></button>}
              {readable && <button className="book-act" onClick={() => onRead({ panel: 'ask' })}><MessageCircleQuestion size={18} /> <span>Hỏi chuyện</span></button>}
              {(status.done || job.has_pdf) && <DownloadMenu job={job} finished={status.done} onRebuild={onRebuild} />}
              {(status.running || status.queued) && (
                <button className="book-act" onClick={onPause}><Pause size={18} /> <span>{status.queued ? 'Rời hàng đợi' : 'Tạm dừng'}</span></button>
              )}
            </div>

            <div className="book-foot">
              <button onClick={() => setSheet('settings')}><SlidersHorizontal size={17} /> Chỉnh bản dịch</button>
              <button onClick={() => setSheet('glossary')}><Languages size={17} /> Bảng từ vựng{terms > 0 && ` (${terms})`}</button>
              <button onClick={() => setSheet('bilingual')}><Columns2 size={17} /> Đọc song ngữ</button>
              <button onClick={onEdit}><Pencil size={17} /> Sửa tên</button>
            </div>
          </>
        }
      />

      {sheet === 'settings' && (
        <BookSheet label="Chỉnh bản dịch" onClose={() => setSheet(null)}>
          {settings}
          <button className="sheet-delete" onClick={onDelete} disabled={status.running}>
            <Trash2 size={17} /> {status.running ? 'Tạm dừng dịch rồi mới xóa được sách' : 'Xóa sách này'}
          </button>
        </BookSheet>
      )}
      {sheet === 'glossary' && <BookSheet label="Bảng từ vựng" onClose={() => setSheet(null)}>{glossary}</BookSheet>}
      {sheet === 'bilingual' && <BookSheet label="Đọc song ngữ" wide onClose={() => setSheet(null)}>{bilingual}</BookSheet>}
    </>
  );
}
