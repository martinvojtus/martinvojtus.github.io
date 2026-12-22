import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://xxagcfvaunnntqfrfmvs.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_niTspUnJyROJo2ZPMqd59Q_sZXfbsyj';
const ALLOWED_EMAIL = 'martinvojtus@icloud.com';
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
  off: { label: 'Voľno', hours: 'Voľný deň', alarm: '', leave: '', sleep: ['23:00', '07:00'] },
};
const RISK_LEAD = { 1: 0, 2: 0, 3: 10, 4: 15, 5: 20 };
const RISK_NOTE = {
  1: 'Suchá cesta. Budík a odchod ostávajú.',
  2: 'Cesta je v poriadku. Budík a odchod ostávajú.',
  3: 'Horšia cesta. Budík a odchod posuň o 10 minút skôr.',
  4: 'Zlá cesta. Budík a odchod posuň o 15 minút skôr.',
  5: 'Krupobitie alebo poľadovica. Budík a odchod posuň o 20 minút skôr.',
};

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

const login = document.getElementById('login');
const app = document.getElementById('app');
const dateInput = document.getElementById('shift-date');
const riskRow = document.getElementById('risk-row');
let risk = 1;
let activeUser = undefined;

function localISO(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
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
  return CYCLE[((offset % CYCLE.length) + CYCLE.length) % CYCLE.length];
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
  const lead = code === 'off' ? 0 : (RISK_LEAD[level] || 0);
  const alarm = earlier(shift.alarm, lead);
  return {
    code,
    label: shift.label,
    hours: shift.hours,
    alarm: alarm || '—',
    leave: earlier(shift.leave, lead) || '—',
    sleep: `${shift.sleep[0]}–${code === 'M' ? alarm : shift.sleep[1]}`,
  };
}

function render() {
  const selected = parseISO(dateInput.value) || new Date();
  const plan = planFor(selected, risk);
  const hero = document.getElementById('hero');
  hero.dataset.shift = plan.code;
  document.getElementById('shift-day').textContent = formatDay(selected);
  document.getElementById('shift-name').textContent = plan.label;
  document.getElementById('shift-badge').textContent = plan.label;
  document.getElementById('shift-hours').textContent = plan.hours;
  document.getElementById('alarm-time').textContent = plan.alarm;
  document.getElementById('leave-time').textContent = plan.leave;
  document.getElementById('sleep-window').textContent = plan.sleep;
  document.getElementById('risk-note').textContent = plan.code === 'off' ? 'Voľno. Na cestu netreba vstávať.' : RISK_NOTE[risk];

  const rows = [];
  for (let i = 0; i < 14; i += 1) {
    const day = new Date(selected.getFullYear(), selected.getMonth(), selected.getDate() + i);
    const item = planFor(day, risk);
    rows.push(`
      <li data-shift="${item.code}">
        <span class="dot" aria-hidden="true"></span>
        <div>
          <div class="when">${formatDay(day)}</div>
          <div class="meta">${item.code === 'off' ? 'Bez budíka' : `Budík ${item.alarm} · Odchod ${item.leave}`}</div>
        </div>
        <span class="pill">${item.label}</span>
      </li>`);
  }
  document.getElementById('schedule-list').innerHTML = rows.join('');
}

function setRisk(level) {
  risk = level;
  for (const button of riskRow.querySelectorAll('[data-risk]')) {
    const on = Number(button.dataset.risk) === risk;
    button.setAttribute('aria-pressed', String(on));
  }
  render();
}

function showOut(message) {
  app.hidden = true;
  login.hidden = false;
  document.title = 'Prihlásenie';
  document.getElementById('auth-password').value = '';
  if (message) setAuthStatus(message, 'error');
}

function showIn() {
  login.hidden = true;
  app.hidden = false;
  document.title = 'Zmena C';
  if (!dateInput.value) dateInput.value = localISO(new Date());
  setRisk(risk);
}

function setAuthStatus(message, kind) {
  const node = document.getElementById('auth-status');
  node.textContent = message || '';
  node.className = kind ? `status is-${kind}` : 'status';
}

function allowed(session) {
  return String(session?.user?.email || '').trim().toLowerCase() === ALLOWED_EMAIL;
}

document.getElementById('auth-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = document.getElementById('auth-email').value.trim().toLowerCase();
  const password = document.getElementById('auth-password').value;
  if (email !== ALLOWED_EMAIL) {
    setAuthStatus('Tento účet sem nemá prístup.', 'error');
    return;
  }
  if (password.length < 6) {
    setAuthStatus('Heslo musí mať aspoň 6 znakov.', 'error');
    return;
  }
  const submit = document.getElementById('auth-submit');
  submit.disabled = true;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  submit.disabled = false;
  if (error) setAuthStatus('Nesprávny e-mail alebo heslo.', 'error');
});

document.getElementById('sign-out').addEventListener('click', () => {
  supabase.auth.signOut().catch(() => setAuthStatus('Odhlásenie sa nepodarilo.', 'error'));
});

dateInput.addEventListener('change', render);
document.getElementById('jump-today').addEventListener('click', () => {
  dateInput.value = localISO(new Date());
  render();
});
document.getElementById('jump-start').addEventListener('click', () => {
  dateInput.value = ANCHOR;
  render();
});
riskRow.addEventListener('click', (event) => {
  const button = event.target.closest('[data-risk]');
  if (button) setRisk(Number(button.dataset.risk));
});

supabase.auth.onAuthStateChange((_event, session) => {
  setTimeout(() => {
    const id = session?.user?.id ?? null;
    if (activeUser === id) return;
    activeUser = id;
    if (!session) showOut();
    else if (!allowed(session)) {
      showOut('Tento účet sem nemá prístup.');
      supabase.auth.signOut().catch(() => {});
    } else showIn();
  }, 0);
});
