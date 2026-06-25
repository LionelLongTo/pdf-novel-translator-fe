import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

export function ResetModal({ 
  onClose, 
  onReset, 
  resetStartPage, 
  setResetStartPage, 
  resetEndPage, 
  setResetEndPage 
}) {
  const handleRangeReset = () => {
    onReset(true);
  };

  const handleFullReset = () => {
    onReset(false);
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.4)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 999
    }}>
      <div className="glass-card" style={{ width: '100%', maxWidth: '480px', background: 'white', border: '2px solid var(--color-accent-pink)', padding: '28px' }}>
        <div className="card-title-bar" style={{ borderBottom: 'none', marginBottom: '12px' }}>
          <h2 className="card-title" style={{ fontSize: '1.3rem' }}><RotateCcw size={22} /> Khởi động lại dịch thuật</h2>
        </div>
        
        <p style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)', lineHeight: 1.5, marginBottom: '20px' }}>
          Bạn muốn đặt lại tiến trình dịch thuật? Bạn có thể đặt lại toàn bộ sách để dịch lại từ đầu hoặc chỉ reset một khoảng trang nhất định.
        </p>

        <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', padding: '10px 14px', borderRadius: '8px', display: 'flex', gap: '8px', color: '#b91c1c', fontSize: '0.8rem', marginBottom: '16px' }}>
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>Thao tác này sẽ xóa các phần đã dịch trước đó trong khoảng trang bị ảnh hưởng để AI dịch lại với cài đặt từ vựng/xưng hô mới.</span>
        </div>

        <div style={{ border: '1px solid var(--color-glass-border)', borderRadius: '12px', padding: '14px', background: 'var(--color-bg-cream)' }}>
          <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '10px' }}>Chỉ reset theo khoảng trang</h4>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <input 
              type="number" 
              className="form-input" 
              placeholder="Từ trang"
              value={resetStartPage}
              onChange={(e) => setResetStartPage(e.target.value)}
              style={{ width: '100%', padding: '8px' }}
            />
            <span>đến</span>
            <input 
              type="number" 
              className="form-input" 
              placeholder="Đến trang"
              value={resetEndPage}
              onChange={(e) => setResetEndPage(e.target.value)}
              style={{ width: '100%', padding: '8px' }}
            />
          </div>
          
          <button 
            className="btn btn-danger" 
            style={{ width: '100%', marginTop: '12px', padding: '8px 16px', fontSize: '0.85rem' }}
            onClick={handleRangeReset}
            disabled={!resetStartPage || !resetEndPage}
          >
            Reset khoảng trang này
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginTop: '24px' }}>
          <button 
            className="btn btn-secondary" 
            onClick={onClose}
            style={{ flex: 1 }}
          >
            Hủy bỏ
          </button>
          
          <button 
            className="btn btn-danger"
            onClick={handleFullReset}
            style={{ flex: 1 }}
          >
            Reset toàn bộ sách
          </button>
        </div>
      </div>
    </div>
  );
}
