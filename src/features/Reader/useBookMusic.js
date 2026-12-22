import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';

const POLL_MS = 2500;
const trackKey = (jobId) => `nt-music-${jobId}`;

/**
 * Nhạc YouTube do agent chọn cho cuốn đang đọc. autoPlay: mở sách là phát tiếp nhạc đã chọn lần trước.
 */
export function useBookMusic({ jobId, autoPlay, onPlayingChange }) {
  const [music, setMusic] = useState(null);    // { agent, mood, wish, tracks: [{ id, title, channel, why }] }
  const [picking, setPicking] = useState(null); // agent đang chọn
  const [error, setError] = useState(null);
  const [index, setIndex] = useState(null);     // bài đang mở, null = tắt nhạc
  const alive = useRef(true);
  const timer = useRef(null);

  const play = useCallback((i) => {
    setIndex(i);
    onPlayingChange(true);
    localStorage.setItem(trackKey(jobId), String(i));
  }, [jobId, onPlayingChange]);

  const stop = useCallback(() => {
    setIndex(null);
    onPlayingChange(false);
  }, [onPlayingChange]);

  // Hỏi lại tới khi agent chọn xong; mất mạng giữa chừng thì hỏi tiếp
  const follow = useCallback((state, playWhenDone) => {
    if (!alive.current) return;
    setPicking(state.picking);
    if (state.picking) {
      timer.current = setTimeout(async () => {
        const next = await api.getMusic(jobId).catch(() => state);
        follow(next, true);
      }, POLL_MS);
      return;
    }
    setError(state.error);
    setMusic(state.music);
    if (playWhenDone && state.music && !state.error) play(0);
  }, [jobId, play]);

  useEffect(() => {
    alive.current = true;
    api.getMusic(jobId).then(state => {
      if (!alive.current) return;
      follow(state, false);
      if (autoPlay && !state.picking && state.music) {
        const last = parseInt(localStorage.getItem(trackKey(jobId)), 10);
        play(last < state.music.tracks.length ? last : 0);
      }
    }).catch(() => {}); // backend cũ: bấm chọn nhạc sẽ báo cần mở lại app
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
    };
  }, [jobId]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = async (agent, wish) => {
    setError(null);
    setPicking(agent);
    try {
      follow(await api.pickMusic(jobId, agent, wish), true);
    } catch (e) {
      if (!alive.current) return;
      setPicking(null);
      setError(e.message);
    }
  };

  const count = music?.tracks.length || 0;
  const step = useCallback((by) => {
    if (count && index !== null) play((index + by + count) % count);
  }, [count, index, play]);

  return { music, picking, error, setError, index, track: index === null ? null : music?.tracks[index] || null, count, play, stop, step, pick };
}
