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

export function formatPercent(fraction) {
  return `${Math.round(clamp(Number(fraction) || 0, 0, 1) * 100)} %`;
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

export function compactAxis(value, money) {
  const n = Number(value) || 0;
  const abs = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  let body;
  if (abs >= 1_000_000) {
    body = `${(abs / 1_000_000).toLocaleString('sk-SK', { maximumFractionDigits: 1 })} mil.`;
  } else if (abs >= 1000) {
    body = `${(abs / 1000).toLocaleString('sk-SK', { maximumFractionDigits: abs >= 10_000 ? 0 : 1 })} tis.`;
  } else {
    body = Math.round(abs).toLocaleString('sk-SK');
  }
  return money ? `${sign}${body} €` : `${sign}${body}`;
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

const SAMPLE_COUNT = 48;

export function projectScenario(input) {
  const budget = clamp(input.budgetEur, 0, 50_000);
  const horizon = clamp(Math.round(input.horizonMonths), 1, 60);
  const risk = clamp(input.riskLevel, 0, 100);
  const wind = clamp(input.externalFactor, 0, 100);
  const riskN = risk / 100;
  const windN = wind / 100;
  const budgetLift = Math.sqrt(budget / 50_000);
  const timeLift = 1 - Math.exp(-horizon / 16);
  let success = 0.22
    + 0.26 * budgetLift
    + 0.20 * timeLift
    + 0.30 * windN
    - 0.24 * riskN
    - 0.10 * riskN * (1 - windN);
  if (horizon < 4) success -= 0.06 * riskN;
  success = clamp(success, 0.06, 0.93);

  const drift = 0.008 + 0.028 * windN + 0.012 * budgetLift;
  const vol = 0.006 + 0.05 * riskN;
  const rates = {
    optimistic: drift + vol * 1.35,
    realistic: drift - vol * 0.05 + 0.004 * windN,
    conservative: drift - vol * 1.05,
  };
  const seed = budget > 0 ? budget : 1000;
  const samples = {};
  for (const key of ['optimistic', 'realistic', 'conservative']) {
    const series = [];
    for (let i = 0; i < SAMPLE_COUNT; i += 1) {
      const month = (horizon * i) / (SAMPLE_COUNT - 1);
      series.push(seed * Math.exp(rates[key] * month));
    }
    samples[key] = series;
  }

  const realisticEnd = samples.realistic[SAMPLE_COUNT - 1];
  const multiple = realisticEnd / seed;
  let milestone = 'Škálovanie';
  if (multiple < 0.85) milestone = 'Útlm a prehodnotenie';
  else if (multiple < 1.25) milestone = 'Prototyp a prvé overenie';
  else if (multiple < 2.2) milestone = 'Prvé príjmy';
  else if (multiple < 5) milestone = 'Stabilný produkt';

  let riskProfile = 'Agresívny';
  if (riskN < 0.28 && windN >= 0.6) riskProfile = 'Pokojný, s vetrom v chrbte';
  else if (riskN < 0.35) riskProfile = 'Konzervatívny';
  else if (riskN < 0.62) riskProfile = 'Vyvážený';
  else if (riskN < 0.82) riskProfile = 'Ofenzívny';

  return {
    budget,
    horizon,
    risk,
    wind,
    successProbability: success,
    milestone,
    riskProfile,
    nominalReturnEur: budget > 0 ? Math.round(realisticEnd - budget) : null,
    multiple,
    seedIsBudget: budget > 0,
    samples,
  };
}

export function formatReturn(model) {
  if (model.nominalReturnEur == null) return model.milestone;
  const amount = formatEur(Math.abs(model.nominalReturnEur));
  const signed = model.nominalReturnEur > 0 ? `+${amount}` : model.nominalReturnEur < 0 ? `−${amount}` : amount;
  return `${signed} · ${model.milestone}`;
}

export function chartCaption(model) {
  return model.seedIsBudget
    ? 'Krivky sú ilustrácia. Štart je vložený rozpočet.'
    : 'Bez rozpočtu ide o index potenciálu. Štart je 1 000.';
}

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
