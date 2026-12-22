import { useCallback, useEffect, useRef, useState } from 'react';
import { createAmbientPlayer } from '../../lib/ambientSound';

const KEY = 'nt-ambience';
const DEFAULTS = {
  lamp: false, glow: 60,
  rain: false, rainVolume: 50,
  fire: false, fireVolume: 50,
  agent: 'haiku', musicOn: false, musicVolume: 40,
};

const load = () => {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...DEFAULTS };
  }
};

/**
 * Không khí đọc đêm: đèn bàn, tiếng mưa, lò sưởi. Nhớ lựa chọn nên lần sau mở sách là có lại ngay.
 * quiet = true khi đang có giọng đọc: tiếng nền tự nhỏ đi.
 */
export function useAmbience(quiet) {
  const [settings, setSettings] = useState(load);
  const player = useRef(null);

  const update = useCallback((patch) => setSettings(s => ({ ...s, ...patch })), []);

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(settings)); }, [settings]);

  useEffect(() => () => {
    player.current?.close();
    player.current = null;
  }, []);

  const rain = settings.rain ? settings.rainVolume / 100 : 0;
  const fire = settings.fire ? settings.fireVolume / 100 : 0;
  useEffect(() => {
    if (!player.current) {
      if (!rain && !fire) return;
      player.current = createAmbientPlayer();
    }
    player.current.set('rain', rain);
    player.current.set('fire', fire);
    player.current.duck(quiet);
  }, [rain, fire, quiet]);

  return { settings, update };
}
