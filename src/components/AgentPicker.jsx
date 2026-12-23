import React from 'react';
import { AGENTS } from '../lib/agents';

export function AgentPicker({ value, onChange, disabled, label }) {
  return (
    <div className="narrator-filters" role="radiogroup" aria-label={label}>
      {AGENTS.map(a => (
        <button
          key={a.id} type="button" role="radio" aria-checked={value === a.id} disabled={disabled}
          className={`chip ${value === a.id ? 'is-on' : ''}`} onClick={() => onChange(a.id)}
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}
