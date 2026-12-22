export function clamp(value, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, number));
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeUrl(value) {
  if (!value) return '';
  try {
    const origin = typeof window === 'undefined' ? 'https://example.com' : window.location.origin;
    const url = new URL(String(value), origin);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
  } catch {
    return '';
  }
  return '';
}

export function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function skCount(value, forms) {
  const n = Math.abs(Math.round(Number(value) || 0));
  if (n === 1) return forms[0];
  if (n >= 2 && n <= 4) return forms[1];
  return forms[2];
}

export function monthsLabel(value) {
  const n = Math.round(Number(value) || 0);
  if (n === 1) return '1 mesiac';
  if (n >= 2 && n <= 4) return `${n} mesiace`;
  return `${n} mesiacov`;
}

export function formatEur(value) {
  return new Intl.NumberFormat('sk-SK', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(Number(value) || 0));
}

const REJECTED_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function rejectedExpiresAt(item) {
  const base = Date.parse(item?.decided_at || item?.created_at || '');
  if (!Number.isFinite(base)) return 0;
  return base + REJECTED_TTL_MS;
}

export function rejectedCountdown(item, now = Date.now()) {
  const remaining = rejectedExpiresAt(item) - now;
  if (remaining < 60 * 60 * 1000) return 'Zmizne čoskoro';
  const totalMinutes = Math.floor(remaining / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days >= 1) return `Zmizne o ${days}d ${hours}h`;
  return `Zmizne o ${hours}h ${minutes}m`;
}

export function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('sk-SK', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  }).format(date);
}

export const STATUS_LABEL = {
  planning: 'Plánovanie',
  building: 'Stavba',
  testing: 'Testovanie',
  live: 'Online',
  paused: 'Pozastavené',
};

export const DECISION_LABEL = {
  pending: 'Čaká',
  approved: 'Prijaté',
  rejected: 'Odmietnuté',
};

export function setStatus(node, message, kind) {
  if (!node) return;
  node.textContent = message || '';
  node.className = kind ? `status is-${kind}` : 'status';
}

export function humanError(error) {
  const text = typeof error === 'string'
    ? error
    : `${error?.message || ''} ${error?.code || ''} ${error?.details || ''}`;
  const msg = text.toLowerCase();
  if (msg.includes('invalid login') || msg.includes('invalid credentials') || msg.includes('invalid_credentials')) {
    return 'Nesprávny e-mail alebo heslo.';
  }
  if (msg.includes('email not confirmed') || msg.includes('email_not_confirmed')) {
    return 'E-mail ešte nie je potvrdený. Otvor odkaz v schránke.';
  }
  if (msg.includes('already registered') || msg.includes('already been registered') || msg.includes('user already')) {
    return 'Tento e-mail už má účet. Prihlás sa.';
  }
  if (msg.includes('password') && (msg.includes('short') || msg.includes('least') || msg.includes('weak') || msg.includes('6'))) {
    return 'Heslo musí mať aspoň 6 znakov.';
  }
  if (msg.includes('rate') || msg.includes('too many')) {
    return 'Príliš veľa pokusov. Skús to o chvíľu.';
  }
  if (msg.includes('permission') || msg.includes('42501') || msg.includes('row-level') || msg.includes('row level')) {
    return 'Tento účet k dátam nemá prístup.';
  }
  if (msg.includes('jwt expired') || msg.includes('invalid jwt') || (msg.includes('session') && msg.includes('expired'))) {
    return 'Relácia vypršala. Prihlás sa znova.';
  }
  if (msg.includes('failed to fetch') || msg.includes('network') || msg.includes('load failed')) {
    return 'Sieť neodpovedá. Skontroluj pripojenie.';
  }
  return 'Niečo sa nepodarilo. Skús to znova.';
}

export function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}
