// "Đóng bìa" cho sách trên kệ: từ màu lấy ở ảnh bìa, chọn màu vải trầm, màu nhũ và kiểu gáy.
// Cùng một cuốn luôn ra cùng một kiểu.

const PLAIN_CLOTHS = ['#6b2b2b', '#2b3a52', '#33452f', '#5a4630', '#3d3350', '#3a3f45'];

function hashOf(id) {
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 99991;
  return h;
}

function toHsl(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  if (!d) return [0, 0, l];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}

const hsl = (h, s, l) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;

export function bindingOf(job) {
  const seed = hashOf(job.id);
  const [h, s, l] = toHsl(job.spine?.bg || PLAIN_CLOTHS[seed % PLAIN_CLOTHS.length]);
  const pale = l > 0.72 && s < 0.45;
  let cloth;
  let foil;
  if (pale) { // bìa trắng / kem: vải lanh sáng, chữ nâu đen
    cloth = hsl(s ? h : 38, 0.18, 0.7);
    foil = '#34261b';
  } else {
    cloth = hsl(h, Math.min(s * 0.75, 0.46), 0.13 + Math.min(l, 0.75) * 0.19);
    foil = s < 0.15 || (h > 170 && h < 300) ? '#d3d5d3' : '#dcc291'; // nhũ bạc cho tông lạnh, nhũ vàng cho tông ấm
  }
  return {
    vars: { '--cloth': cloth, '--foil': foil },
    className: `bind-${seed % 4} face-${(seed >> 3) % 3}${pale ? ' is-pale' : ''}`,
    height: 280 + (seed % 9) * 5,
    hue: pale ? 1000 + l : s < 0.12 ? 900 + l : h, // để xếp theo màu: đỏ tới tím, rồi xám, rồi trắng
  };
}
