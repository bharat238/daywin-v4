import { S, DATA, inr, isCustom } from '../lib/core';
import { A } from '../lib/actions';
import { Ic } from '../components/ui';

export default function More() {
  const T: [string, string, string, string, string][] = [
    ['notes', 'note', 'Notes', S.notes.length + ' notes', 'var(--sun)'],
    ['timer', 'timer', 'Focus Timer', 'Task countdowns', 'var(--orange)'],
    ['goals', 'target', 'Goals & Dreams', S.goals.length + ' active', 'var(--lilac)'],
    ['schedule', 'clipboard-list', 'My Schedule', isCustom() ? 'Custom' : 'Power schedule', 'var(--sky)'],
    ['jobs', 'briefcase', 'Job Links', DATA.jobs.length + ' roles', 'var(--lime)'],
    ['roadmap', 'map', 'Roadmap', 'Your path to ' + inr(S.goal.amount), 'var(--pink)'],
    ['profile', 'user', 'Profile', S.profile.name || 'Set up', 'var(--sun)'],
    ['settings', 'cog', 'Settings', 'Theme and reminders', '#DCDCE6'],
  ];
  return (
    <>
      <div className="top" style={{ marginBottom: 12 }}><h1 className="h-title" style={{ flex: 1, margin: 0 }}>More</h1></div>
      <p className="sub" style={{ marginBottom: 14 }}>Everything else in your workspace.</p>
      <div className="moretiles">
        {T.map((t) => (
          <button key={t[0]} className="mtile" onClick={() => A.page({ v: t[0] })} style={{ ['--c' as any]: t[4] }}>
            <span className="badge"><Ic n={t[1]} s={20} /></span>
            <span><b>{t[2]}</b><small>{t[3]}</small></span>
          </button>
        ))}
      </div>
    </>
  );
}
