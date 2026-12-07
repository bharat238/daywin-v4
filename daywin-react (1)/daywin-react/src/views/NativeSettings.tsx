import { useEffect, useRef, useState } from 'react';
import { LinkRow, Ic } from '../components/ui';
import { toast } from '../lib/toast';
import { S } from '../lib/core';
import { commit } from '../lib/store';
import { isNative } from '../lib/native/platform';
import { exportBackup, parseBackup, applyBackup, hasUndo, undoRestore, type BackupSummary } from '../lib/backup';

/* ---------- Notification health for the Android app ---------- */
export function NativeHealth() {
  const [perm, setPerm] = useState<{ notifications: string; exact: string } | null>(null);
  const [pending, setPending] = useState<{ id: number; title: string; at: string; kind: string }[]>([]);
  const [busy, setBusy] = useState('');
  const [battery, setBattery] = useState<boolean | null>(null);

  const refresh = async () => {
    try {
      const m = await import('../lib/native/scheduler');
      setPerm(await m.permissionState());
      setPending(await m.pendingList());
      setBattery(await (await import('../lib/native/health')).batteryUnrestricted());
    } catch { /* ignore */ }
  };
  useEffect(() => { void refresh(); }, []);

  const flip = async (key: 'checkins' | 'moneyRem') => {
    S.settings[key] = S.settings[key] === false;   // undefined and true both mean ON
    commit();
    try { const m = await import('../lib/native/scheduler'); await m.syncNative(true); await refresh(); } catch { /* ignore */ }
  };

  const resync = async () => {
    setBusy('sync');
    try { const m = await import('../lib/native/scheduler'); await m.syncNative(true); await refresh(); toast('Reminders re-scheduled'); }
    catch { toast('Could not re-schedule'); }
    finally { setBusy(''); }
  };
  const test = async () => {
    setBusy('test');
    try {
      const m = await import('../lib/native/scheduler');
      const ok = await m.fireTest(10);
      toast(ok ? 'Test notification in 10 seconds. Lock your phone to try it.' : 'Allow notifications first');
      void refresh();
    } catch { toast('Test failed'); }
    finally { setBusy(''); }
  };
  const fixBattery = async () => { const h = await import('../lib/native/health'); await h.fixProblem('battery'); setTimeout(() => { void refresh(); }, 1500); };
  const openExact = async () => { const m = await import('../lib/native/scheduler'); await m.openExactAlarmSettings(); };

  const fmt = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  };
  const notifOk = perm?.notifications === 'granted';
  const exactOk = perm?.exact === 'granted' || perm?.exact === 'unknown';
  const status = !perm ? 'Checking...' : !notifOk ? 'Needs permission' : !exactOk ? 'Exact alarms off' : 'On';
  const color = status === 'On' ? '#0F9D58' : status === 'Checking...' ? 'var(--muted)' : '#EA4335';

  return (
    <div style={{ marginTop: 16, padding: 12, background: 'var(--card)', borderRadius: 16, fontSize: 13, border: '1px solid var(--line)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <Ic n="bell" s={16} /><strong>Notification health</strong>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 12px', marginBottom: 10 }}>
        <span style={{ color: 'var(--muted)' }}>Status</span><span style={{ color, fontWeight: 700 }}>{status}</span>
        <span style={{ color: 'var(--muted)' }}>Scheduled</span><span>{pending.length} reminders</span>
        <span style={{ color: 'var(--muted)' }}>Next</span>
        <span>{pending[0] ? fmt(pending[0].at) + ' · ' + pending[0].title : 'Nothing scheduled'}</span>
      </div>
      {!exactOk && (
        <div className="alert" style={{ marginBottom: 10 }}>
          <span>Allow "Alarms &amp; reminders" so reminders arrive on the exact minute.</span>
          <button className="btn" onClick={openExact}>Allow</button>
        </div>
      )}
      {battery === false && (
        <div className="alert" style={{ marginBottom: 10 }}>
          <span>Battery is restricted. Android may delay reminders when the phone sleeps.</span>
          <button className="btn" onClick={fixBattery}>Fix</button>
        </div>
      )}
      <div className="alert" style={{ marginBottom: 10 }}>
        <span>Reminders stopping when you close DayWin? Allow <b>Autostart</b> / "No restrictions" for DayWin.</span>
        <button className="btn" onClick={async () => { await (await import('../lib/native/health')).openAutostart(); }}>Open</button>
      </div>
      {(['checkins', 'moneyRem'] as const).map((key) => {
        const on = S.settings[key] !== false;
        return (
          <div key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '6px 0' }}>
            <span>
              <b style={{ color: 'var(--ink)' }}>{key === 'checkins' ? 'Finish check-ins' : 'Money reminders'}</b>
              <small style={{ display: 'block', color: 'var(--muted)' }}>{key === 'checkins' ? 'Asks "Did you finish?" when a task ends' : 'Morning, afternoon and night: add your balance'}</small>
            </span>
            <button className={'btn sm' + (on ? '' : ' ghost')} onClick={() => flip(key)} aria-pressed={on}>{on ? 'On' : 'Off'}</button>
          </div>
        );
      })}
      <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <button className="btn sm" onClick={resync} disabled={busy !== ''}>{busy === 'sync' ? 'Working...' : 'Re-sync now'}</button>
        <button className="btn ghost sm" onClick={test} disabled={busy !== ''}>{busy === 'test' ? 'Working...' : 'Fire test in 10 s'}</button>
      </div>
      {pending.slice(0, 5).length > 0 && (
        <div style={{ marginBottom: 8 }}>
          {pending.slice(0, 5).map((p) => (
            <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '3px 0', color: 'var(--muted)' }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</span>
              <span style={{ flex: 'none' }}>{fmt(p.at)}</span>
            </div>
          ))}
        </div>
      )}
      <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--muted)' }}>
        Tip: set battery to Unrestricted for DayWin and turn off "Pause app activity if unused". On Xiaomi, Oppo, Vivo or Samsung also allow Autostart.
        Reminders are scheduled 7 days ahead and refreshed every time you open DayWin.
      </p>
    </div>
  );
}

/* ---------- Backup and restore (web + Android) ---------- */
export function BackupSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ data: any; summary: BackupSummary } | null>(null);
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');

  const doExport = async () => {
    try { await exportBackup(); if (!isNative) toast('Backup downloaded'); }
    catch (e) { console.warn(e); toast('Could not create the backup'); }
  };
  const stage = (raw: string) => {
    try { setErr(''); setPending(parseBackup(raw)); setPaste(false); setText(''); }
    catch (e: any) { setErr(e?.message || 'Could not read that backup.'); }
  };
  const onFile = async (f?: File | null) => {
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { setErr('That file is too large to be a DayWin backup.'); return; }
    try { stage(await f.text()); } catch { setErr('Could not read that file.'); }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <>
      <div className="lab">Backup &amp; restore</div>
      <LinkRow icon="download" color="#0F9D58" title="Back up my data" sub={isNative ? 'Save a copy to Files, Drive or share it' : 'Download a copy of everything on this device'} onClick={doExport} />
      <LinkRow icon="shield" color="#1A73E8" title="Restore from backup" sub="Pick a DayWin backup file" onClick={() => fileRef.current?.click()} />
      <input ref={fileRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={(e) => void onFile(e.target.files?.[0])} />
      <button className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => { setPaste(!paste); setErr(''); }}>{paste ? 'Hide paste box' : 'Paste backup text instead'}</button>
      {paste && (
        <div style={{ marginTop: 8 }}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the backup JSON here" rows={4} style={{ width: '100%' }} aria-label="Backup JSON" />
          <button className="btn sm" style={{ marginTop: 6 }} onClick={() => stage(text)}>Check backup</button>
        </div>
      )}
      {err && <div className="err" role="alert" style={{ marginTop: 8 }}>{err}</div>}
      {pending && (
        <div className="alert" style={{ marginTop: 10, display: 'block' }}>
          <b>Replace the data on this device?</b>
          <div style={{ margin: '6px 0 10px' }}>
            {pending.summary.name ? pending.summary.name + ' · ' : ''}{pending.summary.tasks} custom tasks, {pending.summary.notes} notes, {pending.summary.goals} goals, {pending.summary.money} money entries.
            {pending.summary.demo ? ' This backup contains demo data.' : ''} Your current data is kept as a safety copy so you can undo.
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={() => applyBackup(pending.data)}>Replace and restart</button>
            <button className="btn ghost" onClick={() => setPending(null)}>Cancel</button>
          </div>
        </div>
      )}
      {hasUndo() && !pending && (
        <button className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => undoRestore()}>Undo last restore</button>
      )}
    </>
  );
}
