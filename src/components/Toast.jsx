import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ICONS = { success: CheckCircle2, error: AlertCircle, info: Info };

export function Toast({ toast, onClose }) {
  if (!toast) return null;
  const Icon = ICONS[toast.type] || Info;
  return (
    <div className={`toast toast-${toast.type || 'info'}`} role="status" aria-live="polite">
      <Icon size={18} />
      <span className="toast-text">{toast.message}</span>
      <button className="toast-close" onClick={onClose} aria-label="Đóng thông báo">
        <X size={14} />
      </button>
    </div>
  );
}
