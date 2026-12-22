import { startPrivateApp } from '/assets/auth.js?v=24';
import { PROJECT_COLUMNS, supabase } from '/assets/config.js?v=24';
import { humanError, setStatus } from '/assets/format.js?v=24';
import { applyChange, watchTables } from '/assets/live.js?v=24';
import { pausePatch, resumePatch, syncProjects } from '/assets/projects-ui.js?v=24';

const doneList = document.getElementById('done-list');
const doneEmpty = document.getElementById('done-empty');
const wipList = document.getElementById('wip-list');
const wipEmpty = document.getElementById('wip-empty');
const pausedList = document.getElementById('paused-list');
const pausedEmpty = document.getElementById('paused-empty');
const pausedCount = document.getElementById('paused-count');
const status = document.getElementById('app-status');
const dot = document.getElementById('live-dot');

let projects = [];
let stop = null;

function panelFromHash() {
  const hash = location.hash.replace('#', '');
  if (hash === 'rozpracovane') return 'rozpracovane';
  if (hash === 'pozastavene') return 'pozastavene';
  return 'hotove';
}

function showPanel(name) {
  for (const id of ['hotove', 'rozpracovane', 'pozastavene']) {
    const section = document.getElementById(`panel-${id}`);
    const tab = document.querySelector(`[data-panel="${id}"]`);
    const on = id === name;
    if (section) section.hidden = !on;
    if (tab) tab.setAttribute('aria-selected', String(on));
  }
  const next = name === 'hotove' ? location.pathname : `${location.pathname}#${name}`;
  const current = `${location.pathname}${location.hash}`;
  if (current !== next) history.replaceState(null, '', next);
}

function render() {
  const done = projects.filter((project) => project.status === 'live');
  const active = projects.filter((project) => project.status === 'planning' || project.status === 'building' || project.status === 'testing');
  const paused = projects.filter((project) => project.status === 'paused');
  syncProjects(doneList, doneEmpty, done, 'done');
  syncProjects(wipList, wipEmpty, active, 'wip');
  syncProjects(pausedList, pausedEmpty, paused, 'paused');
  if (pausedCount) pausedCount.textContent = String(paused.length);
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

async function invokeBuild(projectId) {
  const { error } = await supabase.functions.invoke('trigger-build', { body: { project_id: projectId } });
  if (error) {
    setStatus(status, 'Stavba sa nespustila. Skús to znova.', 'error');
    return;
  }
  setStatus(status, 'Projekt je znova spustený. Stavba beží.', 'ok');
}

async function updateProject(id, patch) {
  const { data, error } = await supabase.from('projects').update(patch).eq('id', id).select(PROJECT_COLUMNS).single();
  if (error) {
    setStatus(status, humanError(error), 'error');
    return false;
  }
  projects = projects.map((project) => (project.id === data.id ? data : project));
  render();
  return true;
}

function onProjectAction(event) {
  const button = event.target.closest('[data-project-action]');
  if (!button || button.disabled) return;
  const card = button.closest('[data-project-id]');
  if (!card) return;
  button.disabled = true;
  const resuming = button.dataset.projectAction !== 'pause';
  const patch = resuming ? resumePatch(card.dataset.progress) : pausePatch();
  updateProject(card.dataset.projectId, patch)
    .then(async (ok) => {
      if (ok && resuming) await invokeBuild(card.dataset.projectId);
    })
    .catch((error) => setStatus(status, humanError(error), 'error'))
    .finally(() => { button.disabled = false; });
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
  if (pausedList) pausedList.replaceChildren();
  if (doneEmpty) doneEmpty.hidden = true;
  if (wipEmpty) wipEmpty.hidden = true;
  if (pausedEmpty) pausedEmpty.hidden = true;
  if (pausedCount) pausedCount.textContent = '0';
  if (dot) dot.hidden = true;
  setStatus(status, '', '');
}

document.getElementById('section-tabs')?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-panel]');
  if (!button) return;
  showPanel(button.dataset.panel);
});

window.addEventListener('hashchange', () => showPanel(panelFromHash()));
showPanel(panelFromHash());

wipList?.addEventListener('click', onProjectAction);
pausedList?.addEventListener('click', onProjectAction);

startPrivateApp({
  title: 'Projekty',
  onSignedIn: boot,
  onSignedOut: reset,
});
