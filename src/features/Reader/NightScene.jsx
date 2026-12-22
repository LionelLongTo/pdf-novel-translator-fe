import React, { useEffect, useRef } from 'react';

const STREAKS = 70;

// Mưa rơi mờ ở hai bên trang sách, chừa phần chữ ra (mặt nạ trong CSS)
function RainPane() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const pen = canvas.getContext('2d');
    if (!pen) return undefined;
    // Máy tắt hiệu ứng chuyển động: vẽ mưa đứng yên
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const drops = Array.from({ length: STREAKS }, () => ({
      x: Math.random(), y: Math.random(), depth: 0.35 + Math.random() * 0.65,
    }));
    let frame = 0;
    let last = performance.now();
    const draw = (now) => {
      const passed = Math.min(0.05, (now - last) / 1000);
      last = now;
      pen.clearRect(0, 0, canvas.width, canvas.height);
      for (const d of drops) {
        d.y += passed * d.depth * 1.25;
        if (d.y > 1.05) {
          d.y = -0.1;
          d.x = Math.random();
        }
        const x = d.x * canvas.width;
        const y = d.y * canvas.height;
        pen.strokeStyle = `rgba(190, 205, 225, ${0.42 * d.depth})`;
        pen.lineWidth = d.depth * 1.3;
        pen.beginPath();
        pen.moveTo(x, y);
        pen.lineTo(x - 3 * d.depth, y + 34 * d.depth);
        pen.stroke();
      }
      if (!still) frame = requestAnimationFrame(draw);
    };
    const watcher = new ResizeObserver(() => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      cancelAnimationFrame(frame);
      draw(performance.now());
    });
    watcher.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
    };
  }, []);
  return <canvas className="night-rain" ref={canvasRef} />;
}

/** Cảnh nền của chế độ đèn bàn: quầng đèn, mưa, ánh lửa. */
export function NightScene({ rain, fire }) {
  return (
    <div className="night-scene" aria-hidden="true">
      <div className="night-lamp" />
      {rain && <RainPane />}
      {fire && <div className="night-fire" />}
    </div>
  );
}
