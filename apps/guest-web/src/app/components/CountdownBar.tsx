import { useEffect, useState } from 'react';
import { nowServerMs } from '@instay/shared-types/business-date';
import { computeTtlVisualState } from '@instay/ui-kit/tokens';

interface CountdownBarProps {
  expiresAtEpochMs: number;
  totalWindowMs: number;
  label: string;
}

export function CountdownBar({ expiresAtEpochMs, totalWindowMs, label }: CountdownBarProps) {
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, expiresAtEpochMs - nowServerMs())
  );

  useEffect(() => {
    const tick = () => {
      setRemainingMs(Math.max(0, expiresAtEpochMs - nowServerMs()));
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [expiresAtEpochMs]);

  const visual = computeTtlVisualState(remainingMs, totalWindowMs);
  const mins = Math.floor(visual.remainingSeconds / 60);
  const secs = visual.remainingSeconds % 60;
  const formattedClock =
    mins > 0 ? `${mins}:${String(secs).padStart(2, '0')}` : `${visual.remainingSeconds}s`;

  const barColor =
    visual.urgencyTier === 'CRITICAL'
      ? 'bg-[#B91C1C]'
      : visual.urgencyTier === 'WARNING'
        ? 'bg-[#B45309]'
        : visual.urgencyTier === 'NORMAL'
          ? 'bg-[#15803D]'
          : 'bg-[#A8A29E]';

  const textColor =
    visual.urgencyTier === 'CRITICAL'
      ? 'text-[#B91C1C]'
      : visual.urgencyTier === 'WARNING'
        ? 'text-[#B45309]'
        : visual.urgencyTier === 'NORMAL'
          ? 'text-[#15803D]'
          : 'text-[#78716C]';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#57534E]">{label}</span>
        <span className={`font-mono-tabular font-semibold ${textColor}`}>
          {visual.urgencyTier === 'EXPIRED' ? 'Expired' : `${formattedClock} remaining`}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E4D9C9]">
        <div
          className={`h-full rounded-full transition-transform duration-300 origin-left ${barColor}`}
          style={{ transform: `scaleX(${visual.progressFraction})` }}
        />
      </div>
    </div>
  );
}
