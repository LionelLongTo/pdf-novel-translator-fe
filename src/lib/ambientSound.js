// Tiếng mưa và lò sưởi tự tạo bằng Web Audio: không cần tải file, chạy được khi mất mạng.
// Mỗi tiếng là một đoạn vài chục giây, đuôi trộn vào đầu để lặp lại không nghe thấy chỗ nối.

const TAU = Math.PI * 2;
const RATE = 32000; // đủ cho mưa và lửa, tạo nhanh hơn 48 kHz

// Ngẫu nhiên có hạt giống: lần nào cũng ra cùng một đoạn
function randomFrom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lowpass = (rate, hz) => {
  const k = 1 - Math.exp((-TAU * hz) / rate);
  let y = 0;
  return (x) => { y += k * (x - y); return y; };
};
const highpass = (rate, hz) => {
  const low = lowpass(rate, hz);
  return (x) => x - low(x);
};

// Tiếng ngắn tắt dần: giọt mưa (có cao độ) hoặc tiếng củi nổ (nhiễu)
function addBlip(out, at, length, level, tone, rate, random) {
  const phase = random() * TAU;
  for (let i = 0; i < length && at + i < out.length; i++) {
    const fade = Math.exp((-6 * i) / length) * Math.min(1, i / 8);
    out[at + i] += level * fade * (tone ? Math.sin(phase + (TAU * tone * i) / rate) : random() * 2 - 1);
  }
}

function rain(rate, length, random) {
  const out = new Float32Array(length);
  const body = [highpass(rate, 350), lowpass(rate, 5200), lowpass(rate, 7000)];
  const far = [lowpass(rate, 420), highpass(rate, 90)];
  const swell = random() * TAU;
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    const gust = 1 + 0.16 * Math.sin(swell + t * 0.55) + 0.1 * Math.sin(swell * 2 + t * 0.23);
    const x = random() * 2 - 1;
    out[i] = gust * (0.15 * body.reduce((v, f) => f(v), x) + 0.34 * far.reduce((v, f) => f(v), x));
  }
  const drops = Math.round((length / rate) * 70);
  for (let n = 0; n < drops; n++) {
    const near = random() < 0.12; // giọt gõ lên bậu cửa: trầm và rõ hơn
    addBlip(
      out, Math.floor(random() * length), Math.round(rate * (near ? 0.03 : 0.008 + random() * 0.01)),
      (near ? 0.05 : 0.035) * (0.3 + random()), near ? 380 + random() * 700 : 1800 + random() * 3400, rate, random
    );
  }
  return out;
}

function fire(rate, length, random) {
  const out = new Float32Array(length);
  const roar = [lowpass(rate, 160), lowpass(rate, 260), highpass(rate, 60)];
  const hiss = [highpass(rate, 900), lowpass(rate, 3200)];
  const breath = lowpass(rate, 1.4); // ngọn lửa phập phồng
  for (let i = 0; i < length; i++) {
    const x = random() * 2 - 1;
    const flame = 1 + Math.max(-0.6, Math.min(0.9, breath(random() * 2 - 1) * 60));
    out[i] = flame * (1.25 * roar.reduce((v, f) => f(v), x) + 0.13 * hiss.reduce((v, f) => f(v), x));
  }
  // Củi nổ lách tách: từng chùm, phần lớn nhỏ, thỉnh thoảng một tiếng to
  let at = random() * rate * 0.5;
  while (at < length) {
    const burst = random() < 0.25 ? 3 + Math.floor(random() * 6) : 1;
    let spot = at;
    for (let n = 0; n < burst; n++) {
      const size = random() ** 3;
      addBlip(out, Math.floor(spot), Math.round(rate * (0.002 + 0.02 * size)), 0.1 + 0.62 * size, 0, rate, random);
      spot += rate * (0.01 + random() * 0.09);
    }
    at += rate * (0.05 + random() ** 2 * 0.9);
  }
  const soften = lowpass(rate, 6500);
  return out.map(x => Math.tanh(soften(x) * 1.2));
}

const SOUNDS = {
  rain: { make: rain, seconds: 19, level: 1.5 },
  fire: { make: fire, seconds: 23, level: 1.9 },
};

export function renderLoop(name, rate) {
  const { make, seconds } = SOUNDS[name];
  const length = Math.round(seconds * rate);
  const blend = Math.round(1.5 * rate);
  const raw = make(rate, length + blend, randomFrom(name.length * 1000 + name.charCodeAt(0)));
  const loop = raw.slice(0, length);
  for (let i = 0; i < blend; i++) {
    const k = (i / blend) * (Math.PI / 2);
    loop[i] = raw[i] * Math.sin(k) + raw[length + i] * Math.cos(k);
  }
  return loop;
}

/**
 * Bộ phát tiếng nền. set('rain', 0..1) đổi âm lượng (0 = tắt), duck(true) hạ nhỏ khi đang có giọng đọc.
 */
export function createAmbientPlayer() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return { set() {}, duck() {}, close() {} };
  const context = new Context();
  const master = context.createGain();
  master.connect(context.destination);
  const playing = {};

  // Trình duyệt chặn tiếng khi chưa có thao tác nào: phát ở lần bấm đầu tiên
  const wake = () => { if (context.state === 'suspended') context.resume().catch(() => {}); };
  window.addEventListener('pointerdown', wake);
  window.addEventListener('keydown', wake);

  const glide = (param, value, seconds) => {
    param.cancelScheduledValues(context.currentTime);
    param.setTargetAtTime(value, context.currentTime, seconds / 3);
  };

  return {
    set(name, volume) {
      let sound = playing[name];
      if (!sound) {
        if (!volume) return;
        const loop = renderLoop(name, RATE);
        const buffer = context.createBuffer(2, loop.length, RATE);
        buffer.copyToChannel(loop, 0);
        // Tai phải nghe cùng đoạn đó lệch nửa vòng: rộng như tiếng thật mà chỉ phải tạo một lần
        const half = loop.length >> 1;
        buffer.copyToChannel(loop.subarray(half), 1, 0);
        buffer.copyToChannel(loop.subarray(0, half), 1, loop.length - half);
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = buffer;
        source.loop = true;
        gain.gain.value = 0;
        source.connect(gain).connect(master);
        source.start();
        sound = playing[name] = { source, gain };
        wake();
      }
      glide(sound.gain.gain, volume ** 1.6 * SOUNDS[name].level, 1.2);
      if (!volume) {
        sound.source.stop(context.currentTime + 2.5);
        delete playing[name];
      }
    },
    duck(quiet) { glide(master.gain, quiet ? 0.4 : 1, 1); },
    close() {
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
      glide(master.gain, 0, 0.5);
      setTimeout(() => context.close().catch(() => {}), 700);
    },
  };
}
