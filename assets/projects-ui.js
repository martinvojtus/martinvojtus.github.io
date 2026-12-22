import { STATUS_LABEL, clamp, formatDate, safeUrl } from '/assets/format.js?v=23';

const STATUSES = new Set(['planning', 'building', 'testing', 'live', 'paused']);

function cardTemplate(variant) {
  const meter = variant === 'done' ? '' : `
      <div class="meter-row">
        <div class="meter" data-field="meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Postup projektu">
          <div class="meter-fill" data-field="fill"></div>
        </div>
        <span class="pct" data-field="pct">0 %</span>
      </div>`;
  const facts = variant === 'done' ? '' : `
      <dl class="meta">
        <div>
          <dt>Aktuálny krok</dt>
          <dd data-field="step"></dd>
        </div>
        <div>
          <dt>Kedy na vyskúšanie</dt>
          <dd data-field="eta"></dd>
        </div>
      </dl>`;
  const action = variant === 'paused'
    ? `<div class="card-actions"><button type="button" class="btn btn-line" data-project-action="resume">Opäť spustiť</button></div>`
    : (variant === 'wip' || variant === 'process' || variant === 'paused-process')
      ? `<div class="card-actions"><button type="button" class="btn btn-line" data-project-action="pause">Pozastaviť</button></div>`
      : '';
  const link = variant === 'wip' || variant === 'paused' ? '' : `
      <div class="card-actions">
        <a class="btn btn-primary" data-field="preview" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Pozrieť výsledok ↗</a>
        <p class="muted" data-field="no-preview" hidden>Odkaz zatiaľ nie je.</p>
      </div>`;
  const holder = document.createElement('div');
  holder.innerHTML = `
    <article class="card project-card" data-variant="${variant}">
      <div class="card-top">
        <h3 data-field="name"></h3>
        <span class="badge" data-field="status"></span>
      </div>
      <p class="stage" data-field="stage"></p>
      <p class="desc" data-field="description"></p>
      ${meter}
      ${facts}
      ${link}
      ${action}
    </article>`;
  return holder.firstElementChild;
}

function paint(card, project, fromZero) {
  const status = STATUSES.has(project.status) ? project.status : 'planning';
  const pct = clamp(Math.round(Number(project.progress) || 0), 0, 100);
  card.querySelector('[data-field="name"]').textContent = project.name || 'Bez názvu';
  card.dataset.progress = String(pct);
  const badge = card.querySelector('[data-field="status"]');
  badge.className = status === 'live' ? 'badge badge-live' : 'badge';
  badge.textContent = STATUS_LABEL[status];
  const stage = card.querySelector('[data-field="stage"]');
  stage.textContent = project.stage_label || '';
  stage.hidden = !project.stage_label;
  const description = card.querySelector('[data-field="description"]');
  description.textContent = project.description || '';
  description.hidden = !project.description;

  const step = card.querySelector('[data-field="step"]');
  if (step) step.textContent = project.current_step || 'Zatiaľ bez kroku';
  const eta = card.querySelector('[data-field="eta"]');
  if (eta) eta.textContent = project.eta_label || formatDate(project.eta_at) || 'Zatiaľ neurčené';

  const meter = card.querySelector('[data-field="meter"]');
  const fill = card.querySelector('[data-field="fill"]');
  if (meter && fill) {
    meter.setAttribute('aria-valuenow', String(pct));
    meter.setAttribute('aria-valuetext', `${pct} %`);
    card.querySelector('[data-field="pct"]').textContent = `${pct} %`;
    const next = `${pct}%`;
    if (fromZero) {
      fill.style.transition = 'none';
      fill.style.width = '0%';
      requestAnimationFrame(() => {
        fill.style.transition = '';
        requestAnimationFrame(() => {
          fill.style.width = next;
        });
      });
    } else if (fill.style.width !== next) {
      fill.style.width = next;
    }
  }

  const link = card.querySelector('[data-field="preview"]');
  const missing = card.querySelector('[data-field="no-preview"]');
  if (!link) return;
  const url = safeUrl(project.preview_url);
  if (url) {
    link.href = url;
    link.hidden = false;
    if (missing) missing.hidden = true;
  } else {
    link.hidden = true;
    link.removeAttribute('href');
    if (missing) missing.hidden = false;
  }
}

export function pausePatch() {
  return { status: 'paused', stage_label: 'Pozastavené', eta_label: 'Pozastavené' };
}

export function resumePatch(progress) {
  const value = Number(progress) || 0;
  return {
    status: value >= 25 ? 'building' : 'planning',
    stage_label: value >= 25 ? 'Vývoj' : 'Plánovanie',
    eta_label: 'V riešení',
  };
}

export function syncProjects(container, emptyNode, projects, variant = 'process') {
  if (!container) return;
  const rows = [...(projects || [])]
    .filter((project) => project && project.id)
    .sort((a, b) => Date.parse(b.updated_at || b.created_at || 0) - Date.parse(a.updated_at || a.created_at || 0));

  if (emptyNode) emptyNode.hidden = rows.length !== 0;
  if (!rows.length) {
    container.replaceChildren();
    return;
  }

  const wanted = new Set(rows.map((project) => project.id));
  for (const card of [...container.querySelectorAll('[data-project-id]')]) {
    if (!wanted.has(card.dataset.projectId) || card.dataset.variant !== variant) card.remove();
  }

  for (const project of rows) {
    let card = container.querySelector(`[data-project-id="${CSS.escape(project.id)}"]`);
    if (!card) {
      card = cardTemplate(variant);
      card.dataset.projectId = project.id;
      card.dataset.variant = variant;
      container.appendChild(card);
      paint(card, project, true);
    } else {
      paint(card, project, false);
    }
  }

  rows.forEach((project, index) => {
    const card = container.querySelector(`[data-project-id="${CSS.escape(project.id)}"]`);
    if (card && container.children[index] !== card) container.insertBefore(card, container.children[index] || null);
  });
}
