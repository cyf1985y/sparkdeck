import { Ticket } from 'lucide-react';
import type { GameSession } from '../types';
import { TimerBadge } from './TimerBadge';

/** 目前輪到誰、剩餘 Pass 次數與計時器。 */
export function PlayerBar({ session }: { session: GameSession }) {
  const player = session.players[session.currentPlayerIndex];
  const { timerSeconds } = session.settings;
  return (
    <div className="flex items-center gap-3 px-5 pb-3">
      <div className="min-w-0 flex-1">
        {session.anonymous ? (
          <p className="text-lg font-bold">輪流回答，誰先都可以</p>
        ) : (
          <>
            <p className="text-sm font-medium text-muted">輪到</p>
            <p className="truncate text-2xl font-bold" aria-live="polite">
              {player.name}
            </p>
          </>
        )}
      </div>
      {timerSeconds !== null && (
        <TimerBadge key={session.currentCardId} seconds={timerSeconds} startedAt={session.timerStartedAt} />
      )}
      <span
        className="inline-flex h-9 items-center gap-1 rounded-full bg-card px-3 text-base font-bold tabular-nums ring-1 ring-line"
        aria-label={`${session.anonymous ? '全場' : player.name}還能換 ${player.passesRemaining} 張`}
      >
        <Ticket className="size-4" aria-hidden="true" />×{player.passesRemaining}
      </span>
    </div>
  );
}
