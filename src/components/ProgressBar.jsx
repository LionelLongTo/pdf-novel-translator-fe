import React from 'react';

export function ProgressBar({ progress, label = 'Tiến độ dịch thuật', active = false }) {
  const safeProgress = Math.max(0, Math.min(100, progress || 0));

  return (
    <div className="progress-bar-wrapper">
      <div className="progress-bar-label">
        <span>{label}</span>
        <span>{safeProgress.toFixed(1)}%</span>
      </div>
      <div className={`progress-bar-track ${active ? 'is-active' : ''}`} role="progressbar" aria-valuenow={Math.round(safeProgress)} aria-valuemin={0} aria-valuemax={100}>
        <div 
          className="progress-bar-fill" 
          style={{ width: `${safeProgress}%` }}
        ></div>
      </div>
    </div>
  );
}
