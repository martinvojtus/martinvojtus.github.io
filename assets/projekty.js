import { startPrivateApp } from '/assets/auth.js';
import { PROJECT_COLUMNS, supabase } from '/assets/config.js';
import { humanError, setStatus } from '/assets/format.js';
import { applyChange, watchTables } from '/assets/live.js';
import { syncProjects } from '/assets/projects-ui.js';
import { bindTimeMachine, closeTimeMachine } from '/assets/time-machine.js';

const doneList = document.getElementById('done-list');
const doneEmpty = document.getElementById('done-empty');
const wipList = document.getElementById('wip-list');
const wipEmpty = document.getElementById('wip-empty');
const status = document.getElementById('app-status');
const dot = document.getElementById('live-dot');

let projects = [];
let stop = null;

function render() {
  syncProjects(doneList, doneEmpty, projects.filter((project) => project.status === 'live'), 'done');
  syncProjects(wipList, wipEmpty, projects.filter((project) => project.status !== 'live'), 'wip');
}

async function load() {
  setStatus(status, 'Načítavam…', 'info');
  const { data, error } = await supabase
    .from('projects')
    .select(PROJECT_COLUMNS)
    .order('updated_at', { ascending: false });
  if (error) {
    projects = [];
    render();
    setStatus(status, humanError(error), 'error');
    return;
  }
  projects = data || [];
  render();
  setStatus(status, '', '');
}

function onChange(_table, payload) {
  const next = applyChange(projects, payload);
  if (next == null) {
    load().catch((error) => setStatus(status, humanError(error), 'error'));
    return;
  }
  projects = next;
  render();
}

function boot() {
  load().catch((error) => setStatus(status, humanError(error), 'error'));
  stop?.();
  stop = watchTables(supabase, ['projects'], onChange, (state) => {
    if (dot) dot.hidden = state !== 'SUBSCRIBED';
  });
}

function reset() {
  stop?.();
  stop = null;
  projects = [];
  if (doneList) doneList.replaceChildren();
  if (wipList) wipList.replaceChildren();
  if (doneEmpty) doneEmpty.hidden = true;
  if (wipEmpty) wipEmpty.hidden = true;
  if (dot) dot.hidden = true;
  closeTimeMachine();
  setStatus(status, '', '');
}

bindTimeMachine();

startPrivateApp({
  title: 'Projekty',
  onSignedIn: boot,
  onSignedOut: reset,
});
