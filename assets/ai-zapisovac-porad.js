import { startPrivateApp } from '/assets/auth.js?v=24';
import { escapeHtml, setStatus } from '/assets/format.js?v=24';

const STORE_KEY = 'ai-zapisovac-porad';
const DECISION_CUES = ['dohodli', 'schválili', 'schvalili', 'rozhodli', 'platí', 'plati', 'bude'];
const TASK_CUES = ['treba', 'musí', 'musi', 'musia', 'úloha', 'uloha', 'zabezpečiť', 'zabezpecit', 'pripraviť', 'pripravit', 'poslať', 'poslat', 'overiť', 'overit', 'termín', 'termin'];

const titleInput = document.getElementById('meeting-title');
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

function emptyMeeting() {
  return {
    id: '',
    title: '',
    transcript: '',
    summary: [],
    decisions: [],
    tasks: [],
    savedAt: '',
  };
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
  return String(text || '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function hasCue(sentence, cues) {
  const lower = sentence.toLocaleLowerCase('sk-SK');
  return cues.some((cue) => lower.includes(cue));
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
  lines.push('## Zhrnutie', '');
  for (const point of item.summary) lines.push(`- ${point}`);
  if (!item.summary.length) lines.push('- Bez zhrnutia.');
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
  document.getElementById('summary-list').innerHTML = (meeting.summary.length ? meeting.summary : ['Bez zhrnutia.'])
    .map((point) => `<li>${escapeHtml(point)}</li>`)
    .join('');
  document.getElementById('decision-list').innerHTML = (meeting.decisions.length ? meeting.decisions : ['Bez rozhodnutí.'])
    .map((point) => `<li>${escapeHtml(point)}</li>`)
    .join('');
  const list = document.getElementById('task-list');
  if (!meeting.tasks.length) {
    list.innerHTML = '<p class="empty">Zatiaľ žiadne úlohy.</p>';
    return;
  }
  list.innerHTML = meeting.tasks.map((task) => {
    const meta = [task.owner, task.deadline].filter(Boolean).join(' · ');
    return `
      <div class="task-row">
        <label>
          <input type="checkbox" data-task-id="${escapeHtml(task.id)}" ${task.done ? 'checked' : ''}>
          <span class="${task.done ? 'task-done' : ''}">${escapeHtml(task.text)}${meta ? `<br><span class="muted">${escapeHtml(meta)}</span>` : ''}</span>
        </label>
      </div>`;
  }).join('');
}

function renderMeetings() {
  const rows = loadStore();
  const list = document.getElementById('meeting-list');
  const empty = document.getElementById('meeting-empty');
  empty.hidden = rows.length !== 0;
  list.innerHTML = rows.map((row) => `
    <div class="meeting-row">
      <div>
        <strong>${escapeHtml(row.title || 'Porada')}</strong>
        <p class="muted">${escapeHtml(row.savedAt || '')}</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-line btn-small" data-open="${escapeHtml(row.id)}">Otvoriť</button>
        <button type="button" class="btn btn-line btn-small" data-delete="${escapeHtml(row.id)}">Zmazať</button>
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
  transcriptInput.value = meeting.transcript || '';
  if (meeting.summary.length || meeting.decisions.length || meeting.tasks.length || meeting.transcript) renderResult();
  else result.hidden = true;
}

function formatTimer(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = String(Math.floor(total / 60)).padStart(2, '0');
  const seconds = String(total % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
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
    setStatus(status, 'Tento prehliadač diktovanie nepodporuje. Prepis napíš ručne.', 'error');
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
    setStatus(status, 'Diktovanie sa prerušilo. Skús to znova.', 'error');
    stopDictation();
  };
  recognition.onend = () => {
    if (recording) {
      try { recognition.start(); } catch { stopDictation(); }
    }
  };
  recording = true;
  dictateButton.textContent = 'Zastaviť diktovanie';
  startTimer();
  setStatus(status, 'Počúvam po slovensky.', 'info');
  recognition.start();
}

function boot() {
  renderMeetings();
}

dictateButton?.addEventListener('click', () => {
  if (recording) {
    stopDictation();
    setStatus(status, 'Diktovanie je zastavené.', 'ok');
    return;
  }
  startDictation();
});

document.getElementById('process-notes')?.addEventListener('click', () => {
  const transcript = transcriptInput.value.trim();
  if (!transcript) {
    setStatus(status, 'Najprv vlož alebo nadiktuj prepis.', 'error');
    return;
  }
  const extracted = processTranscript(transcript);
  meeting = {
    ...meeting,
    id: meeting.id || crypto.randomUUID(),
    title: titleInput.value.trim(),
    transcript,
    ...extracted,
  };
  renderResult();
  setStatus(status, 'Zápis je spracovaný.', 'ok');
});

document.getElementById('task-list')?.addEventListener('change', (event) => {
  const box = event.target.closest('input[data-task-id]');
  if (!box) return;
  meeting.tasks = meeting.tasks.map((task) => (task.id === box.dataset.taskId ? { ...task, done: box.checked } : task));
  renderResult();
});

document.getElementById('task-form')?.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = document.getElementById('task-text').value.trim();
  if (!text) {
    setStatus(status, 'Napíš text úlohy.', 'error');
    return;
  }
  meeting.tasks.push({
    id: crypto.randomUUID(),
    text,
    owner: document.getElementById('task-owner').value.trim(),
    deadline: document.getElementById('task-deadline').value.trim(),
    done: false,
  });
  document.getElementById('task-form').reset();
  renderResult();
});

document.getElementById('save-meeting')?.addEventListener('click', () => {
  meeting.title = titleInput.value.trim() || 'Porada';
  meeting.transcript = transcriptInput.value.trim();
  meeting.id = meeting.id || crypto.randomUUID();
  meeting.savedAt = new Intl.DateTimeFormat('sk-SK', { dateStyle: 'short', timeStyle: 'short' }).format(new Date());
  const rows = loadStore().filter((row) => row.id !== meeting.id);
  rows.unshift(meeting);
  saveStore(rows);
  renderMeetings();
  setStatus(status, 'Porada je uložená v tomto prehliadači.', 'ok');
});

document.getElementById('copy-md')?.addEventListener('click', async () => {
  meeting.title = titleInput.value.trim() || meeting.title;
  meeting.transcript = transcriptInput.value.trim();
  try {
    await navigator.clipboard.writeText(markdownOf(meeting));
    setStatus(status, 'Markdown je skopírovaný.', 'ok');
  } catch {
    setStatus(status, 'Kopírovanie sa nepodarilo.', 'error');
  }
});

document.getElementById('download-md')?.addEventListener('click', () => {
  meeting.title = titleInput.value.trim() || meeting.title || 'porada';
  meeting.transcript = transcriptInput.value.trim();
  const blob = new Blob([markdownOf(meeting)], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${meeting.title.replace(/[^\wáäčďéíĺľňóôŕšťúýžÁÄČĎÉÍĹĽŇÓÔŔŠŤÚÝŽ-]+/g, '-').replace(/^-|-$/g, '') || 'porada'}.md`;
  link.click();
  URL.revokeObjectURL(url);
});

document.getElementById('meeting-list')?.addEventListener('click', (event) => {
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

startPrivateApp({
  title: 'AI zapisovač porád pre malé firmy',
  onSignedIn: boot,
  onSignedOut: () => {
    stopDictation();
    fillForm(emptyMeeting());
    document.getElementById('meeting-list')?.replaceChildren();
  },
});
