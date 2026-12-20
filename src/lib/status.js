// Nhãn trạng thái / văn phong dùng chung cho thanh bên và bảng điều khiển

export function getStatusInfo(job) {
  if (!job) return { label: '', tone: 'muted' };
  // Sách đã dịch đủ 100% nhưng trạng thái bị ghi đè (vd. quét lại từ vựng trên bản cũ) vẫn tính là hoàn thành
  const fullyTranslated = job.progress >= 100 && ['scanning', 'scanned', 'pending'].includes(job.status);
  if (job.status === 'completed' || fullyTranslated) {
    return { label: 'Hoàn thành', tone: 'green', done: true };
  }
  switch (job.status) {
    case 'translating':
      // DB còn ghi 'translating' nhưng không có vòng dịch nào chạy (vd. server đã khởi động lại)
      return job.is_running === false
        ? { label: 'Bị gián đoạn', tone: 'orange', interrupted: true }
        : { label: 'Đang dịch', tone: 'cyan', running: true };
    case 'paused':
      return { label: 'Tạm dừng', tone: 'yellow' };
    case 'failed':
      return { label: 'Lỗi', tone: 'red' };
    case 'scanning':
      return { label: 'Đang quét', tone: 'cyan' };
    case 'scanned':
      return { label: 'Đã quét từ vựng', tone: 'violet' };
    case 'pending':
      return { label: 'Chưa dịch', tone: 'muted' };
    default:
      return { label: job.status, tone: 'muted' };
  }
}

export const TONE_LABELS = {
  literary: 'Văn học',
  detective: 'Trinh thám',
  modern: 'Hiện đại',
  classic: 'Cổ điển',
  horror: 'Kinh dị',
};

export const displayName = (job) => (job && (job.display_name || job.filename)) || '';
