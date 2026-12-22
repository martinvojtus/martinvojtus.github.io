import { SCENARIO_COLUMNS, supabase } from '/assets/config.js';
import { escapeHtml, formatDate, formatEur, humanError, monthsLabel, setStatus } from '/assets/format.js';

let bound = false;
let scope = null;
const deleteTimers = new Map();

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
  const market = textOf(outcome.market || outcome.market_factors);
  return `
    <div class="ai">
      <p class="kicker">AI vyhodnotenie</p>
      ${verdict ? `<p class="verdict">${escapeHtml(verdict)}</p>` : ''}
      ${summary ? `<p class="muted">${escapeHtml(summary)}</p>` : ''}
      ${market ? `<p class="muted">${escapeHtml(market)}</p>` : ''}
      <dl class="meta">
        <div><dt>Miera rizika</dt><dd class="mono">${escapeHtml(row.risk_level ?? 0)} %</dd></div>
        <div><dt>Vonkajšie faktory</dt><dd class="mono">${escapeHtml(row.external_factor ?? 0)} %</dd></div>
      </dl>
      ${milestones.length ? `<ul>${milestones.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
    </div>`;
}

function ensureDialog() {
  if (document.getElementById('time-dialog')) return;
  const holder = document.createElement('div');
  holder.innerHTML = `
    <dialog id="time-dialog" aria-labelledby="time-title">
      <form id="time-form" class="stack" novalidate>
        <div class="card-top">
          <div>
            <p class="kicker">Stroj času</p>
            <h2 id="time-title"></h2>
          </div>
          <button type="button" class="btn btn-line btn-small" id="time-close">Zavrieť</button>
        </div>
        <div id="time-list" class="stack"></div>
        <p id="time-empty" class="empty" hidden>Pre toto ešte nie je žiadna simulácia.</p>
        <div class="field">
          <label for="time-name">Okolnosť / otázka</label>
          <input id="time-name" type="text" maxlength="80" autocomplete="off" placeholder="Čo ak príde konkurencia alebo rozpočet bude 0 €?">
        </div>
        <div class="field">
          <label for="time-budget">Rozpočet (€)</label>
          <input id="time-budget" type="number" inputmode="numeric" min="0" max="50000" step="1" placeholder="0 – 50 000">
        </div>
        <div class="field">
          <label for="time-horizon">Horizont (mesiace)</label>
          <input id="time-horizon" type="number" inputmode="numeric" min="1" max="60" step="1" placeholder="1 – 60">
        </div>
        <button type="submit" class="btn btn-primary">Simulovať cez AI</button>
        <p id="time-status" class="status" role="status" aria-live="polite"></p>
      </form>
    </dialog>`;
  document.body.appendChild(holder.firstElementChild);
  const dialog = document.getElementById('time-dialog');
  document.getElementById('time-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  document.getElementById('time-form').addEventListener('submit', (event) => {
    event.preventDefault();
    submitScenario().catch((error) => setStatus(document.getElementById('time-status'), humanError(error), 'error'));
  });
  document.getElementById('time-list').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-scenario="delete"]');
    if (!button) return;
    removeScenario(button.dataset.id, button).catch((error) => setStatus(document.getElementById('time-status'), humanError(error), 'error'));
  });
}

function renderList(rows) {
  const list = document.getElementById('time-list');
  const empty = document.getElementById('time-empty');
  if (empty) empty.hidden = rows.length !== 0;
  if (!rows.length) {
    list.replaceChildren();
    return;
  }
  list.innerHTML = rows.map((row) => `
    <article class="card scenario">
      <div class="card-top">
        <h3>${escapeHtml(row.name || 'Otázka')}</h3>
        <time datetime="${escapeHtml(row.created_at || '')}">${escapeHtml(formatDate(row.created_at) || '')}</time>
      </div>
      <p class="muted mono">${escapeHtml(formatEur(row.budget_eur || 0))} · ${escapeHtml(monthsLabel(row.horizon_months || 0))}</p>
      ${aiBlock(row)}
      <div class="card-actions">
        <button type="button" class="btn btn-line btn-small" data-scenario="delete" data-id="${escapeHtml(row.id)}">Zmazať</button>
      </div>
    </article>`).join('');
}

async function loadList() {
  const status = document.getElementById('time-status');
  if (!scope?.researchItemId && !scope?.projectId) return;
  let query = supabase.from('simulator_scenarios').select(SCENARIO_COLUMNS).order('created_at', { ascending: false });
  query = scope.researchItemId
    ? query.eq('research_item_id', scope.researchItemId)
    : query.eq('project_id', scope.projectId);
  const { data, error } = await query;
  if (error) {
    setStatus(status, humanError(error), 'error');
    return;
  }
  renderList(data || []);
}

async function submitScenario() {
  const status = document.getElementById('time-status');
  const name = document.getElementById('time-name').value.trim();
  const budgetRaw = document.getElementById('time-budget').value.trim();
  const horizonRaw = document.getElementById('time-horizon').value.trim();
  const budget = Math.round(Number(budgetRaw));
  const horizon = Math.round(Number(horizonRaw));
  if (!scope?.researchItemId && !scope?.projectId) return;
  if (!name) {
    setStatus(status, 'Zadaj okolnosť alebo otázku.', 'error');
    return;
  }
  if (budgetRaw === '' || horizonRaw === '') {
    setStatus(status, 'Vyplň rozpočet a horizont.', 'error');
    return;
  }
  if (!Number.isFinite(budget) || budget < 0 || budget > 50000) {
    setStatus(status, 'Rozpočet je od 0 do 50 000 €.', 'error');
    return;
  }
  if (!Number.isFinite(horizon) || horizon < 1 || horizon > 60) {
    setStatus(status, 'Horizont je od 1 do 60 mesiacov.', 'error');
    return;
  }
  const submit = document.querySelector('#time-form [type="submit"]');
  submit.disabled = true;
  const { error } = await supabase.from('simulator_scenarios').insert({
    name: name.slice(0, 80),
    budget_eur: budget,
    horizon_months: horizon,
    risk_level: 0,
    external_factor: 0,
    projected_outcome: { status: 'pending' },
    research_item_id: scope.researchItemId || null,
    project_id: scope.projectId || null,
  });
  submit.disabled = false;
  if (error) {
    setStatus(status, humanError(error), 'error');
    return;
  }
  document.getElementById('time-name').value = '';
  document.getElementById('time-budget').value = '';
  document.getElementById('time-horizon').value = '';
  setStatus(status, 'Simulácia čaká na AI vyhodnotenie.', 'ok');
  await loadList();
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
    setStatus(document.getElementById('time-status'), humanError(error), 'error');
    return;
  }
  await loadList();
}

function openTimeMachine(next) {
  ensureDialog();
  scope = next;
  document.getElementById('time-title').textContent = next.title || 'Stroj času';
  document.getElementById('time-name').value = '';
  document.getElementById('time-budget').value = '';
  document.getElementById('time-horizon').value = '';
  setStatus(document.getElementById('time-status'), '', '');
  const dialog = document.getElementById('time-dialog');
  if (!dialog.open) dialog.showModal();
  loadList().catch((error) => setStatus(document.getElementById('time-status'), humanError(error), 'error'));
}

export function closeTimeMachine() {
  document.getElementById('time-dialog')?.close();
  scope = null;
}

export function bindTimeMachine() {
  if (bound) return;
  bound = true;
  ensureDialog();
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-time]');
    if (!button?.dataset.id) return;
    const title = button.closest('article')?.querySelector('h3')?.textContent?.trim() || 'Stroj času';
    if (button.dataset.time === 'research') openTimeMachine({ researchItemId: button.dataset.id, title });
    if (button.dataset.time === 'project') openTimeMachine({ projectId: button.dataset.id, title });
  });
}
