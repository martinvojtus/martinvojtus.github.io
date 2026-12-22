import { startPrivateApp } from '/assets/auth.js';
import { supabase } from '/assets/config.js';
import { humanError, setStatus, skCount } from '/assets/format.js';
import { watchTables } from '/assets/live.js';

const liveValue = document.getElementById('stat-live');
const wipValue = document.getElementById('stat-wip');
const liveLabel = document.getElementById('stat-live-label');
const wipLabel = document.getElementById('stat-wip-label');
const note = document.getElementById('stat-note');
const dot = document.getElementById('live-dot');

let stop = null;
let loaded = false;

function resetStats() {
  loaded = false;
  if (liveValue) liveValue.textContent = '–';
  if (wipValue) wipValue.textContent = '–';
  if (liveLabel) liveLabel.textContent = 'Online projekty';
  if (wipLabel) wipLabel.textContent = 'Rozpracované';
  setStatus(note, '', '');
  if (dot) dot.hidden = true;
  stop?.();
  stop = null;
}

async function refresh() {
  const { data, error } = await supabase.from('projects').select('status');
  if (error) {
    if (!loaded) {
      liveValue.textContent = '–';
      wipValue.textContent = '–';
    }
    setStatus(note, humanError(error), 'error');
    return;
  }
  loaded = true;
  const rows = data || [];
  const live = rows.filter((row) => row.status === 'live').length;
  const wip = rows.filter((row) => row.status === 'planning' || row.status === 'building' || row.status === 'testing').length;
  liveValue.textContent = String(live);
  wipValue.textContent = String(wip);
  liveLabel.textContent = skCount(live, ['online projekt', 'online projekty', 'online projektov']);
  wipLabel.textContent = skCount(wip, ['rozpracovaný', 'rozpracované', 'rozpracovaných']);
  setStatus(note, '', '');
}

function boot() {
  refresh().catch((error) => setStatus(note, humanError(error), 'error'));
  stop?.();
  stop = watchTables(supabase, ['projects'], () => {
    refresh().catch((error) => setStatus(note, humanError(error), 'error'));
  }, (status) => {
    if (dot) dot.hidden = status !== 'SUBSCRIBED';
  });
}

startPrivateApp({
  title: 'Prehľad',
  onSignedIn: boot,
  onSignedOut: resetStats,
});
