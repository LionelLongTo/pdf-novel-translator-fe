import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Download, 
  Play, 
  RefreshCw, 
  Sparkles, 
  Sliders 
} from 'lucide-react';
import { api } from './lib/api';
import { useJobStatus } from './hooks/useJobStatus';
import { DragDropUpload } from './components/DragDropUpload';
import { EmptyState } from './components/EmptyState';
import { ResetModal } from './components/ResetModal';
import { BookList } from './features/Dashboard/BookList';
import { TranslationControl } from './features/Translation/TranslationControl';
import { GlossaryEditor } from './features/Glossary/GlossaryEditor';
import { BilingualReader } from './features/Reader/BilingualReader';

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
  const [translatorModel, setTranslatorModel] = useState('deepseek-v4-pro');

  // Đổi provider kèm đổi model cho khớp: Antigravity dùng model Gemini (gemini-...), Claude dùng sonnet/opus/haiku,
  // các provider khác dùng model mặc định cũ
  const handleProviderChange = (provider) => {
    setTranslatorProvider(provider);
    const model = translatorModel || '';
    const isGeminiModel = model.startsWith('gemini');
    const isClaudeModel = ['sonnet', 'opus', 'haiku'].includes(model) || model.startsWith('claude');
    if (provider === 'antigravity') {
      if (!isGeminiModel) setTranslatorModel('gemini-4-neon-medium');
    } else if (provider === 'claude') {
      if (!isClaudeModel) setTranslatorModel('sonnet');
    } else if (isGeminiModel || isClaudeModel) {
      setTranslatorModel('deepseek-v4-pro');
    }
  };


  // Tận dụng custom hook để quản lý trạng thái Job & Polling tiến độ
  const { 
    activeJob, 
    setActiveJob, 
    startPolling, 
    stopPolling 
  } = useJobStatus(activeJobId, (updatedJobData) => {
    // Callback cập nhật danh sách sách bên sidebar
    setJobs(prevJobs => 
      prevJobs.map(j => j.id === updatedJobData.id ? { 
        ...j, 
        progress: updatedJobData.progress, 
        status: updatedJobData.status 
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
  }, []);

  // Sync cấu hình khi đổi sách active
  useEffect(() => {
    if (activeJob) {
      setToneStyle(activeJob.tone_style || 'literary');
      setCustomInstructions(activeJob.custom_instructions || '');
      setTranslatorProvider(activeJob.translator_provider || 'openrouter');
      setTranslatorModel(activeJob.translator_model || 'deepseek-v4-pro');
    }
  }, [activeJob]);


  // Fetch danh sách jobs
  const fetchJobs = async () => {
    setLoadingJobs(true);
    try {
      const data = await api.getJobs();
      setJobs(data);
    } catch (error) {
      console.error('Không thể tải danh sách tài liệu:', error);
    } finally {
      setLoadingJobs(false);
    }
  };

  // Chọn sách tích cực
  const handleSelectJob = async (jobId) => {
    setActiveJobId(jobId);
    setNewUploadedJob(null);
    
    // Fetch thông tin bổ trợ
    fetchGlossary(jobId);
    fetchChunks(jobId);
  };

  // Fetch glossary của job
  const fetchGlossary = async (jobId) => {
    setLoadingGlossary(true);
    try {
      const data = await api.getGlossary(jobId);
      setGlossary(data);
    } catch (error) {
      console.error('Lỗi khi tải bảng từ vựng:', error);
    } finally {
      setLoadingGlossary(false);
    }
  };

  // Fetch chunks song ngữ
  const fetchChunks = async (jobId, showLoader = true) => {
    if (showLoader) setLoadingChunks(true);
    try {
      const data = await api.getChunks(jobId);
      setChunks(data);
    } catch (error) {
      console.error('Lỗi khi tải các phân đoạn dịch:', error);
    } finally {
      if (showLoader) setLoadingChunks(false);
    }
  };

  // Callback khi bắt đầu upload file
  const handleUploadStart = () => {
    setUploading(true);
    setUploadError(null);
  };

  // Callback khi upload file thành công
  const handleUploadSuccess = (result) => {
    setNewUploadedJob(result);
    setUploading(false);
    fetchJobs(); // Làm mới danh sách sidebar
  };

  // Callback khi upload bị lỗi
  const handleUploadError = (errorMsg) => {
    setUploadError(errorMsg);
    setUploading(false);
  };

  // Bắt đầu dịch thuật
  const handleStartTranslate = async () => {
    const targetId = activeJobId || (newUploadedJob && newUploadedJob.job_id);
    if (!targetId) return;

    try {
      const settings = {
        tone_style: toneStyle,
        custom_instructions: customInstructions,
        translator_provider: translatorProvider,
        translator_model: translatorModel,
        glossary: glossary.map(item => ({
          term_en: item.term_en,
          term_vi: item.term_vi,
          description: item.description || ''
        }))
      };


      const updatedJob = await api.startTranslation(targetId, settings);
      setActiveJob(updatedJob);
      if (!activeJobId) {
        setActiveJobId(targetId);
      }
      startPolling(targetId);
      fetchJobs();
    } catch (error) {
      alert(error.message);
    }
  };

  // Tạm dừng dịch thuật
  const handlePauseTranslate = async () => {
    if (!activeJobId) return;
    try {
      const updatedJob = await api.pauseTranslation(activeJobId);
      setActiveJob(updatedJob);
      stopPolling();
      fetchJobs();
    } catch (error) {
      alert(error.message);
    }
  };

  // Quét glossary tự động
  const handleScanGlossary = async () => {
    if (!activeJobId) return;
    setScanLoading(true);
    setScanMessage('Đang lưu cấu hình dịch và chuẩn bị quét...');
    try {
      // 1. Lưu cấu hình hiện tại (Cổng dịch, văn phong, xưng hô, glossary hiện tại) lên DB trước
      const currentSettings = {
        tone_style: toneStyle,
        custom_instructions: customInstructions,
        translator_provider: translatorProvider,
        translator_model: translatorModel,
        glossary: glossary.map(item => ({
          term_en: item.term_en,
          term_vi: item.term_vi,
          description: item.description || ''
        }))
      };
      await api.saveSettings(activeJobId, currentSettings);

      // 2. Tiến hành quét glossary tự động
      setScanMessage('Đang phân tích 10 trang đầu của sách để nhận diện nhân vật & xưng hô...');
      const scanRes = await api.scanGlossary(activeJobId);
      
      const currentTerms = glossary.map(i => i.term_en.toLowerCase());
      const filteredSuggestions = scanRes.suggestions.filter(
        sug => !currentTerms.includes(sug.term_en.toLowerCase())
      );
      
      const newGlossaryList = [...glossary, ...filteredSuggestions];
      setGlossary(newGlossaryList);
      setScanMessage(`Quét thành công! Tìm thấy thêm ${filteredSuggestions.length} gợi ý từ vựng mới.`);
      
      // Tự động lưu glossary đề xuất
      await api.saveGlossary(activeJobId, newGlossaryList.map(item => ({
        term_en: item.term_en,
        term_vi: item.term_vi,
        description: item.description || ''
      })));
    } catch (error) {
      setScanMessage('Lỗi quét đề xuất từ vựng: ' + error.message);
    } finally {
      setScanLoading(false);
    }
  };

  // Thêm từ vựng thủ công
  const handleAddGlossaryItem = () => {
    if (!newTermEn.trim() || !newTermVi.trim()) {
      alert('Vui lòng điền tên tiếng Anh và bản dịch tiếng Việt.');
      return;
    }

    const newItem = {
      id: Date.now(),
      term_en: newTermEn.trim(),
      term_vi: newTermVi.trim(),
      description: newTermDesc.trim(),
      is_auto_suggested: false
    };

    setGlossary([...glossary, newItem]);
    setNewTermEn('');
    setNewTermVi('');
    setNewTermDesc('');
  };

  // Xóa từ vựng khỏi danh sách
  const handleRemoveGlossaryItem = (indexToRemove) => {
    const updated = glossary.filter((_, idx) => idx !== indexToRemove);
    setGlossary(updated);
  };

  // Lưu glossary lên DB
  const handleSaveGlossary = async () => {
    if (!activeJobId) return;
    setSavingGlossary(true);
    try {
      const savedItems = await api.saveGlossary(
        activeJobId,
        glossary.map(item => ({
          term_en: item.term_en,
          term_vi: item.term_vi,
          description: item.description || ''
        }))
      );
      setGlossary(savedItems);
      alert('Lưu bảng từ vựng thành công!');
    } catch (error) {
      alert(error.message);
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
      start = parseInt(resetStartPage);
      end = parseInt(resetEndPage);
      if (isNaN(start) || isNaN(end) || start < 1 || end < start) {
        alert('Khoảng trang không hợp lệ. Vui lòng kiểm tra lại.');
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
      fetchJobs();
      alert(resetRange ? `Đã reset khoảng trang ${start} - ${end} thành công.` : 'Đã đặt lại toàn bộ tiến trình dịch.');
    } catch (error) {
      alert(error.message);
    }
  };

  // Helper format thời gian ước lượng
  const formatDuration = (seconds) => {
    if (seconds <= 0) return '0s';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hrs > 0) {
      return `${hrs}h ${mins}m`;
    }
    return `${mins}m ${secs}s`;
  };

  return (
    <div className="app-container">
      {/* Background decoration elements */}
      <div className="background-decorations">
        <div className="sunset-sun"></div>
        <div className="palm-decor-right"></div>
      </div>

      {/* Cột Trái: Sidebar */}
      <aside className="sidebar">
        <BookList 
          jobs={jobs}
          activeJobId={activeJobId}
          onSelectJob={handleSelectJob}
          loading={loadingJobs}
          onAddBookClick={() => {
            setActiveJobId(null);
            setNewUploadedJob(null);
            stopPolling();
          }}
        />
        {/* Decorative Palm leaf bottom left sidebar */}
        <div className="palm-decor-left"></div>
      </aside>

      {/* Cột Phải: Main Content Workspace */}
      <main className="main-content">
        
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

        {/* Trường hợp 2: Vừa upload sách mới xong -> Cấu hình xưng hô ban đầu */}
        {!activeJobId && newUploadedJob && (
          <div className="glass-card" style={{ maxWidth: '700px', margin: '40px auto' }}>
            <div className="card-title-bar">
              <h2 className="card-title"><Sparkles size={24} /> Khởi tạo bản dịch mới</h2>
            </div>
            
            <div style={{ marginBottom: '20px' }}>
              <p style={{ fontWeight: 'bold', fontSize: '1.1rem', marginBottom: '8px' }}>
                📖 Tên file: {newUploadedJob.filename}
              </p>
              <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginTop: '16px' }}>
                <div className="stat-card">
                  <span className="stat-label">Tổng số trang</span>
                  <span className="stat-value">{newUploadedJob.total_pages}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Ước lượng chi phí</span>
                  <span className="stat-value">${newUploadedJob.estimated_cost.toFixed(2)}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Ước tính thời gian</span>
                  <span className="stat-value">{formatDuration(newUploadedJob.estimated_time)}</span>
                </div>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Cổng dịch (Provider)</label>
              <select 
                className="form-select"
                value={translatorProvider}
                onChange={(e) => handleProviderChange(e.target.value)}
              >
                <option value="openrouter">OpenRouter API (Tài khoản OpenRouter)</option>
                <option value="google">Google Gemini API (Xoay vòng 5 Keys cá nhân)</option>
                <option value="alibaba">Alibaba Model Studio (Qwen Singapore)</option>
                <option value="antigravity">Antigravity CLI (agy - tài khoản Google)</option>
                <option value="claude">Claude CLI (claude - tài khoản Claude)</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Phong cách / Văn văn phong dịch</label>
              <select 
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
              <label className="form-label">Lưu ý xưng hô & Hướng dẫn dịch thuật bổ sung</label>
              <textarea 
                className="form-textarea"
                rows="4"
                placeholder="Ví dụ: Nhân vật chính nam tên Arthur gọi Lily là 'em' xưng 'tôi'. Cách hành văn mượt mà tự nhiên, không bị Convert..."
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
              />
            </div>

            <div className="action-buttons" style={{ marginTop: '24px' }}>
              <button 
                className="btn btn-primary"
                onClick={handleStartTranslate}
              >
                <Play size={18} /> Bắt đầu tiến trình dịch ngay
              </button>
              <button 
                className="btn btn-secondary"
                onClick={() => setNewUploadedJob(null)}
              >
                Hủy bỏ
              </button>
            </div>
          </div>
        )}

        {/* Trường hợp 3: Đã chọn sách -> Dashboard chính */}
        {activeJobId && activeJob && (
          <>
            {/* Header trên */}
            <div className="top-header">
              <div className="header-title-section">
                <h1 className="header-title">
                  <FileText size={32} style={{ color: 'var(--color-accent-pink)' }} />
                  {activeJob.filename}
                </h1>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '6px' }}>
                  <span className="header-subtitle">Mã tài liệu: {activeJob.id}</span>
                  <span className={`tone-badge ${activeJob.tone_style}`}>
                    {activeJob.tone_style === 'literary' ? 'Văn học' :
                     activeJob.tone_style === 'detective' ? 'Trinh thám' :
                     activeJob.tone_style === 'modern' ? 'Hiện đại' :
                     activeJob.tone_style === 'horror' ? 'Kinh dị' : 'Cổ điển'}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                {activeJob.status === 'translating' && (
                  <button className="btn btn-secondary" onClick={() => fetchChunks(activeJobId)}>
                    <RefreshCw size={16} /> Làm mới nội dung dịch
                  </button>
                )}
                {activeJob.has_pdf && (
                  <a 
                    href={api.getPdfDownloadUrl(activeJobId)} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="btn btn-primary"
                  >
                    <Download size={16} /> Tải bản dịch PDF (Chuẩn)
                  </a>
                )}
                {activeJob.has_html && (
                  <a 
                    href={api.getHtmlDownloadUrl(activeJobId)} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="btn btn-secondary"
                  >
                    <Download size={16} /> Tải HTML dự phòng
                  </a>
                )}
              </div>
            </div>

            {/* Các thông số thống kê hàng đầu */}
            <div className="stats-grid">
              <div className="stat-card">
                <span className="stat-label">Trạng thái</span>
                <span style={{ 
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.4rem',
                  fontWeight: 800,
                  color: activeJob.status === 'completed' ? 'var(--color-accent-green)' : 
                         activeJob.status === 'translating' ? 'var(--color-accent-blue)' : 'var(--color-text-muted)'
                }}>
                  {activeJob.status === 'completed' ? 'Hoàn thành' : 
                   activeJob.status === 'translating' ? 'Đang dịch' : 
                   activeJob.status === 'paused' ? 'Tạm dừng' : activeJob.status}
                </span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Tiến trình</span>
                <span className="stat-value">{Math.round(activeJob.progress)}%</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Trang hiện tại / Tổng trang</span>
                <span className="stat-value">{activeJob.current_page} / {activeJob.total_pages}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Tổng số từ</span>
                <span className="stat-value">{activeJob.total_words.toLocaleString('vi-VN')}</span>
              </div>
            </div>

            {/* Bố cục Grid Dashboard 2 cột */}
            <div className="dashboard-grid">
              
              {/* Card 1: Cấu hình và Điều khiển Dịch */}
              <TranslationControl 
                activeJob={activeJob}
                toneStyle={toneStyle}
                setToneStyle={setToneStyle}
                customInstructions={customInstructions}
                setCustomInstructions={setCustomInstructions}
                translatorProvider={translatorProvider}
                setTranslatorProvider={handleProviderChange}
                translatorModel={translatorModel}
                setTranslatorModel={setTranslatorModel}
                onStart={handleStartTranslate}
                onPause={handlePauseTranslate}
                onResetClick={() => setShowResetModal(true)}
              />



              {/* Card 2: Bảng Từ Vựng Nhân Vật (Glossary Editor) */}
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

              {/* Card 3: Preview bản dịch song ngữ */}
              <BilingualReader 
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
    </div>
  );
}

export default App;
