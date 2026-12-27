'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';

export interface DisconnectCountdownProps {
  deadlineMs: number;
}

/**
 * Ізольований лічильник зворотного відліку до автопоразки через дисконект,
 * щоб секундний тік не перемальовував усю турнірну сітку.
 */
export function DisconnectCountdown({ deadlineMs }: DisconnectCountdownProps): React.JSX.Element {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1_000);
    return () => window.clearInterval(id);
  }, [deadlineMs]);

  const leftSec = Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));

  return (
    <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-terracotta/10 px-2 py-1 text-[11px] font-medium text-terracotta">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
      <span>Офлайн: автопоразка через {leftSec} с</span>
    </div>
  );
}
