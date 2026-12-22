import { startPrivateApp } from '/assets/auth.js?v=24';
import { PROJECT_COLUMNS, RESEARCH_COLUMNS, supabase } from '/assets/config.js?v=24';
import {
  DECISION_LABEL,
  clamp,
  escapeHtml,
  formatDate,
  humanError,
  rejectedCountdown,
  rejectedExpiresAt,
  setStatus,
  slugify,
} from '/assets/format.js?v=24';
import { applyChange, watchTables } from '/assets/live.js?v=24';
import { pausePatch, resumePatch, syncProjects } from '/assets/projects-ui.js?v=24';

const appStatus = document.getElementById('app-status');
const researchList = document.getElementById('research-list');
const researchEmpty = document.getElementById('research-empty');
const projectList = document.getElementById('project-list');
const projectEmpty = document.getElementById('project-empty');
const pausedList = document.getElementById('paused-list');
const pausedEmpty = document.getElementById('paused-empty');
const pausedCount = document.getElementById('paused-count');
const dot = document.getElementById('live-dot');
const dialog = document.getElementById('add-dialog');

const EMPTY_COPY = {
  all: 'Zatiaľ tu nie sú žiadne nápady.',
  pending: 'Žiadny nápad nečaká na rozhodnutie.',
  approved: 'Zatiaľ nič nie je prijaté.',
  rejected: 'Zatiaľ nič nie je odmietnuté.',
};

let researchItems = [];
let projectItems = [];
let researchRequests = [];
let filter = 'all';
let stop = null;
let booted = false;
let invokeBusy = false;
let generationOpen = false;
let generationStarted = 0;
let ideasArrived = false;
let countdownTimer = null;
let requestWindowTimer = null;
const inflight = new Set();
const REQUEST_WINDOW_MS = 3 * 60 * 1000;

function panelFromHash() {
  const hash = location.hash.replace('#', '');
  if (hash === 'proces' || hash === 'stav') return 'proces';
  if (hash === 'pozastavene') return 'pozastavene';
  return 'vyskum';
}

function showPanel(name) {
  for (const id of ['vyskum', 'proces', 'pozastavene']) {
    const section = document.getElementById(`panel-${id}`);
    const tab = document.querySelector(`[data-panel="${id}"]`);
    const on = id === name;
    if (section) section.hidden = !on;
    if (tab) tab.setAttribute('aria-selected', String(on));
  }
  const next = name === 'vyskum' ? location.pathname : `${location.pathname}#${name}`;
  const current = `${location.pathname}${location.hash}`;
  if (current !== next) history.replaceState(null, '', next);
}

function visibleResearch() {
  const now = Date.now();
  return researchItems.filter((item) => item.decision !== 'rejected' || rejectedExpiresAt(item) > now);
}

function activeRequest() {
  const now = Date.now();
  return researchRequests.find((row) => {
    if (row.status !== 'pending' && row.status !== 'running') return false;
    const created = Date.parse(row.created_at);
    return Number.isFinite(created) && now - created < REQUEST_WINDOW_MS;
  });
}

function syncGenerateButton() {
  const button = document.getElementById('generate-ideas');
  if (!button) return;
  const busy = invokeBusy || (!ideasArrived && (generationOpen || Boolean(activeRequest())));
  button.disabled = busy;
  button.textContent = busy ? 'AI hľadá nápady…' : 'Generovať nápady';
}

function scheduleRequestWindow() {
  clearTimeout(requestWindowTimer);
  const active = activeRequest();
  if (!active) return;
  const wait = Date.parse(active.created_at) + REQUEST_WINDOW_MS - Date.now();
  requestWindowTimer = setTimeout(() => {
    generationOpen = false;
    syncGenerateButton();
  }, Math.max(0, wait) + 40);
}

function renderResearch() {
  const rows = visibleResearch()
    .filter((item) => filter === 'all' || item.decision === filter)
    .sort((a, b) => Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0));
  if (researchEmpty) {
    researchEmpty.hidden = rows.length !== 0;
    researchEmpty.textContent = EMPTY_COPY[filter] || EMPTY_COPY.all;
  }
  if (!rows.length) {
    researchList.replaceChildren();
    return;
  }
  researchList.innerHTML = rows.map((item) => researchCard(item)).join('');
  requestAnimationFrame(() => {
    researchList.querySelectorAll('.meter-fill').forEach((fill) => {
      fill.style.width = `${fill.dataset.value || 0}%`;
    });
  });
}

function researchCard(item) {
  const scoreValue = Number(item.potential_score);
  const hasScore = Number.isFinite(scoreValue);
  const score = hasScore ? clamp(Math.round(scoreValue), 1, 100) : 0;
  const busy = inflight.has(item.id);
  const decision = item.decision || 'pending';
  const when = decision === 'pending'
    ? 'Čaká na rozhodnutie'
    : `${DECISION_LABEL[decision] || decision}${item.decided_at ? ` · ${formatDate(item.decided_at)}` : ''}`;
  const notes = item.notes ? `<p class="note"><span>Poznámka</span> ${escapeHtml(item.notes)}</p>` : '';
  const slug = item.proposed_slug ? `<p class="note"><span>Adresa</span> <span class="mono">${escapeHtml(item.proposed_slug)}</span></p>` : '';
  return `
    <article class="card idea">
      <div class="card-top">
        <span class="badge">${escapeHtml(item.category || 'Všeobecné')}</span>
        <time datetime="${escapeHtml(item.created_at || '')}">${escapeHtml(formatDate(item.created_at) || '')}</time>
        ${decision === 'rejected' ? `<span class="badge">${escapeHtml(rejectedCountdown(item))}</span>` : ''}
      </div>
      <h3>${escapeHtml(item.title || 'Bez názvu')}</h3>
      <p class="desc">${escapeHtml(item.summary || '')}</p>
      <div class="gap">
        <span class="kicker">Trhová diera</span>
        <p>${escapeHtml(item.market_gap || 'Neuvedená')}</p>
      </div>
      <div class="score-line"><span>${hasScore ? `Potenciál ${score}/100` : 'Potenciál —'}</span></div>
      <div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${score}" aria-label="Potenciál">
        <div class="meter-fill" data-value="${score}"></div>
      </div>
      <p class="effort"><span>Odhad času</span> <b>${escapeHtml(item.estimated_effort || 'Neuvedený')}</b></p>
      ${notes}
      ${slug}
      <p class="decision-line mono">${escapeHtml(when)}</p>
      <div class="actions">
        <button type="button" class="btn btn-primary" data-decision="approved" data-id="${escapeHtml(item.id)}" ${busy || decision === 'approved' ? 'disabled' : ''}>Prijať</button>
        <button type="button" class="btn btn-line" data-decision="rejected" data-id="${escapeHtml(item.id)}" ${busy || decision === 'rejected' ? 'disabled' : ''}>Odmietnuť</button>
      </div>
    </article>`;
}

function renderProjects() {
  const active = projectItems.filter((project) => project.status === 'planning' || project.status === 'building' || project.status === 'testing');
  const paused = projectItems.filter((project) => project.status === 'paused');
  syncProjects(projectList, projectEmpty, active, 'process');
  syncProjects(pausedList, pausedEmpty, paused, 'paused');
  if (pausedCount) pausedCount.textContent = String(paused.length);
}

async function invokeBuild(body) {
  const { error } = await supabase.functions.invoke('trigger-build', { body });
  if (error) {
    setStatus(appStatus, 'Stavba sa nespustila. Skús to znova.', 'error');
    return false;
  }
  return true;
}

async function updateProject(id, patch) {
  const { data, error } = await supabase.from('projects').update(patch).eq('id', id).select(PROJECT_COLUMNS).single();
  if (error) {
    setStatus(appStatus, humanError(error), 'error');
    return false;
  }
  projectItems = projectItems.map((project) => (project.id === data.id ? data : project));
  renderProjects();
  return true;
}

async function reloadAll() {
  setStatus(appStatus, 'Načítavam…', 'info');
  const [researchRes, projectRes] = await Promise.all([
    supabase.from('research_items').select(RESEARCH_COLUMNS).order('created_at', { ascending: false }),
    supabase.from('projects').select(PROJECT_COLUMNS).order('updated_at', { ascending: false }),
  ]);
  const failure = researchRes.error || projectRes.error;
  researchItems = researchRes.data || [];
  projectItems = projectRes.data || [];
  renderResearch();
  renderProjects();
  setStatus(appStatus, failure ? humanError(failure) : '', failure ? 'error' : '');
}

async function refreshProjects() {
  const { data, error } = await supabase.from('projects').select(PROJECT_COLUMNS).order('updated_at', { ascending: false });
  if (error) {
    setStatus(appStatus, humanError(error), 'error');
    return;
  }
  projectItems = data || [];
  renderProjects();
}

async function decide(id, decision) {
  if (!id || inflight.has(id)) return;
  inflight.add(id);
  renderResearch();
  const { data, error } = await supabase
    .from('research_items')
    .update({ decision, decided_at: new Date().toISOString() })
    .eq('id', id)
    .select(RESEARCH_COLUMNS)
    .single();
  inflight.delete(id);
  if (error) {
    renderResearch();
    setStatus(appStatus, humanError(error), 'error');
    return;
  }
  researchItems = researchItems.map((item) => (item.id === data.id ? data : item));
  renderResearch();
  setStatus(appStatus, decision === 'approved' ? 'Nápad je prijatý. Stavba sa spúšťa.' : 'Nápad je odmietnutý.', 'ok');
  if (decision === 'approved') {
    const started = await invokeBuild({ research_item_id: id });
    if (started) setStatus(appStatus, 'Nápad je prijatý. Stavba beží.', 'ok');
    refreshProjects().catch((refreshError) => setStatus(appStatus, humanError(refreshError), 'error'));
  }
}

async function addIdea(form) {
  const title = document.getElementById('idea-title').value.trim();
  const summary = document.getElementById('idea-summary').value.trim();
  const statusNode = document.getElementById('add-status');
  if (!title || !summary) {
    setStatus(statusNode, 'Vyplň názov a zhrnutie.', 'error');
    return;
  }
  const category = document.getElementById('idea-category').value.trim();
  const gap = document.getElementById('idea-gap').value.trim();
  const effort = document.getElementById('idea-effort').value.trim();
  const notes = document.getElementById('idea-notes').value.trim();
  const slug = slugify(document.getElementById('idea-slug').value);
  const payload = {
    title,
    summary,
    potential_score: clamp(Math.round(Number(document.getElementById('idea-potential').value) || 1), 1, 100),
  };
  if (category) payload.category = category;
  if (gap) payload.market_gap = gap;
  if (effort) payload.estimated_effort = effort;
  if (notes) payload.notes = notes;
  if (slug) payload.proposed_slug = slug;

  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  const { data, error } = await supabase.from('research_items').insert(payload).select(RESEARCH_COLUMNS).single();
  submit.disabled = false;
  if (error) {
    setStatus(statusNode, humanError(error), 'error');
    return;
  }
  if (!researchItems.some((item) => item.id === data.id)) researchItems.unshift(data);
  else researchItems = researchItems.map((item) => (item.id === data.id ? data : item));
  filter = 'pending';
  document.querySelectorAll('[data-filter]').forEach((button) => {
    const on = button.dataset.filter === 'pending';
    button.classList.toggle('is-active', on);
    button.setAttribute('aria-pressed', String(on));
  });
  renderResearch();
  form.reset();
  document.getElementById('idea-potential-out').textContent = '60/100';
  dialog.close();
  setStatus(appStatus, 'Nápad je v zozname.', 'ok');
}

async function loadRequests() {
  const since = new Date(Date.now() - REQUEST_WINDOW_MS).toISOString();
  const { data, error } = await supabase
    .from('research_requests')
    .select('id,created_at,status,focus,items_added,finished_at')
    .gte('created_at', since)
    .order('created_at', { ascending: false });
  if (error) return;
  researchRequests = data || [];
  const latest = researchRequests[0];
  if (latest && (latest.status === 'pending' || latest.status === 'running')) {
    generationOpen = true;
    generationStarted = Date.parse(latest.created_at) || Date.now();
    ideasArrived = false;
  }
  syncGenerateButton();
  scheduleRequestWindow();
}

function finishGeneration(ok) {
  generationOpen = false;
  invokeBusy = false;
  ideasArrived = ok;
  syncGenerateButton();
  scheduleRequestWindow();
  if (ok) setStatus(appStatus, 'Pridané nové nápady', 'ok');
  else setStatus(appStatus, 'Generovanie nápadov zlyhalo.', 'error');
}

async function generateIdeas() {
  const button = document.getElementById('generate-ideas');
  if (!button || button.disabled) return;
  generationOpen = true;
  generationStarted = Date.now();
  ideasArrived = false;
  invokeBusy = true;
  syncGenerateButton();
  const { error } = await supabase.functions.invoke('trigger-research', { body: {} });
  invokeBusy = false;
  if (error) {
    generationOpen = false;
    syncGenerateButton();
    setStatus(appStatus, 'Generovanie nápadov zlyhalo.', 'error');
    return;
  }
  await loadRequests();
  syncGenerateButton();
}

function onRemote(table, payload) {
  if (table === 'research_requests') {
    const next = applyChange(researchRequests, payload);
    if (next == null) {
      loadRequests().catch(() => {});
      return;
    }
    researchRequests = next;
    const row = payload.new;
    if (row?.status === 'done') finishGeneration(true);
    else if (row?.status === 'error') finishGeneration(false);
    else {
      syncGenerateButton();
      scheduleRequestWindow();
    }
    return;
  }
  if (table === 'research_items') {
    const next = applyChange(researchItems, payload);
    if (next == null) {
      reloadAll().catch((error) => setStatus(appStatus, humanError(error), 'error'));
      return;
    }
    const type = payload.eventType || payload.event;
    researchItems = next;
    renderResearch();
    if (generationOpen && type === 'INSERT') finishGeneration(true);
    return;
  }
  if (table === 'projects') {
    const next = applyChange(projectItems, payload);
    if (next == null) {
      refreshProjects().catch((error) => setStatus(appStatus, humanError(error), 'error'));
      return;
    }
    projectItems = next;
    renderProjects();
  }
}

async function boot() {
  if (booted) return;
  booted = true;
  try {
    await reloadAll();
    await loadRequests();
    clearInterval(countdownTimer);
    countdownTimer = setInterval(() => renderResearch(), 60000);
    stop?.();
    stop = watchTables(supabase, ['projects', 'research_items', 'research_requests'], onRemote, (state) => {
      if (dot) dot.hidden = state !== 'SUBSCRIBED';
    });
  } catch (error) {
    booted = false;
    setStatus(appStatus, humanError(error), 'error');
  }
}

function reset() {
  stop?.();
  stop = null;
  booted = false;
  researchItems = [];
  projectItems = [];
  researchRequests = [];
  invokeBusy = false;
  generationOpen = false;
  ideasArrived = false;
  clearInterval(countdownTimer);
  clearTimeout(requestWindowTimer);
  countdownTimer = null;
  requestWindowTimer = null;
  syncGenerateButton();
  inflight.clear();
  if (researchList) researchList.replaceChildren();
  if (projectList) projectList.replaceChildren();
  if (pausedList) pausedList.replaceChildren();
  if (researchEmpty) researchEmpty.hidden = true;
  if (projectEmpty) projectEmpty.hidden = true;
  if (pausedEmpty) pausedEmpty.hidden = true;
  if (pausedCount) pausedCount.textContent = '0';
  if (dot) dot.hidden = true;
  setStatus(appStatus, '', '');
}

document.getElementById('section-tabs')?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-panel]');
  if (!button) return;
  showPanel(button.dataset.panel);
});

window.addEventListener('hashchange', () => showPanel(panelFromHash()));
showPanel(panelFromHash());

document.getElementById('filters')?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  filter = button.dataset.filter;
  document.querySelectorAll('[data-filter]').forEach((item) => {
    const on = item.dataset.filter === filter;
    item.classList.toggle('is-active', on);
    item.setAttribute('aria-pressed', String(on));
  });
  renderResearch();
});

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
      if (ok && resuming) await invokeBuild({ project_id: card.dataset.projectId });
    })
    .catch((error) => setStatus(appStatus, humanError(error), 'error'))
    .finally(() => { button.disabled = false; });
}

projectList?.addEventListener('click', onProjectAction);
pausedList?.addEventListener('click', onProjectAction);

researchList?.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-decision]');
  if (!button || button.disabled) return;
  decide(button.dataset.id, button.dataset.decision).catch((error) => setStatus(appStatus, humanError(error), 'error'));
});

document.getElementById('generate-ideas')?.addEventListener('click', () => {
  generateIdeas().catch(() => {
    generationOpen = false;
    invokeBusy = false;
    syncGenerateButton();
    setStatus(appStatus, 'Generovanie nápadov zlyhalo.', 'error');
  });
});

document.getElementById('add-open')?.addEventListener('click', () => {
  setStatus(document.getElementById('add-status'), '', '');
  if (typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();
  document.getElementById('idea-title')?.focus();
});

document.getElementById('add-cancel')?.addEventListener('click', () => dialog.close());
dialog?.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});

document.getElementById('add-form')?.addEventListener('submit', (event) => {
  event.preventDefault();
  addIdea(event.currentTarget).catch((error) => setStatus(document.getElementById('add-status'), humanError(error), 'error'));
});

document.getElementById('idea-potential')?.addEventListener('input', (event) => {
  document.getElementById('idea-potential-out').textContent = `${event.currentTarget.value}/100`;
});

startPrivateApp({
  title: 'Výskum',
  onSignedIn: () => {
    boot().catch((error) => setStatus(appStatus, humanError(error), 'error'));
  },
  onSignedOut: reset,
});
