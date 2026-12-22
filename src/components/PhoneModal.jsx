import React, { useCallback, useEffect, useState } from 'react';
import { Smartphone, RefreshCw, AlertCircle } from 'lucide-react';
import { api } from '../lib/api';

// Bật/tắt trang đọc trên điện thoại và hiện mã QR để quét
export function PhoneModal({ onClose }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(0);

  const run = useCallback(async (action) => {
    setBusy(true);
    setError(null);
    try {
      setState(await action());
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { run(api.getPhone); }, [run]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const addresses = state?.addresses || [];
  const address = addresses[selected] || addresses[0];
  const problem = error || state?.error;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="phone-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="phone-title" className="modal-title"><Smartphone size={22} /> Đọc trên điện thoại</h2>
        <div className="modal-body">
          {problem && <div className="alert alert-error"><AlertCircle size={16} /><span>{problem}</span></div>}

          {!state && !error && <p><RefreshCw className="animate-spin" size={16} /> Đang tải...</p>}

          {state && !state.running && (
            <p>
              Đọc các cuốn đã dịch ngay trên trình duyệt điện thoại, không cần tải file. Điện thoại phải dùng cùng Wi-Fi
              với máy tính này. Chỉ người quét mã QR mới vào được, và chỉ đọc chứ không sửa hay xóa được sách.
            </p>
          )}

          {address && (
            <div className="phone-access">
              {address.qr
                ? <img src={address.qr} alt="Mã QR để mở trang đọc trên điện thoại" width="220" height="220" />
                : <p>Chưa tạo được mã QR. Hãy mở địa chỉ bên dưới trên điện thoại.</p>}
              <ol>
                <li>Nối điện thoại vào cùng Wi-Fi với máy tính.</li>
                <li>Mở camera và quét mã này.</li>
                <li>Lưu trang vào dấu trang để lần sau mở nhanh.</li>
              </ol>
              <code>{address.url}</code>
              {addresses.length > 1 && (
                <label className="phone-other">
                  Không vào được? Thử địa chỉ khác:
                  <select className="form-select" value={selected} onChange={(e) => setSelected(Number(e.target.value))}>
                    {addresses.map((a, i) => <option key={a.url} value={i}>{new URL(a.url).host}</option>)}
                  </select>
                </label>
              )}
              <small className="form-hint">Máy tính phải bật và NovelTrans phải đang mở. Đừng gửi mã này cho người khác.</small>
            </div>
          )}
          {state?.running && !address && <p>Máy tính chưa nối vào mạng nào.</p>}
        </div>
        <div className="modal-actions">
          {state?.running && (
            <>
              <button className="btn btn-ghost-danger" disabled={busy} onClick={() => run(() => api.setPhone(false))}>Tắt</button>
              <button className="btn btn-secondary" disabled={busy} onClick={() => run(api.resetPhoneKey)} title="Các điện thoại đã quét trước đó sẽ phải quét lại">Đổi mã</button>
            </>
          )}
          {state && !state.running && (
            <button className="btn btn-primary" disabled={busy} onClick={() => run(() => api.setPhone(true))} autoFocus>
              {busy ? 'Đang bật...' : 'Bật'}
            </button>
          )}
          <button className="btn btn-secondary" onClick={onClose}>Đóng</button>
        </div>
      </div>
    </div>
  );
}
