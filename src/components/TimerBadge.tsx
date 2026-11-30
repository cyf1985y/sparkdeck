import { Timer } from 'lucide-react';
import { useEffect, useState } from 'react';

interface TimerBadgeProps {
  seconds: number;
  /** 翻牌的時間點；null 表示尚未開始。 */
  startedAt: number | null;
}

/** 軟性計時器：歸零只提醒，不強制換人。 */
export function TimerBadge({ seconds, startedAt }: TimerBadgeProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [startedAt]);

  const left =
    startedAt === null
      ? seconds
      : Math.min(seconds, Math.max(0, Math.ceil(seconds - (now - startedAt) / 1000)));
  const done = startedAt !== null && left === 0;

  useEffect(() => {
    if (done && 'vibrate' in navigator) navigator.vibrate(200);
  }, [done]);

  const label = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return (
    <span
      role="timer"
      aria-label={done ? '時間到' : `剩餘 ${left} 秒`}
      className={`inline-flex h-9 items-center gap-1 rounded-full px-3 text-base font-bold tabular-nums ${
        done ? 'bg-lv3 text-white' : 'bg-card text-ink ring-1 ring-line'
      }`}
    >
      <Timer className="size-4" aria-hidden="true" />
      {done ? '時間到' : label}
    </span>
  );
}
