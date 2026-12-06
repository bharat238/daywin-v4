import { useEffect, useState } from 'react';
import { isNative } from '../lib/native/platform';
import { S } from '../lib/core';

const TEXT: Record<string, [string, string]> = {
  prompt: ['Reminders are off. Allow notifications so DayWin can alert you.', 'Allow'],
  channel: ['A DayWin notification channel is muted in Android. Tap to unmute it.', 'Open settings'],
  blocked: ['Android blocked DayWin notifications. Tap to turn them on, or tasks will not alert you.', 'Open settings'],
  exact: ['Turn on "Alarms & reminders" so reminders arrive on the exact minute.', 'Allow'],
  battery: ['Battery saver may delay reminders. Set DayWin to Unrestricted.', 'Fix'],
};

/** Shown on Today (Android app only) whenever something stops reminders from working. */
export default function HealthBanner() {
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!isNative || S.settings.notifOff) return;
    let alive = true;
    const run = async () => {
      try {
        const h = await import('../lib/native/health');
        const r = await h.checkHealth();
        if (alive) setProblem(r.problem);
      } catch { /* ignore */ }
    };
    void run();
    const onVis = () => { if (document.visibilityState === 'visible') void run(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { alive = false; document.removeEventListener('visibilitychange', onVis); };
  }, []);

  if (!problem || !TEXT[problem]) return null;
  const [msg, cta] = TEXT[problem];
  const fix = async () => {
    try {
      const h = await import('../lib/native/health');
      await h.fixProblem(problem as any);
      setTimeout(async () => { try { setProblem((await h.checkHealth()).problem); } catch { /* ignore */ } }, 1500);
    } catch { /* ignore */ }
  };
  return (
    <div className="alert" role="alert" style={{ marginTop: 12 }}>
      <span>{msg}</span>
      <button className="btn" onClick={fix}>{cta}</button>
    </div>
  );
}
