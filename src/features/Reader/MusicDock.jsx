import React, { useEffect, useRef } from 'react';
import { SkipBack, SkipForward, X } from 'lucide-react';

let loading = null;

// Trình phát nhúng chính thức của YouTube, chỉ nạp khi có người bật nhạc
function loadYouTube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      window.onYouTubeIframeAPIReady = () => resolve(window.YT);
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.onerror = () => {
        loading = null;
        script.remove();
        reject(new Error('Không mở được YouTube. Kiểm tra lại mạng rồi thử lại.'));
      };
      document.head.appendChild(script);
    });
  }
  return loading;
}

/**
 * Khung phát nhạc. YouTube yêu cầu video phải hiện trên màn hình trong lúc phát, nên khung này không ẩn được.
 */
export function MusicDock({ track, count, volume, onStep, onClose, onError }) {
  const holder = useRef(null);
  const player = useRef(null);
  const failures = useRef(0);
  const latest = useRef({});
  latest.current = { track, count, volume, onStep, onError };

  useEffect(() => {
    let alive = true;
    loadYouTube().then(YT => {
      if (!alive) return;
      const target = document.createElement('div');
      holder.current.appendChild(target);
      const made = new YT.Player(target, {
        width: '100%',
        height: '100%',
        videoId: latest.current.track.id,
        playerVars: { autoplay: 1, playsinline: 1, rel: 0 },
        events: {
          onReady: () => {
            if (!alive) return;
            player.current = made;
            made.setVolume(latest.current.volume);
            if (made.getVideoData?.()?.video_id !== latest.current.track.id) made.loadVideoById(latest.current.track.id);
          },
          onStateChange: ({ data }) => {
            if (!alive) return;
            if (data === YT.PlayerState.PLAYING) failures.current = 0;
            if (data === YT.PlayerState.ENDED) {
              if (latest.current.count > 1) latest.current.onStep(1);
              else made.playVideo();
            }
          },
          // Video vừa bị gỡ hoặc chặn: sang bài kế, hỏng hết thì báo
          onError: () => {
            if (!alive) return;
            failures.current += 1;
            if (failures.current < latest.current.count) latest.current.onStep(1);
            else latest.current.onError('Không phát được bài nào trong danh sách này. Hãy chọn nhạc khác.');
          },
        },
      });
    }).catch(e => alive && latest.current.onError(e.message));
    const box = holder.current;
    return () => {
      alive = false;
      player.current?.destroy();
      player.current = null;
      box.replaceChildren();
    };
  }, []);

  useEffect(() => { player.current?.loadVideoById(track.id); }, [track.id]);

  // Đổi âm lượng từ từ để không giật tai khi giọng đọc bắt đầu hoặc dừng
  useEffect(() => {
    const timer = setInterval(() => {
      const p = player.current;
      if (!p) return;
      const now = p.getVolume();
      const gap = volume - now;
      if (Math.abs(gap) < 1) {
        clearInterval(timer);
        return;
      }
      p.setVolume(Math.round(now + Math.sign(gap) * Math.max(1, Math.abs(gap) / 4)));
    }, 80);
    return () => clearInterval(timer);
  }, [volume]);

  return (
    <aside className="music-dock" aria-label="Nhạc đang phát">
      <div className="music-video" ref={holder} />
      <div className="music-now">
        <span title={track.title}>{track.title}</span>
        <button className="reader-icon-btn" onClick={() => onStep(-1)} disabled={count < 2} aria-label="Bài trước" title="Bài trước"><SkipBack size={15} /></button>
        <button className="reader-icon-btn" onClick={() => onStep(1)} disabled={count < 2} aria-label="Bài sau" title="Bài sau"><SkipForward size={15} /></button>
        <button className="reader-icon-btn" onClick={onClose} aria-label="Tắt nhạc" title="Tắt nhạc"><X size={16} /></button>
      </div>
    </aside>
  );
}
