import React from 'react';

export function ProgressBar({ progress, label = 'Tiến độ dịch thuật' }) {
  const safeProgress = Math.max(0, Math.min(100, progress || 0));

  return (
    <div className="progress-bar-wrapper">
      <div className="progress-bar-label">
        <span>{label}</span>
        <span>{safeProgress.toFixed(1)}%</span>
      </div>
      <div className="progress-bar-track">
        <div 
          className="progress-bar-fill" 
          style={{ width: `${safeProgress}%` }}
        ></div>
      </div>
    </div>
  );
}
