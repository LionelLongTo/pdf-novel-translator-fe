import { useEffect, useState } from 'react';

const SPEED_KEY = 'nt-reader-speed';
export const SPEED_MIN = 1;
export const SPEED_MAX = 10;

/** Tự cuộn: chạy đều theo tốc độ đã chọn, vẫn cho người đọc cuộn tay; tới cuối sách thì dừng. */
export function useAutoScroll({ boxRef, active, hold, fontSize }) {
  const [running, setRunning] = useState(false);
  const [speed, setSpeedState] = useState(() => {
    const saved = parseInt(localStorage.getItem(SPEED_KEY), 10);
    return saved >= SPEED_MIN && saved <= SPEED_MAX ? saved : 3;
  });

  const setSpeed = (value) => {
    const next = Math.min(SPEED_MAX, Math.max(SPEED_MIN, value));
    localStorage.setItem(SPEED_KEY, String(next));
    setSpeedState(next);
  };

  useEffect(() => { if (!active) setRunning(false); }, [active]);

  useEffect(() => {
    if (!active || !running || hold) return undefined;
    // Chữ to thì mỗi dòng cao hơn: cuộn nhanh hơn để giữ cùng số dòng mỗi phút
    const pixelsPerSecond = (4 + speed * 3) * (fontSize / 20);
    let frame;
    let before = null;
    let top = boxRef.current?.scrollTop ?? 0;
    const move = (now) => {
      const box = boxRef.current;
      if (!box) return;
      if (Math.abs(box.scrollTop - top) > 3) top = box.scrollTop; // người đọc vừa cuộn tay
      if (before !== null) top += pixelsPerSecond * Math.min(0.1, (now - before) / 1000);
      before = now;
      box.scrollTop = top;
      if (top >= box.scrollHeight - box.clientHeight) setRunning(false);
      else frame = requestAnimationFrame(move);
    };
    frame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame);
  }, [active, running, hold, speed, fontSize, boxRef]);

  return { running, setRunning, speed, setSpeed };
}
