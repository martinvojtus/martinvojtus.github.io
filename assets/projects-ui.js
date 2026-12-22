import { STATUS_LABEL, clamp, formatDate, safeUrl } from '/assets/format.js';

const STATUSES = new Set(['planning', 'building', 'testing', 'live', 'paused']);

function cardTemplate() {
  const holder = document.createElement('div');
  holder.innerHTML = `
    <article class="card project-card">
      <div class="card-top">
        <h3 data-field="name"></h3>
        <span class="badge" data-field="status"></span>
      </div>
      <p class="stage" data-field="stage"></p>
      <p class="desc" data-field="description"></p>
      <div class="meter-row">
        <div class="meter" data-field="meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Postup projektu">
          <div class="meter-fill" data-field="fill"></div>
        </div>
        <span class="pct" data-field="pct">0 %</span>
      </div>
      <dl class="meta">
        <div>
          <dt>Aktuálny krok</dt>
          <dd data-field="step"></dd>
        </div>
        <div>
          <dt>Kedy na vyskúšanie</dt>
          <dd data-field="eta"></dd>
        </div>
      </dl>
      <div class="card-actions">
        <a class="btn btn-primary" data-field="preview" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Otvoriť / Vyskúšať</a>
        <p class="muted" data-field="no-preview" hidden>Náhľad zatiaľ nie je.</p>
      </div>
    </article>`;
  return holder.firstElementChild;
}

function paint(card, project, fromZero) {
  const status = STATUSES.has(project.status) ? project.status : 'planning';
  const pct = clamp(Math.round(Number(project.progress) || 0), 0, 100);
  card.querySelector('[data-field="name"]').textContent = project.name || 'Bez názvu';
  const badge = card.querySelector('[data-field="status"]');
  badge.className = `badge badge-${status}`;
  badge.textContent = STATUS_LABEL[status];
  card.querySelector('[data-field="stage"]').textContent = project.stage_label || '';
  const description = card.querySelector('[data-field="description"]');
  description.textContent = project.description || '';
  description.hidden = !project.description;
  const meter = card.querySelector('[data-field="meter"]');
  meter.setAttribute('aria-valuenow', String(pct));
  meter.setAttribute('aria-valuetext', `${pct} %`);
  card.querySelector('[data-field="pct"]').textContent = `${pct} %`;
  card.querySelector('[data-field="step"]').textContent = project.current_step || 'Zatiaľ bez kroku';
  card.querySelector('[data-field="eta"]').textContent = project.eta_label || formatDate(project.eta_at) || 'Zatiaľ neurčené';
  const link = card.querySelector('[data-field="preview"]');
  const missing = card.querySelector('[data-field="no-preview"]');
  const url = safeUrl(project.preview_url);
  if (url) {
    link.href = url;
    link.hidden = false;
    missing.hidden = true;
  } else {
    link.hidden = true;
    link.removeAttribute('href');
    missing.hidden = false;
  }
  const fill = card.querySelector('[data-field="fill"]');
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

export function syncProjects(container, emptyNode, projects) {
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
    if (!wanted.has(card.dataset.projectId)) card.remove();
  }

  for (const project of rows) {
    let card = container.querySelector(`[data-project-id="${CSS.escape(project.id)}"]`);
    if (!card) {
      card = cardTemplate();
      card.dataset.projectId = project.id;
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
