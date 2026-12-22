import { compactAxis, monthsLabel } from '/assets/format.js';

const COLORS = {
  optimistic: '#f4fdff',
  realistic: '#9aefff',
  conservative: '#8b97a8',
};

function line(samples, color, width, x, y) {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const d = samples.map((value, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
  path.setAttribute('d', d);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', color);
  path.setAttribute('stroke-width', String(width));
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  return path;
}

export function drawChart(svg, samples, model) {
  const host = svg.parentElement;
  const width = Math.max(280, Math.round(host?.clientWidth || 0));
  if (!host || !width || !samples?.realistic?.length) return;

  const height = width >= 720 ? 320 : 236;
  const pad = { l: 78, r: 14, t: 16, b: 32 };
  const values = [...samples.optimistic, ...samples.realistic, ...samples.conservative];
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (!(max > min)) {
    min -= 1;
    max += 1;
  }
  const slack = (max - min) * 0.12;
  min -= slack;
  max += slack;

  const last = samples.realistic.length - 1;
  const x = (index) => pad.l + (index / last) * (width - pad.l - pad.r);
  const y = (value) => pad.t + (1 - (value - min) / (max - min)) * (height - pad.t - pad.b);

  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Trajektórie na ${monthsLabel(model.horizon)}. Optimistický, realistický a konzervatívny odhad.`);
  svg.replaceChildren();

  const grid = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  for (let tick = 0; tick < 4; tick += 1) {
    const value = min + ((max - min) * tick) / 3;
    const yy = y(value);
    const rule = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    rule.setAttribute('x1', String(pad.l));
    rule.setAttribute('x2', String(width - pad.r));
    rule.setAttribute('y1', yy.toFixed(1));
    rule.setAttribute('y2', yy.toFixed(1));
    rule.setAttribute('stroke', 'rgba(255,255,255,0.1)');
    rule.setAttribute('stroke-width', '1');
    grid.appendChild(rule);

    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', String(pad.l - 8));
    label.setAttribute('y', (yy + 4).toFixed(1));
    label.setAttribute('text-anchor', 'end');
    label.setAttribute('fill', '#a9b4c4');
    label.setAttribute('font-size', '11');
    label.textContent = compactAxis(value, model.seedIsBudget);
    grid.appendChild(label);
  }
  svg.appendChild(grid);
  svg.appendChild(line(samples.conservative, COLORS.conservative, 1.75, x, y));
  svg.appendChild(line(samples.optimistic, COLORS.optimistic, 1.75, x, y));
  svg.appendChild(line(samples.realistic, COLORS.realistic, 2.5, x, y));

  const labels = [
    { t: 0, text: '0', anchor: 'start' },
    { t: 0.5, text: monthsLabel(Math.round(model.horizon / 2)).replace('mesiacov', 'mes.').replace('mesiace', 'mes.').replace('mesiac', 'mes.'), anchor: 'middle' },
    { t: 1, text: monthsLabel(model.horizon).replace('mesiacov', 'mes.').replace('mesiace', 'mes.').replace('mesiac', 'mes.'), anchor: 'end' },
  ];
  const seen = new Set();
  for (const item of labels) {
    if (seen.has(item.text)) continue;
    seen.add(item.text);
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', x(Math.round(item.t * last)).toFixed(1));
    text.setAttribute('y', String(height - 8));
    text.setAttribute('text-anchor', item.anchor);
    text.setAttribute('fill', '#a9b4c4');
    text.setAttribute('font-size', '11');
    text.textContent = item.text;
    svg.appendChild(text);
  }
}
