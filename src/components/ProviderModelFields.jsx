import React from 'react';
import { PROVIDERS, modelGroups } from '../lib/models';

// Hai ô chọn cổng dịch + model, dùng chung cho màn hình tạo bản dịch và bảng điều khiển
export function ProviderModelFields({ idPrefix, provider, model, envDefaults, onProviderChange, onModelChange, groupStyle }) {
  return (
    <>
      <div className="form-group" style={groupStyle}>
        <label className="form-label" htmlFor={`${idPrefix}-provider`}>Cổng dịch (Provider)</label>
        <select
          id={`${idPrefix}-provider`}
          className="form-select"
          value={provider}
          onChange={(e) => onProviderChange(e.target.value)}
        >
          {PROVIDERS.map(p => <option key={p.code} value={p.code}>{p.label}</option>)}
        </select>
      </div>

      <div className="form-group" style={groupStyle}>
        <label className="form-label" htmlFor={`${idPrefix}-model`}>Mẫu mô hình (Model)</label>
        <select
          id={`${idPrefix}-model`}
          className="form-select"
          value={model}
          onChange={(e) => onModelChange(e.target.value)}
        >
          {modelGroups(provider, envDefaults).map(g => (
            <optgroup key={g.group} label={g.group}>
              {g.models.map(m => (
                <option key={m.id} value={m.id}>
                  {m.label}{m.price ? ` · $${m.price[0]} / $${m.price[1]}` : ''}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {provider === 'openrouter' && (
          <small className="form-hint">Giá USD cho 1 triệu token đầu vào / đầu ra.</small>
        )}
        {provider === 'claude' && (
          <small className="form-hint">
            Nếu Claude từ chối dịch một đoạn, đoạn đó sẽ tự chuyển sang Antigravity CLI.
          </small>
        )}
      </div>
    </>
  );
}
