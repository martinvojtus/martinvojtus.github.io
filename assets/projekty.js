import { startPrivateApp } from '/assets/auth.js';
import { PROJECT_COLUMNS, supabase } from '/assets/config.js';
import { humanError, setStatus } from '/assets/format.js';
import { applyChange, watchTables } from '/assets/live.js';
import { syncProjects } from '/assets/projects-ui.js';

const list = document.getElementById('project-list');
const empty = document.getElementById('project-empty');
const status = document.getElementById('app-status');
const dot = document.getElementById('live-dot');

let projects = [];
let stop = null;

function render() {
  syncProjects(list, empty, projects.filter((project) => project.is_public === true));
}

async function load() {
  setStatus(status, 'Načítavam…', 'info');
  const { data, error } = await supabase
    .from('projects')
    .select(PROJECT_COLUMNS)
    .eq('is_public', true)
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
  if (list) list.replaceChildren();
  if (empty) empty.hidden = true;
  if (dot) dot.hidden = true;
  setStatus(status, '', '');
}

startPrivateApp({
  title: 'Projekty',
  onSignedIn: boot,
  onSignedOut: reset,
});
