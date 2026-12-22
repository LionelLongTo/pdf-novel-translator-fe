// Ngôn ngữ gốc của sách mà backend hỗ trợ (đích luôn là tiếng Việt).
// Khớp với app/services/languages.py bên backend.
export const SOURCE_LANGUAGES = [
  { code: 'en', label: 'Tiếng Anh' },
  { code: 'fr', label: 'Tiếng Pháp' },
  { code: 'es', label: 'Tiếng Tây Ban Nha' },
  { code: 'de', label: 'Tiếng Đức' },
  { code: 'it', label: 'Tiếng Ý' },
  { code: 'ru', label: 'Tiếng Nga' },
  { code: 'nl', label: 'Tiếng Hà Lan' },
  { code: 'ja', label: 'Tiếng Nhật' },
  { code: 'zh', label: 'Tiếng Trung' },
];

export const languageLabel = (code) =>
  (SOURCE_LANGUAGES.find(l => l.code === code) || SOURCE_LANGUAGES[0]).label;
