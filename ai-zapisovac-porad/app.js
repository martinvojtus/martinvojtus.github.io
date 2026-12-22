import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://xxagcfvaunnntqfrfmvs.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_niTspUnJyROJo2ZPMqd59Q_sZXfbsyj';
const ALLOWED_EMAIL = 'martinvojtus@icloud.com';
const STORE_KEY = 'ai-zapisovac-porad';
const DECISION_CUES = ['dohodli', 'schválili', 'schvalili', 'rozhodli', 'platí', 'plati', 'bude'];
const TASK_CUES = ['treba', 'musí', 'musi', 'musia', 'úloha', 'uloha', 'zabezpečiť', 'zabezpecit', 'pripraviť', 'pripravit', 'poslať', 'poslat', 'overiť', 'overit', 'termín', 'termin'];
const DEMO = {
  title: 'Pondelková porada dielne',
  transcript: 'Otvorili sme poradu o termínoch. Dohodli sme nový cenník od januára. Schválili sme rozpočet na materiál. Martin: treba poslať ponuku do piatka. Eva musí overiť sklad zajtra.',
};

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

const login = document.getElementById('login');
const app = document.getElementById('app');
const titleInput = document.getElementById('meeting-title');
const dateInput = document.getElementById('meeting-date');
const transcriptInput = document.getElementById('transcript');
const dictateButton = document.getElementById('dictate');
const timerNode = document.getElementById('dictate-timer');
const status = document.getElementById('app-status');
const result = document.getElementById('result');

let meeting = emptyMeeting();
let recognition = null;
let recording = false;
let startedAt = 0;
let timerId = null;
let activeUser = undefined;

function emptyMeeting() {
  return { id: '', title: '', date: '', transcript: '', summary: [], decisions: [], tasks: [], savedAt: '' };
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function setStatus(message, kind) {
  status.textContent = message || '';
  status.className = kind ? `status is-${kind}` : 'status';
}

function loadStore() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStore(rows) {
  localStorage.setItem(STORE_KEY, JSON.stringify(rows));
}

function sentences(text) {
  return String(text || '').split(/(?<=[.!?])\s+|\n+/).map((part) => part.trim()).filter(Boolean);
}

function hasCue(sentence, cues) {
  const lower = sentence.toLocaleLowerCase('sk-SK');
  return cues.some((cue) => new RegExp(`(^|[^\\p{L}])${cue}([^\\p{L}]|$)`, 'u').test(lower));
}

function detectOwner(sentence) {
  const named = sentence.match(/^([A-ZÁÄČĎÉÍĹĽŇÓÔŔŠŤÚÝŽ][\wÁÄČĎÉÍĹĽŇÓÔŔŠŤÚÝŽáäčďéíĺľňóôŕšťúýž-]{1,30})\s*[:\-–]/);
  if (named) return named[1];
  const responsible = sentence.match(/zodpovedn[ýáa]\s+([A-ZÁÄČĎÉÍĹĽŇÓÔŔŠŤÚÝŽ][\wÁÄČĎÉÍĹĽŇÓÔŔŠŤÚÝŽáäčďéíĺľňóôŕšťúýž-]{1,30})/i);
  return responsible ? responsible[1] : '';
}

function detectDeadline(sentence) {
  const match = sentence.match(/\b(do\s+(?:zajtra|pondelka|utorka|stredy|štvrtka|stvrtka|piatka|soboty|nedele|konca\s+\w+|\d{1,2}\.\s?\d{1,2}\.?(?:\s?\d{2,4})?)|zajtra|o\s+týždeň|o\s+tyzden)\b/i);
  return match ? match[1] : '';
}

function processTranscript(text) {
  const parts = sentences(text);
  const decisions = parts.filter((part) => hasCue(part, DECISION_CUES));
  const tasks = parts
    .filter((part) => hasCue(part, TASK_CUES) || detectDeadline(part))
    .map((part) => ({
      id: crypto.randomUUID(),
      text: part,
      owner: detectOwner(part),
      deadline: detectDeadline(part),
      done: false,
    }));
  const summary = parts
    .filter((part) => !decisions.includes(part) && !tasks.some((task) => task.text === part))
    .slice(0, 4);
  return {
    summary: summary.length ? summary : ['Hlavné body sú v rozhodnutiach a úlohách.'],
    decisions,
    tasks,
  };
}

function markdownOf(item) {
  const lines = [`# ${item.title || 'Porada'}`, ''];
  if (item.date) lines.push(`Dátum: ${item.date}`, '');
  lines.push('## Zhrnutie', '');
  for (const point of item.summary) lines.push(`- ${point}`);
  lines.push('', '## Rozhodnutia', '');
  for (const point of item.decisions) lines.push(`- ${point}`);
  if (!item.decisions.length) lines.push('- Bez rozhodnutí.');
  lines.push('', '## Úlohy', '');
  for (const task of item.tasks) {
    const meta = [task.owner, task.deadline].filter(Boolean).join(', ');
    lines.push(`- [${task.done ? 'x' : ' '}] ${task.text}${meta ? ` (${meta})` : ''}`);
  }
  if (!item.tasks.length) lines.push('- Bez úloh.');
  lines.push('', '## Prepis', '', item.transcript || '');
  return `${lines.join('\n')}\n`;
}

function renderResult() {
  result.hidden = false;
  document.getElementById('summary-list').innerHTML = meeting.summary.map((point) => `<li>${escapeHtml(point)}</li>`).join('');
  document.getElementById('decision-list').innerHTML = (meeting.decisions.length ? meeting.decisions : ['Bez rozhodnutí.'])
    .map((point) => `<li>${escapeHtml(point)}</li>`)
    .join('');
  const list = document.getElementById('task-list');
  if (!meeting.tasks.length) {
    list.innerHTML = '<p class="lede">Zatiaľ žiadne úlohy.</p>';
    return;
  }
  list.innerHTML = meeting.tasks.map((task) => {
    const meta = [task.owner, task.deadline].filter(Boolean).join(' · ');
    return `
      <div class="task-row">
        <label>
          <input type="checkbox" data-task-id="${escapeHtml(task.id)}" ${task.done ? 'checked' : ''}>
          <span class="${task.done ? 'done' : ''}">${escapeHtml(task.text)}${meta ? `<br><span class="meta">${escapeHtml(meta)}</span>` : ''}</span>
        </label>
      </div>`;
  }).join('');
}

function renderMeetings() {
  const rows = loadStore();
  document.getElementById('meeting-empty').hidden = rows.length !== 0;
  document.getElementById('meeting-list').innerHTML = rows.map((row) => `
    <div class="meeting-row">
      <div>
        <strong>${escapeHtml(row.title || 'Porada')}</strong>
        <p class="meta">${escapeHtml([row.date, row.savedAt].filter(Boolean).join(' · '))}</p>
      </div>
      <div class="actions">
        <button type="button" class="ghost" data-open="${escapeHtml(row.id)}">Otvoriť</button>
        <button type="button" class="ghost" data-delete="${escapeHtml(row.id)}">Zmazať</button>
      </div>
    </div>`).join('');
}

function fillForm(item) {
  meeting = {
    ...emptyMeeting(),
    ...item,
    summary: [...(item.summary || [])],
    decisions: [...(item.decisions || [])],
    tasks: (item.tasks || []).map((task) => ({ ...task })),
  };
  titleInput.value = meeting.title || '';
  dateInput.value = meeting.date || '';
  transcriptInput.value = meeting.transcript || '';
  if (meeting.summary.length || meeting.decisions.length || meeting.tasks.length) renderResult();
  else result.hidden = true;
}

function localISO(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatTimer(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
  timerNode.hidden = true;
}

function startTimer() {
  startedAt = Date.now();
  timerNode.hidden = false;
  timerNode.textContent = '00:00';
  clearInterval(timerId);
  timerId = setInterval(() => {
    timerNode.textContent = formatTimer(Date.now() - startedAt);
  }, 250);
}

function speechEngine() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function stopDictation() {
  recording = false;
  dictateButton.textContent = 'Diktovať (SK)';
  stopTimer();
  try { recognition?.stop(); } catch { /* already stopped */ }
}

function startDictation() {
  const Engine = speechEngine();
  if (!Engine) {
    setStatus('Tento prehliadač diktovanie nepodporuje. Prepis napíš ručne.', 'error');
    return;
  }
  recognition = new Engine();
  recognition.lang = 'sk-SK';
  recognition.continuous = true;
  recognition.interimResults = true;
  let committed = transcriptInput.value.trim();
  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const piece = event.results[i][0].transcript.trim();
      if (event.results[i].isFinal) committed = `${committed} ${piece}`.trim();
      else interim = `${interim} ${piece}`.trim();
    }
    transcriptInput.value = `${committed}${interim ? ` ${interim}` : ''}`.trim();
  };
  recognition.onerror = () => {
    setStatus('Diktovanie sa prerušilo. Skús to znova.', 'error');
    stopDictation();
  };
  recognition.onend = () => {
    if (!recording) return;
    try { recognition.start(); } catch { stopDictation(); }
  };
  recording = true;
  dictateButton.textContent = 'Zastaviť diktovanie';
  startTimer();
  setStatus('Počúvam po slovensky.', 'ok');
  recognition.start();
}

function showOut(message) {
  stopDictation();
  app.hidden = true;
  login.hidden = false;
  document.title = 'Prihlásenie';
  document.getElementById('auth-password').value = '';
  fillForm(emptyMeeting());
  document.getElementById('meeting-list').replaceChildren();
  if (message) {
    const node = document.getElementById('auth-status');
    node.textContent = message;
    node.className = 'status is-error';
  }
}

function showIn() {
  login.hidden = true;
  app.hidden = false;
  document.title = 'Zápis z porady';
  if (!dateInput.value) dateInput.value = localISO(new Date());
  renderMeetings();
}

function allowed(session) {
  return String(session?.user?.email || '').trim().toLowerCase() === ALLOWED_EMAIL;
}

document.getElementById('auth-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = document.getElementById('auth-email').value.trim().toLowerCase();
  const password = document.getElementById('auth-password').value;
  const node = document.getElementById('auth-status');
  if (email !== ALLOWED_EMAIL) {
    node.textContent = 'Tento účet sem nemá prístup.';
    node.className = 'status is-error';
    return;
  }
  if (password.length < 6) {
    node.textContent = 'Heslo musí mať aspoň 6 znakov.';
    node.className = 'status is-error';
    return;
  }
  const submit = document.getElementById('auth-submit');
  submit.disabled = true;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  submit.disabled = false;
  if (error) {
    node.textContent = 'Nesprávny e-mail alebo heslo.';
    node.className = 'status is-error';
  }
});

document.getElementById('sign-out').addEventListener('click', () => {
  supabase.auth.signOut().catch(() => setStatus('Odhlásenie sa nepodarilo.', 'error'));
});

dictateButton.addEventListener('click', () => {
  if (recording) {
    stopDictation();
    setStatus('Diktovanie je zastavené.', 'ok');
    return;
  }
  startDictation();
});

document.getElementById('load-demo').addEventListener('click', () => {
  titleInput.value = DEMO.title;
  if (!dateInput.value) dateInput.value = localISO(new Date());
  transcriptInput.value = DEMO.transcript;
  setStatus('Ukážková porada je vložená.', 'ok');
});

document.getElementById('process-notes').addEventListener('click', () => {
  const transcript = transcriptInput.value.trim();
  if (!transcript) {
    setStatus('Najprv vlož alebo nadiktuj prepis.', 'error');
    return;
  }
  meeting = {
    ...meeting,
    id: meeting.id || crypto.randomUUID(),
    title: titleInput.value.trim(),
    date: dateInput.value,
    transcript,
    ...processTranscript(transcript),
  };
  renderResult();
  setStatus('Zápis je spracovaný.', 'ok');
});

document.getElementById('task-list').addEventListener('change', (event) => {
  const box = event.target.closest('input[data-task-id]');
  if (!box) return;
  meeting.tasks = meeting.tasks.map((task) => (task.id === box.dataset.taskId ? { ...task, done: box.checked } : task));
  renderResult();
});

document.getElementById('task-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = document.getElementById('task-text').value.trim();
  if (!text) {
    setStatus('Napíš text úlohy.', 'error');
    return;
  }
  meeting.tasks.push({
    id: crypto.randomUUID(),
    text,
    owner: document.getElementById('task-owner').value.trim(),
    deadline: document.getElementById('task-deadline').value.trim(),
    done: false,
  });
  event.currentTarget.reset();
  renderResult();
});

document.getElementById('save-meeting').addEventListener('click', () => {
  meeting.title = titleInput.value.trim() || 'Porada';
  meeting.date = dateInput.value;
  meeting.transcript = transcriptInput.value.trim();
  meeting.id = meeting.id || crypto.randomUUID();
  meeting.savedAt = new Intl.DateTimeFormat('sk-SK', { dateStyle: 'short', timeStyle: 'short' }).format(new Date());
  const rows = loadStore().filter((row) => row.id !== meeting.id);
  rows.unshift(meeting);
  saveStore(rows);
  renderMeetings();
  setStatus('Porada je uložená v tomto prehliadači.', 'ok');
});

document.getElementById('copy-md').addEventListener('click', async () => {
  meeting.title = titleInput.value.trim() || meeting.title;
  meeting.date = dateInput.value;
  meeting.transcript = transcriptInput.value.trim();
  try {
    await navigator.clipboard.writeText(markdownOf(meeting));
    setStatus('Markdown je skopírovaný.', 'ok');
  } catch {
    setStatus('Kopírovanie sa nepodarilo.', 'error');
  }
});

document.getElementById('download-md').addEventListener('click', () => {
  meeting.title = titleInput.value.trim() || meeting.title || 'porada';
  meeting.date = dateInput.value;
  meeting.transcript = transcriptInput.value.trim();
  const blob = new Blob([markdownOf(meeting)], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${meeting.title.replace(/[^\wáäčďéíĺľňóôŕšťúýžÁÄČĎÉÍĹĽŇÓÔŔŠŤÚÝŽ-]+/g, '-').replace(/^-|-$/g, '') || 'porada'}.md`;
  link.click();
  URL.revokeObjectURL(url);
});

document.getElementById('meeting-list').addEventListener('click', (event) => {
  const open = event.target.closest('[data-open]');
  const remove = event.target.closest('[data-delete]');
  if (open) {
    const row = loadStore().find((item) => item.id === open.dataset.open);
    if (row) fillForm(row);
    return;
  }
  if (!remove) return;
  saveStore(loadStore().filter((item) => item.id !== remove.dataset.delete));
  if (meeting.id === remove.dataset.delete) fillForm(emptyMeeting());
  renderMeetings();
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
