import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ArrowLeft,
  Download,
  Pencil,
  Play,
  RefreshCw,
  Sparkles,
  FileDown,
  Trash2,
  Wand2,
  BookOpen
} from 'lucide-react';
import { api } from './lib/api';
import { getStatusInfo, displayName, formatEta, TONE_LABELS, PROVIDER_LABELS } from './lib/status';
import { useJobStatus } from './hooks/useJobStatus';
import { DragDropUpload } from './components/DragDropUpload';
import { EmptyState } from './components/EmptyState';
import { ResetModal } from './components/ResetModal';
import { ConfirmModal } from './components/ConfirmModal';
import { PhoneModal } from './components/PhoneModal';
import { Toast } from './components/Toast';
import { TopBar } from './components/TopBar';
import { EditBookModal } from './components/EditBookModal';
import { Shelf } from './features/Dashboard/Shelf';
import { TranslationControl } from './features/Translation/TranslationControl';
import { GlossaryEditor } from './features/Glossary/GlossaryEditor';
import { ProviderModelFields } from './components/ProviderModelFields';
import { resolveModel, estimateCost } from './lib/models';
import { SOURCE_LANGUAGES, languageLabel } from './lib/languages';
import { BilingualReader } from './features/Reader/BilingualReader';
import { ReaderMode } from './features/Reader/ReaderMode';

const toGlossaryPayload = (items) => items.map(item => ({
  term_en: item.term_en,
  term_vi: item.term_vi,
  description: item.description || ''
}));

function App() {
  // State quản lý danh sách sách
  const [jobs, setJobs] = useState([]);
  const [activeJobId, setActiveJobId] = useState(null);
  const [chunks, setChunks] = useState([]);
  const [glossary, setGlossary] = useState([]);

  // State UI
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [loadingChunks, setLoadingChunks] = useState(false);
  const [loadingGlossary, setLoadingGlossary] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [scanMessage, setScanMessage] = useState('');
  const [scanLoading, setScanLoading] = useState(false);
  const [savingGlossary, setSavingGlossary] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const [readerJobId, setReaderJobId] = useState(null); // cuốn đang mở ở chế độ đọc
  const [addingBook, setAddingBook] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [savingDetails, setSavingDetails] = useState(false);
  const [showPhone, setShowPhone] = useState(false);
  const [queue, setQueue] = useState(null);
  const [notifyState, setNotifyState] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const prevStatusRef = useRef(null);

  // State Upload
  const [newUploadedJob, setNewUploadedJob] = useState(null);

  // State Form Cấu hình dịch
  const [toneStyle, setToneStyle] = useState('literary');
  const [customInstructions, setCustomInstructions] = useState('');

  // State Glossary Editor
  const [newTermEn, setNewTermEn] = useState('');
  const [newTermVi, setNewTermVi] = useState('');
  const [newTermDesc, setNewTermDesc] = useState('');

  // State Reset khoảng trang
  const [resetStartPage, setResetStartPage] = useState('');
  const [resetEndPage, setResetEndPage] = useState('');

  // State Search Preview
  const [searchQuery, setSearchQuery] = useState('');

  // State Cổng dịch (Provider)
  const [translatorProvider, setTranslatorProvider] = useState('openrouter');
  const [translatorModel, setTranslatorModel] = useState('');
  // Model thực sự gửi đi: đổi cổng dịch thì tự về model mặc định của cổng đó
  const selectedModel = resolveModel(translatorProvider, translatorModel, queue?.default_models);

  // Ngôn ngữ gốc của sách (backend tự nhận diện khi tải lên, người dùng đổi lại được)
  const [sourceLanguage, setSourceLanguage] = useState('en');

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), type === 'error' ? 7000 : 4000);
  }, []);

  // Lỗi khi tải danh sách sách (mất mạng / backend chưa sẵn sàng): phải báo rõ, không hiện như kệ trống
  const [jobsError, setJobsError] = useState(null);
  const [jobsLoaded, setJobsLoaded] = useState(false);

  // Fetch danh sách jobs (silent = không hiện "Đang tải" khi tự làm mới định kỳ)
  const fetchJobs = useCallback(async (silent = false) => {
    if (!silent) setLoadingJobs(true);
    try {
      const [data, queueData] = await Promise.all([
        api.getJobs(),
        api.getQueueSettings().catch(() => null)
      ]);
      setJobs(data);
      setJobsLoaded(true);
      setJobsError(null);
      if (queueData) setQueue(queueData);
    } catch (error) {
      console.error('Không thể tải danh sách tài liệu:', error);
      setJobsError(error.message);
    } finally {
      if (!silent) setLoadingJobs(false);
    }
  }, []);

  // Fetch chunks song ngữ
  const fetchChunks = useCallback(async (jobId, showLoader = true) => {
    if (showLoader) setLoadingChunks(true);
    try {
      const data = await api.getChunks(jobId);
      setChunks(data);
    } catch (error) {
      console.error('Lỗi khi tải các phân đoạn dịch:', error);
    } finally {
      if (showLoader) setLoadingChunks(false);
    }
  }, []);

  // Fetch glossary của job
  const fetchGlossary = useCallback(async (jobId) => {
    setLoadingGlossary(true);
    try {
      const data = await api.getGlossary(jobId);
      setGlossary(data);
    } catch (error) {
      console.error('Lỗi khi tải bảng từ vựng:', error);
    } finally {
      setLoadingGlossary(false);
    }
  }, []);

  // Tận dụng custom hook để quản lý trạng thái Job & Polling tiến độ
  const {
    activeJob,
    setActiveJob,
    startPolling,
    stopPolling
  } = useJobStatus(activeJobId, (updatedJobData) => {
    // Callback cập nhật danh sách sách trên kệ
    setJobs(prevJobs =>
      prevJobs.map(j => j.id === updatedJobData.id ? {
        ...j,
        progress: updatedJobData.progress,
        status: updatedJobData.status,
        is_running: updatedJobData.is_running,
        has_pdf: updatedJobData.has_pdf,
        queue_position: updatedJobData.queue_position,
        eta_seconds: updatedJobData.eta_seconds,
        read_percent: updatedJobData.read_percent
      } : j)
    );
    // Refresh chunks dịch định kỳ khi đang dịch để cập nhật nội dung song ngữ
    if (updatedJobData.status === 'translating') {
      fetchChunks(updatedJobData.id, false);
    }
  });

  // Load danh sách sách khi khởi chạy
  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  // Mất kết nối: tự thử lại tới khi tải được danh sách
  useEffect(() => {
    if (!jobsError) return undefined;
    const timer = setInterval(() => fetchJobs(true), 5000);
    return () => clearInterval(timer);
  }, [jobsError, fetchJobs]);

  // Khi có cuốn đang dịch hoặc đang chờ (kể cả cuốn không mở), tự làm mới kệ sách mỗi 8 giây
  const anyActive = jobs.some(j => (j.status === 'translating' && j.is_running) || j.status === 'queued');
  useEffect(() => {
    if (!anyActive) return undefined;
    const timer = setInterval(() => fetchJobs(true), 8000);
    return () => clearInterval(timer);
  }, [anyActive, fetchJobs]);

  // Lần đầu mở, backend lấy bìa ở luồng nền (spine = null khi chưa xong): tải lại để thay gáy trơn bằng màu thật
  const coversPending = jobs.some(j => j.spine === null);
  useEffect(() => {
    if (!coversPending) return undefined;
    const timer = setInterval(() => fetchJobs(true), 2000);
    return () => clearInterval(timer);
  }, [coversPending, fetchJobs]);

  // Thông báo trên màn hình máy tính khi một cuốn dịch xong hoặc gặp lỗi
  useEffect(() => {
    const prev = prevStatusRef.current;
    const next = {};
    jobs.forEach(j => { next[j.id] = j.status; });
    if (prev) {
      jobs.forEach(j => {
        const before = prev[j.id];
        if (!before || before === j.status || !['translating', 'queued'].includes(before)) return;
        if (j.status === 'completed' || j.status === 'failed') {
          const done = j.status === 'completed';
          const title = done ? 'Đã dịch xong' : 'Dịch bị lỗi';
          const body = displayName(j) + (done ? ' — bản PDF và EPUB đã sẵn sàng.' : ' — mở app để xem lỗi.');
          showToast(`${title}: ${displayName(j)}`, done ? 'success' : 'error');
          if ('Notification' in window && Notification.permission === 'granted') {
            try {
              const n = new Notification(`NovelTrans · ${title}`, { body, tag: `nt-${j.id}` });
              n.onclick = () => { window.focus(); n.close(); };
            } catch (e) {
              console.warn('Không hiện được thông báo:', e);
            }
          }
        }
      });
    }
    prevStatusRef.current = next;
  }, [jobs, showToast]);

  const requestNotify = useCallback(async () => {
    if (!('Notification' in window)) return 'unsupported';
    if (Notification.permission !== 'default') return Notification.permission;
    const result = await Notification.requestPermission();
    setNotifyState(result);
    return result;
  }, []);

  const handleEnableNotify = async () => {
    const result = await requestNotify();
    if (result === 'granted') showToast('Đã bật thông báo: app sẽ báo khi một cuốn dịch xong.', 'success');
    else if (result === 'denied') showToast('Trình duyệt đang chặn thông báo cho trang này.', 'error');
  };

  const handleChangeConcurrency = async (value) => {
    try {
      const data = await api.updateQueueSettings(value);
      setQueue(data);
      fetchJobs(true);
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  // Sync cấu hình khi đổi sách active
  useEffect(() => {
    if (activeJob) {
      setToneStyle(activeJob.tone_style || 'literary');
      setCustomInstructions(activeJob.custom_instructions || '');
      setTranslatorProvider(activeJob.translator_provider || 'openrouter');
      setTranslatorModel(activeJob.translator_model || '');
      setSourceLanguage(activeJob.source_language || 'en');
    }
  }, [activeJob?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Chọn sách tích cực
  const handleSelectJob = (jobId) => {
    if (jobId === activeJobId) return;
    setActiveJobId(jobId);
    setNewUploadedJob(null);
    setAddingBook(false);
    setSearchQuery('');
    setScanMessage('');
    setChunks([]);
    setGlossary([]);
    fetchGlossary(jobId);
    fetchChunks(jobId);
  };

  // Rời cuốn đang mở: xóa dữ liệu của cuốn đó để không bị gửi nhầm sang cuốn mới
  const leaveBook = () => {
    stopPolling();
    setActiveJobId(null);
    setNewUploadedJob(null);
    setChunks([]);
    setGlossary([]);
    setScanMessage('');
    setUploadError(null);
    setToneStyle('literary');
    setCustomInstructions('');
    setSourceLanguage('en');
  };

  const handleAddBookClick = () => {
    leaveBook();
    setAddingBook(true);
  };

  const handleGoHome = () => {
    leaveBook();
    setAddingBook(false);
    fetchJobs(true);
  };

  // Đóng chế độ đọc: cập nhật lại phần trăm đã đọc trên kệ (vị trí được lưu ngay khi đóng)
  const handleCloseReader = () => {
    setReaderJobId(null);
    setTimeout(() => fetchJobs(true), 500);
  };

  const handleSaveDetails = async (details) => {
    setSavingDetails(true);
    try {
      const updated = await api.updateDetails(editTarget.id, details);
      setJobs(prev => prev.map(j => (j.id === updated.id ? updated : j)));
      if (updated.id === activeJobId) setActiveJob(updated);
      setEditTarget(null);
      showToast(
        updated.has_pdf
          ? 'Đã lưu tên sách. Muốn trang bìa PDF đổi theo, vào Chi tiết bản dịch và bấm Tạo lại PDF.'
          : 'Đã lưu tên sách.',
        'success'
      );
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setSavingDetails(false);
    }
  };

  const handleUploadStart = () => {
    setUploading(true);
    setUploadError(null);
  };

  const handleUploadSuccess = (result) => {
    setGlossary([]);
    setChunks([]);
    setNewUploadedJob(result);
    setSourceLanguage(result.source_language || 'en');
    setUploading(false);
    fetchJobs(true);
  };

  const handleUploadError = (errorMsg) => {
    setUploadError(errorMsg);
    setUploading(false);
  };

  // Bắt đầu / tiếp tục dịch thuật
  const handleStartTranslate = async () => {
    const targetId = activeJobId || (newUploadedJob && newUploadedJob.job_id);
    if (!targetId) return;

    try {
      const settings = {
        tone_style: toneStyle,
        custom_instructions: customInstructions,
        translator_provider: translatorProvider,
        translator_model: selectedModel,
        source_language: sourceLanguage,
        glossary: toGlossaryPayload(glossary)
      };

      // Lần đầu bắt đầu dịch: xin quyền thông báo (cần thao tác của người dùng)
      requestNotify();

      const updatedJob = await api.startTranslation(targetId, settings);
      const queued = updatedJob.status === 'queued';
      setActiveJob({ ...updatedJob, is_running: !queued });
      if (!activeJobId) {
        setActiveJobId(targetId);
        setNewUploadedJob(null);
        fetchGlossary(targetId);
        fetchChunks(targetId);
      }
      startPolling(targetId);
      fetchJobs(true);
      showToast(
        queued
          ? `Đã thêm vào hàng đợi (vị trí ${updatedJob.queue_position || 1}). Sách sẽ tự dịch khi có chỗ trống.`
          : 'Đã bắt đầu dịch. Tiến độ sẽ tự cập nhật.',
        'success'
      );
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  // Tạm dừng dịch thuật
  const handlePauseTranslate = async () => {
    if (!activeJobId) return;
    try {
      const updatedJob = await api.pauseTranslation(activeJobId);
      setActiveJob(updatedJob);
      stopPolling();
      fetchJobs(true);
      showToast(
        activeJob?.status === 'queued'
          ? 'Đã rút sách khỏi hàng đợi.'
          : 'Đã gửi lệnh tạm dừng. Phân đoạn đang dịch sẽ hoàn tất rồi mới dừng.',
        'info'
      );
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  // Quét glossary tự động
  const handleScanGlossary = async () => {
    if (!activeJobId) return;
    setScanLoading(true);
    setScanMessage('Đang lưu cấu hình dịch và chuẩn bị quét...');
    try {
      await api.saveSettings(activeJobId, {
        tone_style: toneStyle,
        custom_instructions: customInstructions,
        translator_provider: translatorProvider,
        translator_model: selectedModel,
        source_language: sourceLanguage,
        glossary: toGlossaryPayload(glossary)
      });

      setScanMessage('Đang phân tích 10 trang đầu của sách để nhận diện nhân vật & xưng hô...');
      const scanRes = await api.scanGlossary(activeJobId);

      const currentTerms = glossary.map(i => i.term_en.toLowerCase());
      const filteredSuggestions = scanRes.suggestions.filter(
        sug => !currentTerms.includes(sug.term_en.toLowerCase())
      );

      const newGlossaryList = [...glossary, ...filteredSuggestions];
      setGlossary(newGlossaryList);
      setScanMessage(`Quét thành công! Tìm thấy thêm ${filteredSuggestions.length} gợi ý từ vựng mới.`);
      await api.saveGlossary(activeJobId, toGlossaryPayload(newGlossaryList));
    } catch (error) {
      setScanMessage('Lỗi quét đề xuất từ vựng: ' + error.message);
    } finally {
      setScanLoading(false);
    }
  };

  // Thêm từ vựng thủ công
  const handleAddGlossaryItem = () => {
    if (!newTermEn.trim() || !newTermVi.trim()) {
      showToast('Vui lòng điền từ gốc và bản dịch tiếng Việt.', 'error');
      return;
    }
    setGlossary([...glossary, {
      id: Date.now(),
      term_en: newTermEn.trim(),
      term_vi: newTermVi.trim(),
      description: newTermDesc.trim(),
      is_auto_suggested: false
    }]);
    setNewTermEn('');
    setNewTermVi('');
    setNewTermDesc('');
  };

  const handleRemoveGlossaryItem = (indexToRemove) => {
    setGlossary(glossary.filter((_, idx) => idx !== indexToRemove));
  };

  // Lưu glossary lên DB
  const handleSaveGlossary = async () => {
    if (!activeJobId) return;
    setSavingGlossary(true);
    try {
      const savedItems = await api.saveGlossary(activeJobId, toGlossaryPayload(glossary));
      setGlossary(savedItems);
      showToast('Đã lưu bảng từ vựng.', 'success');
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setSavingGlossary(false);
    }
  };

  // Đặt lại tiến trình dịch (Reset)
  const handleResetTranslation = async (resetRange = false) => {
    if (!activeJobId) return;

    let start = null;
    let end = null;
    if (resetRange) {
      start = parseInt(resetStartPage, 10);
      end = parseInt(resetEndPage, 10);
      if (isNaN(start) || isNaN(end) || start < 1 || end < start) {
        showToast('Khoảng trang không hợp lệ. Vui lòng kiểm tra lại.', 'error');
        return;
      }
    }

    try {
      stopPolling();
      const updatedJob = await api.resetTranslation(activeJobId, start, end);
      setActiveJob(updatedJob);
      fetchChunks(activeJobId);
      setShowResetModal(false);
      setResetStartPage('');
      setResetEndPage('');
      fetchJobs(true);
      showToast(resetRange ? `Đã reset trang ${start} - ${end}.` : 'Đã đặt lại toàn bộ tiến trình dịch.', 'success');
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  // Xóa sách
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteJob(deleteTarget.id);
      if (deleteTarget.id === activeJobId) {
        stopPolling();
        setActiveJobId(null);
        setChunks([]);
        setGlossary([]);
      }
      setJobs(prev => prev.filter(j => j.id !== deleteTarget.id));
      showToast(`Đã xóa "${displayName(deleteTarget)}".`, 'success');
      setDeleteTarget(null);
      fetchJobs(true);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  // Helper format thời gian ước lượng
  const formatDuration = (seconds) => {
    if (!seconds || seconds <= 0) return '0s';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) return `${hrs}h ${mins}m`;
    return `${mins}m ${secs}s`;
  };

  const activeStatus = getStatusInfo(activeJob);

  // Ước tính thời gian dịch theo tốc độ đo được của provider/model đang chọn (nếu đã có số liệu)
  const providerSpeed = queue?.provider_speed?.[`${translatorProvider}:${selectedModel}`]?.sec_per_page;
  const setupCost = newUploadedJob && estimateCost(
    translatorProvider, selectedModel, newUploadedJob.total_words, newUploadedJob.total_pages
  );
  const providerLabel = PROVIDER_LABELS[translatorProvider] || translatorProvider;

  // Chưa có cuốn nào thì mở thẳng màn hình thêm sách
  const noBooks = jobsLoaded && !jobs.length && !jobsError;
  const view = activeJobId ? 'detail' : (addingBook || newUploadedJob || uploading || noBooks) ? 'add' : 'shelf';

  return (
    <div className="app-container">
      <TopBar
        onHome={handleGoHome}
        queue={queue}
        onChangeConcurrency={handleChangeConcurrency}
        notifyState={notifyState}
        onEnableNotify={handleEnableNotify}
        onOpenPhone={() => setShowPhone(true)}
        onAddBook={handleAddBookClick}
      />

      {view === 'shelf' && (
        <Shelf
          jobs={jobs}
          loading={loadingJobs}
          error={jobsError}
          queue={queue}
          onRead={setReaderJobId}
          onOpen={handleSelectJob}
          onEdit={setEditTarget}
        />
      )}

      {/* Thêm sách mới hoặc chi tiết một cuốn */}
      {view !== 'shelf' && (
      <main className="main-content">
        {jobs.length > 0 && (
          <button className="back-link" onClick={handleGoHome}><ArrowLeft size={17} /> Về kệ sách</button>
        )}

        {/* Trường hợp 1: Chưa chọn sách và chưa upload gì mới -> Drag & Drop */}
        {!activeJobId && !newUploadedJob && (
          <EmptyState>
            <DragDropUpload
              onUploadStart={handleUploadStart}
              onUploadSuccess={handleUploadSuccess}
              onUploadError={handleUploadError}
              uploading={uploading}
              error={uploadError}
            />
          </EmptyState>
        )}

        {/* Trường hợp 2: Vừa upload sách mới xong -> Cấu hình ban đầu */}
        {!activeJobId && newUploadedJob && (
          <div className="glass-card setup-card">
            <div className="card-title-bar">
              <h2 className="card-title"><Sparkles size={22} /> Khởi tạo bản dịch mới</h2>
            </div>

            <p className="setup-filename" title={newUploadedJob.filename}>{newUploadedJob.filename}</p>
            <div className="stats-grid stats-grid-3">
              <div className="stat-card">
                <span className="stat-label">Tổng số trang</span>
                <span className="stat-value">{newUploadedJob.total_pages}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Ước lượng chi phí</span>
                <span className="stat-value">{setupCost.value}</span>
                <span className="stat-sub">{setupCost.note}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Ước tính thời gian</span>
                <span className="stat-value">
                  {providerSpeed
                    ? formatEta(newUploadedJob.total_pages * providerSpeed)
                    : formatDuration(newUploadedJob.estimated_time)}
                </span>
                <span className="stat-sub">
                  {providerSpeed
                    ? `Theo tốc độ thực tế của ${providerLabel} (${providerSpeed.toFixed(1)} giây/trang)`
                    : 'Ước lượng sơ bộ, chưa có số liệu tốc độ của cổng dịch này'}
                </span>
              </div>
            </div>
            {queue && queue.running >= queue.max_concurrent && (
              <div className="alert alert-warning">
                <span>Đang dịch {queue.running}/{queue.max_concurrent} cuốn. Sách này sẽ vào hàng đợi và tự bắt đầu khi có chỗ trống.</span>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="setup-language">Ngôn ngữ gốc của sách</label>
              <select
                id="setup-language"
                className="form-select"
                value={sourceLanguage}
                onChange={(e) => setSourceLanguage(e.target.value)}
              >
                {SOURCE_LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
              </select>
              <span className="stat-sub">
                Nhận diện được: {languageLabel(newUploadedJob.source_language)}. Hãy chọn lại nếu chưa đúng.
              </span>
            </div>

            <ProviderModelFields
              idPrefix="setup"
              provider={translatorProvider}
              model={selectedModel}
              envDefaults={queue?.default_models}
              onProviderChange={setTranslatorProvider}
              onModelChange={setTranslatorModel}
            />

            <div className="form-group">
              <label className="form-label" htmlFor="setup-tone">Phong cách / Văn phong dịch</label>
              <select
                id="setup-tone"
                className="form-select"
                value={toneStyle}
                onChange={(e) => setToneStyle(e.target.value)}
              >
                <option value="literary">Văn học mềm mại (Literary)</option>
                <option value="detective">Ly kỳ, trinh thám (Detective)</option>
                <option value="modern">Hiện đại, đời thường (Modern)</option>
                <option value="classic">Cổ điển, trang trọng (Classic)</option>
                <option value="horror">Kinh dị, giật gân (Horror - Stephen King, Jeremy Bates)</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="setup-notes">Lưu ý xưng hô & Hướng dẫn dịch thuật bổ sung</label>
              <textarea
                id="setup-notes"
                className="form-textarea"
                rows="4"
                placeholder="Ví dụ: Nhân vật chính nam tên Arthur gọi Lily là 'em' xưng 'tôi'. Cách hành văn mượt mà tự nhiên, không bị Convert..."
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
              />
            </div>

            <div className="action-buttons">
              <button className="btn btn-primary" onClick={handleStartTranslate}>
                <Play size={16} /> Bắt đầu dịch ngay
              </button>
              <button className="btn btn-secondary" onClick={handleGoHome}>
                Hủy bỏ
              </button>
            </div>
          </div>
        )}

        {/* Trường hợp 3: Đã chọn sách -> Dashboard chính */}
        {activeJobId && !activeJob && (
          <div className="loading-panel"><RefreshCw className="animate-spin" size={22} /> Đang tải thông tin sách...</div>
        )}

        {activeJobId && activeJob && (
          <>
            {/* Header trên */}
            <div className="top-header">
              <div className="header-title-section">
                <h1 className="header-title" title={activeJob.filename}>{displayName(activeJob)}</h1>
                {activeJob.author && <p className="header-author">{activeJob.author}</p>}
                <div className="header-meta">
                  <span className={`status-chip tone-${activeStatus.tone}`}>{activeStatus.label}</span>
                  <span className={`tone-badge ${activeJob.tone_style}`}>
                    {TONE_LABELS[activeJob.tone_style] || activeJob.tone_style}
                  </span>
                  <span className="header-subtitle">{languageLabel(activeJob.source_language)} → Tiếng Việt</span>
                  <span className="header-subtitle">#{activeJob.id.slice(0, 8)}</span>
                </div>
              </div>

              <div className="header-actions">
                <button className="btn btn-secondary" onClick={() => setEditTarget(activeJob)}>
                  <Pencil size={15} /> Sửa tên
                </button>
                {activeJob.progress > 0 && (
                  <button className="btn btn-secondary" onClick={() => setReaderJobId(activeJobId)}>
                    <BookOpen size={16} /> Đọc truyện
                  </button>
                )}
                {activeJob.has_pdf && (
                  <a
                    href={api.getPdfDownloadUrl(activeJobId)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-primary"
                  >
                    <Download size={16} /> Tải PDF
                  </a>
                )}
                {activeStatus.done && (
                  <a
                    href={api.getEpubDownloadUrl(activeJobId)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-primary"
                    title="Bản EPUB cho điện thoại và máy đọc sách, có mục lục chương"
                  >
                    <Download size={16} /> Tải EPUB
                  </a>
                )}
                {activeStatus.done && (
                  <a
                    href={api.getPdfDownloadUrl(activeJobId, true)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary"
                    title="Dựng lại PDF với định dạng mới nhất (mất khoảng 10–20 giây) rồi tải về"
                    onClick={() => {
                      showToast('Đang tạo lại PDF với định dạng mới nhất, file sẽ tự tải về sau ít giây...', 'info');
                      setTimeout(() => fetchJobs(true), 20000);
                    }}
                  >
                    <Wand2 size={16} /> Tạo lại PDF
                  </a>
                )}
                {activeJob.has_html && (
                  <a
                    href={api.getHtmlDownloadUrl(activeJobId)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary"
                  >
                    <FileDown size={16} /> HTML
                  </a>
                )}
                <button
                  className="btn btn-ghost-danger"
                  onClick={() => setDeleteTarget(activeJob)}
                  disabled={activeStatus.running}
                  title={activeStatus.running ? 'Đang dịch, hãy tạm dừng trước khi xóa' : 'Xóa cuốn sách này'}
                >
                  <Trash2 size={16} /> Xóa
                </button>
              </div>
            </div>

            {/* Các thông số thống kê hàng đầu */}
            <div className="stats-grid">
              <div className="stat-card">
                <span className="stat-label">Trạng thái</span>
                <span className={`stat-value stat-status tone-${activeStatus.tone}`}>{activeStatus.label}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Tiến trình</span>
                <span className="stat-value">{Math.round(activeJob.progress)}%</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Trang hiện tại / Tổng</span>
                <span className="stat-value">{activeJob.current_page} / {activeJob.total_pages}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Thời gian còn lại</span>
                <span className="stat-value">
                  {activeStatus.done ? 'Xong' : formatEta(activeJob.eta_seconds) || '—'}
                </span>
                <span className="stat-sub">
                  {activeStatus.done
                    ? `${activeJob.total_words.toLocaleString('vi-VN')} từ`
                    : activeJob.sec_per_page
                      ? `${activeJob.sec_per_page.toFixed(1)} giây/trang${activeStatus.queued ? ' · khi bắt đầu dịch' : ''}`
                      : 'Chưa có số liệu tốc độ'}
                </span>
              </div>
            </div>

            {/* Bố cục Grid Dashboard 2 cột */}
            <div className="dashboard-grid">
              <TranslationControl
                activeJob={activeJob}
                statusInfo={activeStatus}
                toneStyle={toneStyle}
                setToneStyle={setToneStyle}
                customInstructions={customInstructions}
                setCustomInstructions={setCustomInstructions}
                translatorProvider={translatorProvider}
                setTranslatorProvider={setTranslatorProvider}
                translatorModel={selectedModel}
                envDefaults={queue?.default_models}
                setTranslatorModel={setTranslatorModel}
                sourceLanguage={sourceLanguage}
                setSourceLanguage={setSourceLanguage}
                onStart={handleStartTranslate}
                onPause={handlePauseTranslate}
                onResetClick={() => setShowResetModal(true)}
              />

              <GlossaryEditor
                activeJob={activeJob}
                glossary={glossary}
                loadingGlossary={loadingGlossary}
                scanLoading={scanLoading}
                scanMessage={scanMessage}
                savingGlossary={savingGlossary}
                newTermEn={newTermEn}
                setNewTermEn={setNewTermEn}
                newTermVi={newTermVi}
                setNewTermVi={setNewTermVi}
                newTermDesc={newTermDesc}
                setNewTermDesc={setNewTermDesc}
                onScan={handleScanGlossary}
                onAdd={handleAddGlossaryItem}
                onRemove={handleRemoveGlossaryItem}
                onSave={handleSaveGlossary}
              />

              <BilingualReader
                sourceLanguage={activeJob.source_language || 'en'}
                chunks={chunks}
                loadingChunks={loadingChunks}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                onRefresh={() => fetchChunks(activeJobId)}
              />
            </div>
          </>
        )}
      </main>
      )}

      {/* Modal Reset (Dịch lại) */}
      {showResetModal && (
        <ResetModal
          onClose={() => setShowResetModal(false)}
          onReset={handleResetTranslation}
          resetStartPage={resetStartPage}
          setResetStartPage={setResetStartPage}
          resetEndPage={resetEndPage}
          setResetEndPage={setResetEndPage}
        />
      )}

      {/* Modal xác nhận xóa sách */}
      {deleteTarget && (
        <ConfirmModal
          danger
          title="Xóa cuốn sách này?"
          confirmLabel="Xóa vĩnh viễn"
          busy={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
          message={
            <>
              <p><strong>{displayName(deleteTarget)}</strong></p>
              <p>
                Bản dịch, bảng từ vựng, file gốc đã tải lên và file PDF/EPUB/HTML bản dịch sẽ bị xóa khỏi máy.
                Thao tác này <strong>không thể hoàn tác</strong>.
              </p>
            </>
          }
        />
      )}

      {editTarget && (
        <EditBookModal
          job={editTarget}
          busy={savingDetails}
          onCancel={() => setEditTarget(null)}
          onSave={handleSaveDetails}
        />
      )}

      {readerJobId && <ReaderMode jobId={readerJobId} onClose={handleCloseReader} />}

      {showPhone && <PhoneModal onClose={() => setShowPhone(false)} />}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default App;
