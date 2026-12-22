import { startPrivateApp } from '/assets/auth.js?v=24';

const ANCHOR = '2027-01-04';
const CYCLE = [
  'M', 'M', 'A', 'N', 'N', 'off', 'off', 'off',
  'M', 'M', 'A', 'A', 'N', 'off', 'off', 'off', 'off',
  'M', 'A', 'A', 'N', 'N', 'off', 'off', 'off',
];
const SHIFTS = {
  M: { label: 'Ranná', hours: '06:00–14:00', alarm: '04:00', leave: '04:40', sleep: ['21:30', '04:00'] },
  A: { label: 'Poobedná', hours: '14:00–22:00', alarm: '12:00', leave: '12:40', sleep: ['23:00', '07:00'] },
  N: { label: 'Nočná', hours: '22:00–06:00', alarm: '20:00', leave: '20:40', sleep: ['08:00', '15:30'] },
  off: { label: 'Voľno', hours: 'Voľno', alarm: '', leave: '', sleep: ['23:00', '07:00'] },
};
const RISK_SHIFT = { 1: 0, 2: 0, 3: 10, 4: 15, 5: 20 };
const RISK_NOTE = {
  1: 'Suchá cesta. Budík a odchod ostávajú.',
  2: 'Cesta je v poriadku. Budík a odchod ostávajú.',
  3: 'Horšia cesta. Budík a odchod posuň o 10 minút skôr.',
  4: 'Zlá cesta. Budík a odchod posuň o 15 minút skôr.',
  5: 'Krupobitie alebo poľadovica. Budík a odchod posuň o 20 minút skôr.',
};

const dateInput = document.getElementById('shift-date');
const riskRow = document.getElementById('risk-row');
let risk = 1;

function localISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseISO(value) {
  const [year, month, day] = String(value || '').split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function dayOffset(date, anchor) {
  const left = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const right = Date.UTC(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  return Math.round((left - right) / 86400000);
}

function shiftCode(date) {
  const iso = localISO(date);
  if (iso === '2027-01-01' || iso === '2027-01-02' || iso === '2027-01-03') return 'off';
  const offset = dayOffset(date, parseISO(ANCHOR));
  const index = ((offset % CYCLE.length) + CYCLE.length) % CYCLE.length;
  return CYCLE[index];
}

function earlier(time, minutes) {
  if (!time || !minutes) return time;
  const [hours, mins] = time.split(':').map(Number);
  let total = hours * 60 + mins - minutes;
  if (total < 0) total += 24 * 60;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function formatDay(date) {
  return new Intl.DateTimeFormat('sk-SK', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' }).format(date);
}

function planFor(date, level) {
  const code = shiftCode(date);
  const shift = SHIFTS[code];
  const lead = code === 'off' ? 0 : (RISK_SHIFT[level] || 0);
  const alarm = earlier(shift.alarm, lead);
  const sleepEnd = code === 'M' ? alarm : shift.sleep[1];
  return {
    code,
    label: shift.label,
    hours: shift.hours,
    alarm: alarm || '—',
    leave: earlier(shift.leave, lead) || '—',
    sleep: `${shift.sleep[0]}–${sleepEnd}`,
  };
}

function render() {
  const selected = parseISO(dateInput.value) || new Date();
  const plan = planFor(selected, risk);
  document.getElementById('shift-day').textContent = formatDay(selected);
  const badge = document.getElementById('shift-badge');
  badge.textContent = plan.label;
  badge.classList.toggle('is-off', plan.code === 'off');
  document.getElementById('shift-hours').textContent = plan.hours;
  document.getElementById('alarm-time').textContent = plan.alarm;
  document.getElementById('leave-time').textContent = plan.leave;
  document.getElementById('sleep-window').textContent = plan.sleep;
  document.getElementById('risk-note').textContent = plan.code === 'off'
    ? 'Voľno. Na cestu netreba vstávať.'
    : RISK_NOTE[risk];

  const list = document.getElementById('schedule-list');
  const rows = [];
  for (let i = 0; i < 14; i += 1) {
    const day = new Date(selected.getFullYear(), selected.getMonth(), selected.getDate() + i);
    const item = planFor(day, risk);
    rows.push(`
      <div class="schedule-row">
        <div>
          <strong>${formatDay(day)}</strong>
          <p class="muted">${item.code === 'off' ? 'Bez budíka' : `Budík ${item.alarm}`}</p>
        </div>
        <span class="shift-pill${item.code === 'off' ? ' is-off' : ''}">${item.label}</span>
      </div>`);
  }
  list.innerHTML = rows.join('');
}

function setRisk(level) {
  risk = level;
  for (const button of riskRow.querySelectorAll('[data-risk]')) {
    const on = Number(button.dataset.risk) === risk;
    button.classList.toggle('is-active', on);
    button.setAttribute('aria-pressed', String(on));
  }
  render();
}

function boot() {
  if (!dateInput.value) dateInput.value = localISO(new Date());
  setRisk(risk);
}

dateInput?.addEventListener('change', render);
document.getElementById('jump-start')?.addEventListener('click', () => {
  dateInput.value = ANCHOR;
  render();
});
riskRow?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-risk]');
  if (!button) return;
  setRisk(Number(button.dataset.risk));
});

startPrivateApp({
  title: 'Lokálny AI asistent pre zmenárov',
  onSignedIn: boot,
  onSignedOut: () => {},
});
