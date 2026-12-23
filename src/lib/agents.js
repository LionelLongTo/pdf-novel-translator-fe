import { useState } from 'react';

export const AGENTS = [
  { id: 'haiku', label: 'Claude Haiku' },
  { id: 'hydrogen', label: 'Gemini Hydrogen' },
];

export const agentLabel = (id) => AGENTS.find(a => a.id === id)?.label;

const KEY = 'nt-agent';

/** Agent dùng để hỏi chuyện sách và gợi ý sách, nhớ cho lần sau. */
export function useAgent() {
  const [agent, setAgent] = useState(() => (agentLabel(localStorage.getItem(KEY)) ? localStorage.getItem(KEY) : 'haiku'));
  return [agent, (id) => { localStorage.setItem(KEY, id); setAgent(id); }];
}
