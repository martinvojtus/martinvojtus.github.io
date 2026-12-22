import { startPrivateApp } from '/assets/auth.js';
import { PROJECT_COLUMNS, RESEARCH_COLUMNS, SCENARIO_COLUMNS, supabase } from '/assets/config.js';
import {
  DECISION_LABEL,
  clamp,
  escapeHtml,
  formatDate,
  formatEur,
  humanError,
  monthsLabel,
  setStatus,
  slugify,
} from '/assets/format.js';
import { applyChange, watchTables } from '/assets/live.js';
import { syncProjects } from '/assets/projects-ui.js';

const appStatus = document.getElementById('app-status');
const researchList = document.getElementById('research-list');
const researchEmpty = document.getElementById('research-empty');
const projectList = document.getElementById('project-list');
const projectEmpty = document.getElementById('project-empty');
const scenarioList = document.getElementById('scenario-list');
const scenarioEmpty = document.getElementById('scenario-empty');
const scenarioStatus = document.getElementById('scenario-status');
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
let scenarios = [];
let filter = 'all';
let stop = null;
let booted = false;
const inflight = new Set();
const deleteTimers = new Map();

function panelFromHash() {
  const hash = location.hash.replace('#', '');
  if (hash === 'proces' || hash === 'stav') return 'proces';
  if (hash === 'simulator') return 'simulator';
  return 'vyskum';
}

function showPanel(name) {
  for (const id of ['vyskum', 'proces', 'simulator']) {
    const section = document.getElementById(`panel-${id}`);
    const tab = document.querySelector(`[data-panel="${id}"]`);
    const on = id === name;
    if (section) section.hidden = !on;
    if (tab) tab.setAttribute('aria-selected', String(on));
  }
  const next = name === 'vyskum' ? location.pathname : `${location.pathname}#${name}`;
  const current = `${location.pathname}${location.hash}`;
  if (current !== next) history.replaceState(null, '', next);
  if (name === 'simulator' && booted) {
    refreshScenarios().catch((error) => setStatus(scenarioStatus, humanError(error), 'error'));
  }
}

function textOf(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'object') return value.label || value.title || value.name || '';
  return '';
}

function outcomePending(row) {
  const outcome = row?.projected_outcome;
  if (!outcome || typeof outcome !== 'object' || Array.isArray(outcome)) return true;
  const status = String(outcome.status || '').toLowerCase();
  return !status || status === 'pending';
}

function aiBlock(row) {
  if (outcomePending(row)) {
    return '<div class="ai"><span class="badge">Čaká na AI vyhodnotenie</span></div>';
  }
  const outcome = row.projected_outcome || {};
  const milestones = Array.isArray(outcome.milestones) ? outcome.milestones.map(textOf).filter(Boolean) : [];
  const verdict = textOf(outcome.verdict);
  const summary = textOf(outcome.summary);
  return `
    <div class="ai">
      <p class="kicker">AI vyhodnotenie</p>
      ${verdict ? `<p class="verdict">${escapeHtml(verdict)}</p>` : ''}
      ${summary ? `<p class="muted">${escapeHtml(summary)}</p>` : ''}
      <dl class="meta">
        <div><dt>Miera rizika</dt><dd class="mono">${escapeHtml(row.risk_level ?? 0)} %</dd></div>
        <div><dt>Vonkajšie faktory</dt><dd class="mono">${escapeHtml(row.external_factor ?? 0)} %</dd></div>
      </dl>
      ${milestones.length ? `<ul>${milestones.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
    </div>`;
}

function renderResearch() {
  const rows = researchItems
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
  syncProjects(projectList, projectEmpty, projectItems, 'process');
}

function renderScenarios() {
  if (scenarioEmpty) scenarioEmpty.hidden = scenarios.length !== 0;
  if (!scenarios.length) {
    scenarioList.replaceChildren();
    return;
  }
  const rows = [...scenarios].sort((a, b) => Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0));
  scenarioList.innerHTML = rows.map((row) => `
      <article class="card scenario">
        <div class="card-top">
          <h3>${escapeHtml(row.name || 'Scenár')}</h3>
          <time datetime="${escapeHtml(row.created_at || '')}">${escapeHtml(formatDate(row.created_at) || '')}</time>
        </div>
        <p class="muted mono">${escapeHtml(formatEur(row.budget_eur || 0))} · ${escapeHtml(monthsLabel(row.horizon_months || 0))}</p>
        ${row.notes ? `<p class="note">${escapeHtml(row.notes)}</p>` : ''}
        ${aiBlock(row)}
        <div class="card-actions">
          <button type="button" class="btn btn-line" data-scenario="delete" data-id="${escapeHtml(row.id)}">Zmazať</button>
        </div>
      </article>`).join('');
}

async function reloadAll() {
  setStatus(appStatus, 'Načítavam…', 'info');
  const [researchRes, projectRes, scenarioRes] = await Promise.all([
    supabase.from('research_items').select(RESEARCH_COLUMNS).order('created_at', { ascending: false }),
    supabase.from('projects').select(PROJECT_COLUMNS).order('updated_at', { ascending: false }),
    supabase.from('simulator_scenarios').select(SCENARIO_COLUMNS).order('created_at', { ascending: false }),
  ]);
  const failure = researchRes.error || projectRes.error || scenarioRes.error;
  researchItems = researchRes.data || [];
  projectItems = projectRes.data || [];
  scenarios = scenarioRes.data || [];
  renderResearch();
  renderProjects();
  renderScenarios();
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

async function refreshScenarios() {
  const { data, error } = await supabase.from('simulator_scenarios').select(SCENARIO_COLUMNS).order('created_at', { ascending: false });
  if (error) {
    setStatus(scenarioStatus, humanError(error), 'error');
    return;
  }
  scenarios = data || [];
  renderScenarios();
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
  setStatus(appStatus, decision === 'approved' ? 'Nápad je prijatý. Projekt sa založí sám.' : 'Nápad je odmietnutý.', 'ok');
  if (decision === 'approved') refreshProjects().catch((refreshError) => setStatus(appStatus, humanError(refreshError), 'error'));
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

async function removeScenario(id, button) {
  if (button.dataset.armed !== '1') {
    button.dataset.armed = '1';
    button.textContent = 'Zmazať?';
    clearTimeout(deleteTimers.get(id));
    deleteTimers.set(id, setTimeout(() => {
      button.dataset.armed = '';
      button.textContent = 'Zmazať';
    }, 3000));
    return;
  }
  button.disabled = true;
  const { error } = await supabase.from('simulator_scenarios').delete().eq('id', id);
  if (error) {
    button.disabled = false;
    setStatus(scenarioStatus, humanError(error), 'error');
    return;
  }
  scenarios = scenarios.filter((item) => item.id !== id);
  renderScenarios();
  setStatus(scenarioStatus, 'Scenár je zmazaný.', 'ok');
}

async function saveScenario(event) {
  event.preventDefault();
  const name = document.getElementById('scenario-name').value.trim();
  const budgetRaw = document.getElementById('scenario-budget').value.trim();
  const horizonRaw = document.getElementById('scenario-horizon').value.trim();
  const notes = document.getElementById('scenario-notes').value.trim();
  const budget = Math.round(Number(budgetRaw));
  const horizon = Math.round(Number(horizonRaw));
  if (!name) {
    setStatus(scenarioStatus, 'Zadaj scenár alebo cieľ.', 'error');
    return;
  }
  if (budgetRaw === '' || horizonRaw === '') {
    setStatus(scenarioStatus, 'Vyplň rozpočet a horizont.', 'error');
    return;
  }
  if (!Number.isFinite(budget) || budget < 0 || budget > 50000) {
    setStatus(scenarioStatus, 'Rozpočet je od 0 do 50 000 €.', 'error');
    return;
  }
  if (!Number.isFinite(horizon) || horizon < 1 || horizon > 60) {
    setStatus(scenarioStatus, 'Horizont je od 1 do 60 mesiacov.', 'error');
    return;
  }
  const submit = event.currentTarget.querySelector('[type="submit"]');
  submit.disabled = true;
  const { data, error } = await supabase.from('simulator_scenarios').insert({
    name: name.slice(0, 80),
    budget_eur: budget,
    horizon_months: horizon,
    risk_level: 0,
    external_factor: 0,
    notes: notes || null,
    projected_outcome: { status: 'pending' },
  }).select(SCENARIO_COLUMNS).single();
  submit.disabled = false;
  if (error) {
    setStatus(scenarioStatus, humanError(error), 'error');
    return;
  }
  scenarios = [data, ...scenarios.filter((item) => item.id !== data.id)];
  renderScenarios();
  event.currentTarget.reset();
  setStatus(scenarioStatus, 'Scenár čaká na AI vyhodnotenie.', 'ok');
}

function onRemote(table, payload) {
  if (table === 'research_items') {
    const next = applyChange(researchItems, payload);
    if (next == null) {
      reloadAll().catch((error) => setStatus(appStatus, humanError(error), 'error'));
      return;
    }
    researchItems = next;
    renderResearch();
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
    stop?.();
    stop = watchTables(supabase, ['projects', 'research_items'], onRemote, (state) => {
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
  scenarios = [];
  inflight.clear();
  if (researchList) researchList.replaceChildren();
  if (projectList) projectList.replaceChildren();
  if (scenarioList) scenarioList.replaceChildren();
  if (researchEmpty) researchEmpty.hidden = true;
  if (projectEmpty) projectEmpty.hidden = true;
  if (scenarioEmpty) scenarioEmpty.hidden = true;
  if (dot) dot.hidden = true;
  setStatus(appStatus, '', '');
  setStatus(scenarioStatus, '', '');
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

researchList?.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-decision]');
  if (!button || button.disabled) return;
  decide(button.dataset.id, button.dataset.decision).catch((error) => setStatus(appStatus, humanError(error), 'error'));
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

document.getElementById('scenario-form')?.addEventListener('submit', (event) => {
  saveScenario(event).catch((error) => setStatus(scenarioStatus, humanError(error), 'error'));
});

scenarioList?.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-scenario="delete"]');
  if (!button) return;
  removeScenario(button.dataset.id, button).catch((error) => setStatus(scenarioStatus, humanError(error), 'error'));
});

startPrivateApp({
  title: 'Výskum',
  onSignedIn: () => {
    boot().catch((error) => setStatus(appStatus, humanError(error), 'error'));
  },
  onSignedOut: reset,
});
