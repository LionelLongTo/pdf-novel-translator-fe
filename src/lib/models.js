// Các cổng dịch và model chọn được của từng cổng.
// price = [USD / 1 triệu token đầu vào, đầu ra] theo bảng giá OpenRouter (cập nhật 22/12/2026).
export const PROVIDERS = [
  { code: 'openrouter', label: 'OpenRouter API (Tài khoản OpenRouter)' },
  { code: 'google', label: 'Google Gemini API (Xoay vòng các key cá nhân)' },
  { code: 'alibaba', label: 'Alibaba Model Studio (Qwen Singapore)' },
  { code: 'antigravity', label: 'Antigravity CLI (agy - tài khoản Google)' },
  { code: 'claude', label: 'Claude CLI (claude - tài khoản Claude)' }
];

const MODEL_GROUPS = {
  // Các id này phải có trên https://openrouter.ai/models
  openrouter: [
    { group: 'Google Gemini', models: [
      { id: 'google/gemini-3-flash-preview', label: 'Gemini 3 Flash (nhanh, rẻ)', price: [0.5, 3] },
      { id: 'google/gemini-3.5-flash', label: 'Gemini 3.5 Flash', price: [1.5, 9] },
      { id: 'google/gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', price: [1.5, 7.5] },
      { id: 'google/gemini-4-neon', label: 'Gemini 4 Neon', price: [3, 15] },
      { id: 'google/gemini-4-carbon', label: 'Gemini 4 Carbon', price: [4, 20] }
    ] },
    { group: 'Anthropic Claude', models: [
      { id: 'anthropic/claude-haiku-5.5', label: 'Claude Haiku 5.5 (nhanh, rẻ)', price: [0.1, 0.5] },
      { id: 'anthropic/claude-sonnet-5.6', label: 'Claude Sonnet 5.6', price: [2, 10] },
      { id: 'anthropic/claude-opus-5.6', label: 'Claude Opus 5.6', price: [4, 20] }
    ] },
    { group: 'DeepSeek', models: [
      { id: 'deepseek/deepseek-v4.1-flash', label: 'DeepSeek V4.1 Flash (nhanh, rẻ)', price: [0.13, 0.59] },
      { id: 'deepseek/deepseek-v4-pro', label: 'DeepSeek V4 Pro', price: [0.888, 1.508] }
    ] },
    { group: 'Khác', models: [
      { id: 'openai/gpt-6.2-sol', label: 'GPT-6.2 Sol', price: [2, 10] },
      { id: 'qwen/qwen4-max', label: 'Qwen 4 Max', price: [1.425, 4.275] },
      { id: 'z-ai/glm-5.4', label: 'GLM-5.4', price: [1.4, 4.4] }
    ] }
  ],
  google: [
    { group: 'Google Gemini', models: [
      { id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash' },
      { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash' },
      { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite (nhanh nhất)' },
      { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
      { id: 'gemini-4-neon', label: 'Gemini 4 Neon' },
      { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon' }
    ] }
  ],
  alibaba: [
    { group: 'DeepSeek (Ưu tiên)', models: [
      { id: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro (Cực mạnh)' },
      { id: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash (Nhanh & rẻ)' },
      { id: 'deepseek-v3.2', label: 'DeepSeek V3.2 (Bản ổn định)' }
    ] },
    { group: 'GLM (Zhipu)', models: [
      { id: 'glm-5.2', label: 'GLM-5.2 (Thông minh vượt trội)' },
      { id: 'glm-5.1', label: 'GLM-5.1 (Bản tiền nhiệm)' }
    ] },
    { group: 'Qwen (Alibaba)', models: [
      { id: 'qwen3.7-plus', label: 'Qwen 3.7 Plus (Mới nhất)' },
      { id: 'qwen-plus', label: 'Qwen Plus (Cân bằng & Tốc độ)' },
      { id: 'qwen3.7-max-preview', label: 'Qwen 3.7 Max Preview (Cực mạnh)' },
      { id: 'qwen-max', label: 'Qwen Max (Thông minh nhất)' },
      { id: 'qwen3.6-plus', label: 'Qwen 3.6 Plus (Ổn định)' }
    ] }
  ],
  // Danh sách lấy từ lệnh `agy models`
  antigravity: [
    { group: 'Gemini 4 Neon', models: [
      { id: 'gemini-4-neon-low', label: 'Gemini 4 Neon (Low)' },
      { id: 'gemini-4-neon-medium', label: 'Gemini 4 Neon (Medium)' },
      { id: 'gemini-4-neon-high', label: 'Gemini 4 Neon (High)' },
      { id: 'gemini-4-neon-xhigh', label: 'Gemini 4 Neon (XHigh)' }
    ] },
    { group: 'Gemini 4 Carbon', models: [
      { id: 'gemini-4-carbon-low', label: 'Gemini 4 Carbon (Low)' },
      { id: 'gemini-4-carbon-medium', label: 'Gemini 4 Carbon (Medium)' },
      { id: 'gemini-4-carbon-high', label: 'Gemini 4 Carbon (High)' }
    ] },
    { group: 'Gemini 4 Hydrogen', models: [
      { id: 'gemini-4-hydrogen-low', label: 'Gemini 4 Hydrogen (Low)' },
      { id: 'gemini-4-hydrogen-medium', label: 'Gemini 4 Hydrogen (Medium)' },
      { id: 'gemini-4-hydrogen-high', label: 'Gemini 4 Hydrogen (High)' },
      { id: 'gemini-4-hydrogen-xhigh', label: 'Gemini 4 Hydrogen (XHigh)' }
    ] }
  ],
  claude: [
    { group: 'Claude', models: [
      { id: 'sonnet', label: 'Claude Sonnet (cân bằng chất lượng & hạn mức)' },
      { id: 'opus', label: 'Claude Opus (dịch hay nhất, tốn hạn mức hơn)' },
      { id: 'haiku', label: 'Claude Haiku (nhanh, tiết kiệm)' }
    ] }
  ]
};

const DEFAULT_MODELS = {
  openrouter: 'google/gemini-3-flash-preview',
  google: 'gemini-3.5-flash',
  alibaba: 'deepseek-v4-pro',
  antigravity: 'gemini-4-neon-medium',
  claude: 'sonnet'
};

// envDefaults: model mặc định trong .env của backend ({ openrouter, google })
const defaultModel = (provider, envDefaults) => envDefaults?.[provider] || DEFAULT_MODELS[provider];

const findModel = (provider, id) =>
  (MODEL_GROUPS[provider] || []).flatMap(g => g.models).find(m => m.id === id);

export const modelGroups = (provider, envDefaults) => {
  const groups = MODEL_GROUPS[provider] || [];
  const fallback = defaultModel(provider, envDefaults);
  return findModel(provider, fallback)
    ? groups
    : [{ group: 'Mặc định trong .env', models: [{ id: fallback, label: fallback }] }, ...groups];
};

// Model thực sự được dùng: model đang chọn nếu thuộc cổng này, nếu không thì model mặc định của cổng
export const resolveModel = (provider, model, envDefaults) =>
  findModel(provider, model) ? model : defaultModel(provider, envDefaults);

// Chi phí ước tính theo giá của model: { value, note }
export const estimateCost = (provider, model, words, pages) => {
  if (provider === 'claude' || provider === 'antigravity') {
    return { value: '$0', note: 'Trừ vào hạn mức gói tài khoản, không tính tiền theo sách' };
  }
  const price = findModel(provider, model)?.price;
  if (!price) return { value: '—', note: 'Tính theo bảng giá của nhà cung cấp' };
  // Mỗi phần dịch (~8 trang) gửi kèm khoảng 3000 token hướng dẫn, từ vựng và tóm tắt
  const input = words * 1.5 + Math.ceil(pages / 8) * 3000;
  const output = words * 2;
  const usd = (input * price[0] + output * price[1]) / 1e6;
  return { value: `~$${Math.max(0.01, usd).toFixed(2)}`, note: 'Ước lượng theo giá model; model có suy luận có thể tốn hơn' };
};
