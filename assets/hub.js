import { startPrivateApp } from '/assets/auth.js';
import { PROJECT_COLUMNS, supabase } from '/assets/config.js';
import { humanError, setStatus, skCount } from '/assets/format.js';
import { watchTables } from '/assets/live.js';
import { syncProjects } from '/assets/projects-ui.js';
import { bindTimeMachine, closeTimeMachine } from '/assets/time-machine.js';

const liveValue = document.getElementById('stat-live');
const wipValue = document.getElementById('stat-wip');
const liveLabel = document.getElementById('stat-live-label');
const wipLabel = document.getElementById('stat-wip-label');
const note = document.getElementById('stat-note');
const dot = document.getElementById('live-dot');
const doneList = document.getElementById('done-list');
const doneEmpty = document.getElementById('done-empty');

let stop = null;
let loaded = false;

function resetHome() {
  loaded = false;
  if (liveValue) liveValue.textContent = '–';
  if (wipValue) wipValue.textContent = '–';
  if (liveLabel) liveLabel.textContent = 'Hotové';
  if (wipLabel) wipLabel.textContent = 'Rozpracované';
  setStatus(note, '', '');
  if (dot) dot.hidden = true;
  if (doneList) doneList.replaceChildren();
  if (doneEmpty) doneEmpty.hidden = true;
  closeTimeMachine();
  stop?.();
  stop = null;
}

async function refresh() {
  const { data, error } = await supabase.from('projects').select(PROJECT_COLUMNS).order('updated_at', { ascending: false });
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
  const done = rows.filter((row) => row.status === 'live');
  const wip = rows.filter((row) => row.status === 'planning' || row.status === 'building' || row.status === 'testing');
  liveValue.textContent = String(done.length);
  wipValue.textContent = String(wip.length);
  liveLabel.textContent = skCount(done.length, ['hotový', 'hotové', 'hotových']);
  wipLabel.textContent = skCount(wip.length, ['rozpracovaný', 'rozpracované', 'rozpracovaných']);
  syncProjects(doneList, doneEmpty, done, 'done');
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

bindTimeMachine();

startPrivateApp({
  title: 'Domov',
  onSignedIn: boot,
  onSignedOut: resetHome,
});
