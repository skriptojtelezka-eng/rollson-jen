'use strict';
/* Jenca Studio local UI. All API calls go through the local backend (/api/jenca/*), which adds the key. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
function applyTheme() { let t = "light"; try { t = JSON.parse(localStorage.getItem("jenca.theme")) || "light"; } catch {} document.documentElement.dataset.theme = t; }
applyTheme();
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };
const settings = () => ({ key: LS.get('jenca.key', ''), poll: LS.get('jenca.poll', 4), archive: LS.get('jenca.archive', true), cpd: +LS.get('jenca.cpd', 25000) || 25000 });

/* ---------- money: dollars primary, credits secondary ---------- */
function fmtUsd(n) {
  if (n == null || !isFinite(n)) return '—';
  if (n === 0) return '$0';
  const a = Math.abs(n);
  let str;
  if (a >= 1) str = a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  else { str = a.toPrecision(4); if (str.includes('e')) str = a.toFixed(12); str = str.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, ''); }
  return (n < 0 ? '-' : '') + '$' + str;
}
const usdOf = (cr) => cr / settings().cpd;
const crTxt = (cr) => (+cr).toLocaleString('ru') + ' кр.';
const priceTxt = (cr, prefix = '') => (cr == null || cr === '' || !isFinite(+cr) ? 'цена ?' : `${prefix}${fmtUsd(usdOf(+cr))} (${crTxt(+cr)})`);
function pval(cr, prefix = '') {
  const bad = cr == null || cr === '' || !isFinite(+cr);
  return bad ? h('span', { class: 'pval unknown' }, 'цена ?') : h('span', { class: 'pval' }, prefix + fmtUsd(usdOf(+cr)), h('span', { class: 'cr' }, '(' + crTxt(+cr) + ')'));
}

/* ---------- parse model option labels: "Name · id8 · от 45 кр." ---------- */
const PRICE_RE = /(\d+(?:[.,]\d+)?) кр\./;
function parseOptLabel(t) {
  t = (t || '').trim(); let price = null, unit = '';
  const m = t.match(PRICE_RE);
  if (m) { price = +m[1].replace(',', '.'); const rest = t.slice(m.index + m[0].length).trim(); unit = rest.startsWith('/1000') ? '/1000 симв.' : ''; }
  let name = t.replace(/\s*·\s*(?:от\s*)?(?:\d+(?:[.,]\d+)? кр\.[^·]*|цена \?)\s*$/, '').trim();
  let id = ''; const im = name.match(/\s·\s([0-9a-f]{8})$/); if (im) { id = im[1]; name = name.slice(0, im.index).trim(); }
  const from = /·\s*от\s*\d/.test(t) || /^от\s*\d/.test(t.slice(t.lastIndexOf('·') + 1).trim());
  return { name, id, price, unit, from };
}

/* ---------- monochrome line icons ---------- */
const ICONS = {
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/><path d="M9 7V4h6v3"/>',
  save: '<path d="M19 21H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h11l4 4v12a1 1 0 0 1-1 1z"/><path d="M8 21v-7h8v7"/><path d="M8 4v4h6"/>',
  upload: '<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M5 3h14"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
};
function ic(name) { const t = document.createElement('template'); t.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`; return t.content.firstChild; }


function toast(msg, err) {
  const t = h('div', { class: 'toast' + (err ? ' err' : '') }, h('span', {}, msg));
  $('#toasts').append(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 220); }, err ? 9000 : 4000);
}

const put = (p, ...k) => { k.flat().forEach((x) => { if (x != null && x !== false) p.append(x); }); return p; };
/* ---------- API ---------- */
class ApiError extends Error { constructor(msg, status, data) { super(msg); this.status = status; this.data = data; } }
const HINTS = {
  401: 'Ключ API отсутствует, неверен или отозван. Проверьте его в настройках.',
  402: 'Недостаточно кредитов на балансе.',
  403: 'Доступ аккаунта ограничен.',
  409: 'Цена изменилась или модель на обслуживании — запросите цену заново.',
  429: 'Превышен лимит запросов (или сервис занят). Подождите и повторите.',
  502: 'Сервис генерации сейчас недоступен или вернул ошибку.',
  503: 'Сервис временно недоступен.',
};
/* Tunnel interstitials (ngrok free "Visit Site" page, Pinggy debug page) answer with HTTP 200 + HTML instead of JSON.
   Sending this header makes ngrok skip that page. It is harmless on localhost. */
const TUNNEL_HEADERS = { 'ngrok-skip-browser-warning': '1' };
const looksHtml = (t) => /^\s*(<!doctype\s+html|<html[\s>])/i.test(t || '');
async function api(path, { method = 'GET', body, form, retries } = {}) {
  const headers = { ...TUNNEL_HEADERS };
  const k = settings().key; if (k) headers['X-Jenca-Key'] = k;
  let payload;
  if (form) payload = form; else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  // retry only safe reads (GET) — never re-send a generation request
  const idempotent = method === 'GET' || /estimate|quote/.test(path);
  const maxTries = retries ?? (idempotent ? 3 : 1);
  let r, text = '';
  for (let attempt = 1; attempt <= maxTries; attempt++) {
    try { r = await fetch('/api/jenca' + path, { method, headers, body: payload, cache: 'no-store' }); text = await r.text(); }
    catch (e) {
      if (attempt < maxTries) { await new Promise((r) => setTimeout(r, 700 * attempt)); continue; }
      throw new ApiError('Нет связи с сервером сайта. Проверьте интернет и обновите страницу.', 0);
    }
    // interstitial / HTML where JSON was expected → retry GET, then explain
    if (looksHtml(text) && attempt < maxTries) { await new Promise((r) => setTimeout(r, 700 * attempt)); continue; }
    break;
  }
  if (looksHtml(text)) {
    const tunnel = /ngrok|pinggy/i.test(text) || /ngrok|pinggy/i.test(location.hostname);
    throw new ApiError(tunnel
      ? 'Туннель (ngrok) вернул свою страницу-предупреждение вместо данных. Обновите страницу; если повторяется — откройте сайт заново и нажмите «Visit Site».'
      : 'Сервер вернул HTML-страницу вместо данных. Обновите страницу.', r.status);
  }
  let data; try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text.slice(0, 200) }; }
  if (!r.ok) {
    const ra = r.headers.get('retry-after');
    const detail = data.error || data.message || data.raw || 'ошибка';
    let m = typeof detail === 'string' ? detail : JSON.stringify(detail);
    if (HINTS[r.status]) m += '. ' + HINTS[r.status];
    else m = `Ошибка ${r.status}: ${m}`;
    if (ra) m += ` Повторите через ${ra} сек.`;
    throw new ApiError(m, r.status, data);
  }
  return data;
}
let LAST_WALLET = null;
function countUp(el, from, to) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t0 = performance.now(), dur = 600;
  const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmtUsd(usdOf(Math.round(from + (to - from) * e))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
async function refreshBalance() {
  try { const w = (await api('/v1/wallet')).wallet; const av = Math.round(w.available); $('#balance').innerHTML = ''; $('#balance').append(h('i', { class: 'coin' }, '◈'), h('span', { class: 'bal-usd' }, fmtUsd(usdOf(av))), document.createTextNode(' '), h('span', { class: 'cr' }, '(' + crTxt(av) + ')'));
    if (LAST_WALLET != null && LAST_WALLET !== av) countUp($('#balance .bal-usd'), LAST_WALLET, av);
    if (LAST_WALLET != null && LAST_WALLET !== av) { const b = $('#balance'); b.classList.remove('bal-bump'); void b.offsetWidth; b.classList.add('bal-bump'); }
    LAST_WALLET = av; $('#balance').title = `Баланс: ${w.balance}, в резерве: ${w.reserved}`; }
  catch (e) { $('#balance').textContent = 'нет ключа?'; $('#balance').title = e.message; }
}

/* ---------- archive & outputs ---------- */
const absUrl = (u) => (/^https?:/.test(u) ? u : u);
async function archive(url, kind, meta) {
  if (!settings().archive) return { url, file: url, remote: true, kind, meta };
  const k = settings().key;
  const r = await fetch('/api/archive', { method: 'POST', headers: { ...TUNNEL_HEADERS, 'Content-Type': 'application/json', ...(k ? { 'X-Jenca-Key': k } : {}) }, body: JSON.stringify({ url, kind, meta }) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || 'archive failed');
  return d;
}
const extOf = (u) => (u.split('?')[0].match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
function renderOutput(item, onDelete) {
  const u = item.url, e = extOf(item.file || u); const box = h('div', { class: 'out' });
  if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(e) || item.kind === 'image') box.append(h('img', { src: u, loading: 'lazy', onclick: () => lightbox(u) }));
  else if (['mp4', 'webm', 'mov'].includes(e) || item.kind === 'video') box.append(h('video', { src: u, controls: true, preload: 'metadata' }));
  else if (['mp3', 'wav', 'ogg', 'm4a'].includes(e) || item.kind === 'audio' || item.kind === 'music') box.append(h('audio', { src: u, controls: true }));
  else if (['txt', 'srt', 'json'].includes(e)) { const pre = h('pre', {}, '…'); box.append(pre); fetch(u).then((r) => r.text()).then((t) => (pre.textContent = t)); }
  else box.append(h('pre', {}, u));
  const promptTxt = item.meta?.prompt || item.meta?.text || (typeof item.meta?.inputs?.prompt === 'string' ? item.meta.inputs.prompt : '');
  const bar = h('div', { class: 'o-bar' });
  const acts = h('div', { class: 'o-acts' });
  acts.append(h('a', { href: u, download: item.file || '', target: '_blank', class: 'ghost small', title: 'Скачать' }, ic('download')));
  acts.append(h('button', { class: 'ghost small', title: 'Открыть оригинал в новой вкладке', onclick: () => window.open(u, '_blank') }, ic('external')));
  if (promptTxt) acts.append(h('button', { class: 'ghost small', title: 'Скопировать промпт', onclick: () => { navigator.clipboard?.writeText(promptTxt); toast('Промпт скопирован'); } }, ic('copy')));
  bar.append(acts);
  if (onDelete) acts.append(h('button', { class: 'ghost small', title: 'Удалить', onclick: onDelete }, ic('trash')));
  if (item.created) bar.append(h('span', { class: 'muted' }, new Date(item.created).toLocaleDateString('ru')));
  box.append(bar); return box;
}
function lightbox(src) {
  const l = h('div', { class: 'lightbox', onclick: () => { l.classList.add('closing'); setTimeout(() => l.remove(), 180); } }, h('img', { src }),
    h('div', { class: 'lb-bar', onclick: (e) => e.stopPropagation() }, h('a', { href: src, download: '', target: '_blank' }, ic('download'), 'Скачать'), h('button', { class: 'ghost', onclick: () => l.remove() }, 'Закрыть')));
  document.body.append(l);
}

/* ---------- tasks panel ---------- */

/* ---------- generate button states: loading / success / error ---------- */
async function btnRun(btn, fn) {
  if (btn.classList.contains('loading')) return;
  btn.classList.add('loading'); btn.disabled = true;
  let ok = true;
  try { await fn(); } catch (e) { ok = false; throw e; }
  finally {
    btn.classList.remove('loading'); btn.disabled = false;
    btn.classList.add(ok ? 'flash-ok' : 'flash-err'); setTimeout(() => btn.classList.remove('flash-ok', 'flash-err'), 700);
  }
}

/* ---------- dev-only mock (?mock=1) — never calls Jenca, spends nothing ---------- */
let mockN = 0;
async function mockCall(kind, task) {
  mockN++;
  const fail = new URLSearchParams(location.search).get('mock') === 'fail' || (mockN % 3 === 0);
  await sleep(900);
  task?.set({ status: 'queued', sub: 'задача mock · перед вами в очереди: 2' });
  if (kind === 'image') {
    await sleep(1200); task?.set({ sub: 'задача mock · перед вами в очереди: 1' });
    await sleep(1400); task?.set({ status: 'running', sub: 'задача mock' });
    await sleep(4500);
    if (fail) throw new Error('Тестовая ошибка (mock): сервис генерации вернул ошибку. Кредиты не списаны.');
    return { images: ['/outputs/mxguf59cfdca2b.jpg'], cost: 0 };
  }
  return { jobId: 'mock-' + mockN, cost: 0, _mockFail: fail };
}
async function mockPoll(task, fail) {
  task.set({ status: 'queued', sub: 'задача mock · перед вами в очереди: 2' });
  await sleep(2500); task.set({ sub: 'задача mock · перед вами в очереди: 1' });
  await sleep(2000); task.set({ status: 'running', progress: 20, sub: 'задача mock' });
  for (const p of [40, 60, 80]) { await sleep(1500); if (fail && p === 60) throw new Error('Тестовая ошибка (mock): генерация прервана.'); task.set({ progress: p }); }
  await sleep(1200);
  return { status: 'completed', outputs: ['/outputs/mxguf59cfdca2b.jpg'] };
}
const MOCK = new URLSearchParams(location.search).has('mock');
const ASPECT_CSS = (a) => { const m = /^([\d.]+):([\d.]+)$/.exec(a || ''); return m ? `${m[1]} / ${m[2]}` : '1 / 1'; };
const fmtTime = (ms) => { const t = Math.max(0, Math.round(ms / 1000)); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
const STEPS = [['pending', 'Отправка'], ['queued', 'В очереди'], ['running', 'Генерация'], ['completed', 'Готово']];
const STATUS_LABEL = { pending: 'Отправка', queued: 'В очереди', running: 'Генерация', completed: 'Готово', failed: 'Ошибка', cancelled: 'Отменено' };

/* browser tab title + favicon progress */
const BASE_TITLE = document.title;
const favBase = document.querySelector('link[rel=icon]')?.href;
let activeJobs = 0;
function tabProgress(frac) {
  document.title = frac == null ? BASE_TITLE : `(${Math.round(frac * 100)}%) ${BASE_TITLE}`;
  const link = document.querySelector('link[rel=icon]'); if (!link) return;
  if (frac == null) { if (favBase) link.href = favBase; return; }
  const c = 2 * Math.PI * 12;
  link.href = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1c1c1e"/><circle cx="16" cy="16" r="12" fill="none" stroke="#3a3a3e" stroke-width="4"/><circle cx="16" cy="16" r="12" fill="none" stroke="#ff7a1a" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(c * frac).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 16 16)"/></svg>`);
}
let notifyAsked = false;
function askNotify() { if (notifyAsked) return; notifyAsked = true; try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch {} }
function notifyDone(title, ok) {
  if (!document.hidden) return;
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification(ok ? 'Генерация готова' : 'Ошибка генерации', { body: title }); } catch {}
}

function addTask(title, sub, opts = {}) {
  const t0 = Date.now();
  let state = 'pending', prevActive = 'pending', realProgress = null, runStart = null, finished = false;
  const eta = (opts.eta || 25) * 1000;
  // stepper
  const steps = h('div', { class: 'steps' });
  const stepEls = STEPS.map(([k, label], i) => { const e = h('div', { class: 'step', 'data-k': k }, h('span', { class: 'dot' }), h('span', { class: 'lbl' }, label)); if (i) steps.append(h('span', { class: 'step-line' })); steps.append(e); return e; });
  const timer = h('span', { class: 'timer', 'aria-hidden': 'true' }, '00:00');
  const subEl = h('div', { class: 't-sub', role: 'status', 'aria-live': 'polite' }, sub || '');
  const bar = h('i'); const barWrap = h('div', { class: 'bar' }, bar);
  const outs = h('div', { class: 'outs' }); const errBox = h('div', { class: 'err-box', style: 'display:none' });
  const skel = h('div', { class: 'skeleton', style: `aspect-ratio:${ASPECT_CSS(opts.aspect)}` }, h('span', { class: 'shimmer' }), h('span', { class: 'skel-txt' }, 'Ожидание…'));
  const retryBtn = h('button', { class: 'ghost small', type: 'button', onclick: () => { retryRow.style.display = 'none'; opts.retry?.(); } }, 'Повторить');
  const retryRow = h('div', { class: 'retry-row', style: 'display:none' }, retryBtn);
  const el = h('div', { class: 'task busy st-pending' },
    h('div', { class: 't-head' }, h('span', { class: 't-title' }, title), timer),
    steps,
    subEl, barWrap, errBox, skel, retryRow, outs);
  const tk = $('#tasks'); tk.prepend(el); $('#tasks-empty')?.setAttribute('hidden', '');
  bumpMobCount(); showMobileResults();
  activeJobs++; tabProgress(0.02);

  const tick = setInterval(() => {
    if (finished) return;
    timer.textContent = fmtTime(Date.now() - t0);
    let p;
    if (realProgress != null && realProgress > 0) p = realProgress;
    else if (state === 'pending') p = 4;
    else if (state === 'queued') p = 8;
    else { const e = (Date.now() - (runStart || t0)) / eta; p = 10 + 85 * (1 - Math.exp(-1.6 * e)); } // eased estimate
    bar.style.width = Math.min(97, Math.max(2, p)) + '%';
    if (activeJobs > 0) tabProgress(Math.min(0.97, p / 100));
  }, 250);

  function setSteps() {
    const fail = state === 'failed' || state === 'cancelled';
    const idx = fail ? STEPS.findIndex(([k]) => k === prevActive) : STEPS.findIndex(([k]) => k === state);
    stepEls.forEach((e, i) => {
      e.classList.toggle('done', idx >= 0 && i < idx);
      e.classList.toggle('cur', i === idx && state !== 'completed');
      e.classList.toggle('fail', fail && i === idx);
      e.classList.toggle('ok', state === 'completed' && i === idx);
    });
    steps.classList.toggle('err', state === 'failed' || state === 'cancelled');
  }
  function finish(ok) {
    if (finished) return; finished = true; clearInterval(tick);
    timer.textContent = fmtTime(Date.now() - t0);
    activeJobs = Math.max(0, activeJobs - 1);
    if (activeJobs === 0) setTimeout(() => { if (activeJobs === 0) tabProgress(null); }, 1500);
    notifyDone(title, ok);
  }
  setSteps();
  const api_ = {
    el,
    set({ status, progress, sub, error }) {
      if (status && status !== state) {
        if (['pending', 'queued', 'running'].includes(state)) prevActive = state;
        state = status;
        el.className = el.className.replace(/\bst-\w+/g, '').trim() + ' st-' + status;
        el.classList.toggle('busy', ['pending', 'queued', 'running'].includes(status));
        if (status === 'running' && !runStart) runStart = Date.now();
        setSteps();
        skel.querySelector('.skel-txt').textContent = { pending: 'Отправка…', queued: 'В очереди…', running: 'Генерация…' }[status] || '';
        if (status === 'completed') { bar.style.width = '100%'; skel.remove(); el.classList.add('just-done'); finish(true); }
        if (status === 'cancelled') { skel.remove(); retryRow.style.display = opts.retry ? '' : 'none'; finish(false); }
        if (status === 'failed') { skel.remove(); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); retryRow.style.display = opts.retry ? '' : 'none'; finish(false); }
      }
      if (progress != null && progress > 0 && progress < 100) realProgress = progress;
      if (sub != null) subEl.textContent = sub;
      if (error) { errBox.style.display = ''; errBox.textContent = error; } else if (error === null || status) errBox.style.display = 'none';
    },
    async outputs(urls, kind, meta) {
      for (const u of urls) {
        if (!/^(https?:|\/)/.test(u)) { outs.append(h('div', { class: 'out' }, h('pre', {}, u))); continue; }
        try { const it = u.startsWith('/outputs/') ? { url: u, file: u.split('/').pop(), kind, meta } : await archive(u, kind, meta); const o = renderOutput(it); o.classList.add('reveal'); outs.append(o); } catch (e) { outs.append(h('div', { class: 'out' }, h('pre', {}, 'Не удалось сохранить: ' + e.message + '\n' + u))); }
      }
      if (document.body.classList.contains('hist')) histLoad();
    },
    text(t) { outs.append(h('div', { class: 'out' }, h('pre', {}, t))); },
  };
  return api_;
}
$('#clear-tasks').onclick = () => { $$('#tasks .task').forEach((t) => t.remove()); $('#tasks-empty')?.removeAttribute('hidden'); bumpMobCount(); };
function bumpMobCount() { const n = $$('#tasks .task').length; const b = $('#mob-count'); if (b) { b.textContent = n; b.hidden = !n; } }
function showMobileResults() { if (matchMedia('(max-width:760px)').matches) setMobileView('results'); }
function setMobileView(v) { document.body.classList.toggle('v-form', v === 'form'); document.body.classList.toggle('v-results', v === 'results'); $$('#mobile-switch button').forEach((b) => b.classList.toggle('active', b.dataset.view === v)); }
$('#mobile-switch').onclick = (e) => { const b = e.target.closest('button'); if (b) { setMobileView(b.dataset.view); window.scrollTo({ top: 0, behavior: 'smooth' }); } };
setMobileView('form');

async function pollJob(path, pick, task) {
  const t0 = Date.now();
  for (;;) {
    await sleep(Math.max(2, settings().poll) * 1000);
    let d;
    try { d = pick(await api(path)); } catch (e) { if (e.status === 429) { continue; } task.set({ error: e.message }); if (Date.now() - t0 > 600000) throw e; continue; }
    const q = d.queue_ahead != null ? ` · перед вами в очереди: ${d.queue_ahead}` : '';
    const st = d.status === 'processing' || d.status === 'generating' ? 'running' : d.status === 'pending' ? 'queued' : d.status;
    task.set({ status: st, progress: d.progress, sub: `задача #${d.id ?? ''}${q}`, error: null });
    if (d.status === 'completed') return d;
    if (d.status === 'cancelled' || d.status === 'canceled') { task.set({ status: 'cancelled', sub: 'задача отменена' }); throw new Error('Задача отменена.'); }
    if (d.status === 'failed') throw new Error(d.error || 'Задача завершилась ошибкой (кредиты возвращены).');
    if (Date.now() - t0 > 30 * 60000) throw new Error('Таймаут ожидания (30 мин). Проверьте задачу в истории на сайте Jenca.');
  }
}

/* ---------- presets ---------- */
function presetBar(key, getState, setState) {
  const sel = h('select'); const store = () => LS.get('jenca.presets.' + key, {});
  const fill = () => { sel.innerHTML = ''; sel.append(h('option', { value: '' }, '— пресеты —')); for (const n of Object.keys(store())) sel.append(h('option', { value: n }, n)); };
  fill();
  sel.onchange = () => { const p = store()[sel.value]; if (p) { setState(structuredClone(p)); toast('Пресет загружен: ' + sel.value); } };
  return h('div', { class: 'preset-bar' }, sel,
    h('button', { class: 'ghost', type: 'button', title: 'Сохранить текущие настройки как пресет', onclick: () => { const n = prompt('Название пресета:', sel.value || ''); if (!n) return; const s = store(); s[n] = getState(); LS.set('jenca.presets.' + key, s); fill(); sel.value = n; toast('Сохранено: ' + n); } }, ic('save')),
    h('button', { class: 'ghost', type: 'button', title: 'Удалить выбранный пресет', onclick: () => { if (!sel.value) return; const s = store(); delete s[sel.value]; LS.set('jenca.presets.' + key, s); fill(); } }, ic('trash')));
}

/* ---------- searchable model combobox (enhances a hidden <select>) ---------- */
function modelCombo(sel, { icon = '', placeholder = 'Поиск модели…' } = {}) {
  sel.hidden = true; sel.style.display = 'none';
  const btn = h('button', { type: 'button', class: 'combo-btn', 'aria-haspopup': 'listbox' });
  const pop = h('div', { class: 'combo-pop', hidden: true });
  const search = h('input', { placeholder, autocomplete: 'off' });
  const list = h('div', { class: 'combo-list', role: 'listbox' });
  const foot = h('div', { class: 'combo-foot' });
  pop.append(h('div', { class: 'combo-search' }, search), list, foot);
  const syncSkel = () => btn.classList.toggle('is-skel', !sel.options.length);
  new MutationObserver(syncSkel).observe(sel, { childList: true }); syncSkel();
  const box = h('div', { class: 'combo' }, btn, pop);
  sel.after(box);
  let act = -1, shown = [];
  const options = () => [...sel.options].filter((o) => o.value);
  const info = (o) => parseOptLabel(o.textContent);
  function drawBtn() {
    const o = sel.selectedOptions[0]; btn.innerHTML = '';
    if (!o || !o.value) { btn.append(h('span', { class: 'mt' }, h('div', { class: 'mn muted' }, 'Выберите модель')), h('span', { class: 'caret' }, ic('chevron'))); return; }
    const i = info(o);
    btn.append(h('span', { class: 'mt' }, h('div', { class: 'mn', title: i.name }, i.name), h('div', { class: 'ms' }, i.id ? 'ID ' + i.id : '')), pval(i.price, i.from ? 'от ' : ''), h('span', { class: 'caret' }, ic('chevron')));
    const pv = btn.querySelector('.pval'); if (pv && i.unit && i.price != null) pv.append(h('span', { class: 'cr' }, i.unit));
  }
  function drawList() {
    const q = search.value.trim().toLowerCase(); const all = options();
    shown = all.filter((o) => !q || o.textContent.toLowerCase().includes(q) || o.value.toLowerCase().includes(q));
    list.innerHTML = ''; act = shown.findIndex((o) => o.value === sel.value);
    shown.slice(0, 400).forEach((o, idx) => {
      const i = info(o);
      const row = h('div', { class: 'combo-opt' + (o.value === sel.value ? ' sel' : '') + (idx === act ? ' act' : ''), role: 'option', onclick: () => pick(o) },
        h('span', { class: 'n', title: i.name }, i.name, i.id ? h('span', { class: 'id' }, i.id) : null), pval(i.price, i.from ? 'от ' : ''));
      const pv = row.querySelector('.pval'); if (pv && i.unit && i.price != null) pv.append(h('span', { class: 'cr' }, i.unit));
      list.append(row);
    });
    if (!shown.length) list.append(h('div', { class: 'combo-empty' }, 'Ничего не найдено'));
    foot.innerHTML = ''; foot.append(h('span', {}, `Моделей: ${shown.length}${shown.length > 400 ? ' (показано 400)' : ''}`));
  }
  function pick(o) { if (sel.value !== o.value || true) { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); } close(); }
  function open() { box.classList.add('open'); pop.hidden = false; search.value = ''; drawList(); setTimeout(() => { if (!matchMedia('(pointer:coarse)').matches) search.focus(); list.querySelector('.sel')?.scrollIntoView({ block: 'center' }); }, 20); }
  function close() { if (pop.hidden) return; box.classList.remove('open'); pop.classList.add('closing'); setTimeout(() => { pop.hidden = true; pop.classList.remove('closing'); }, 140); }
  btn.onclick = () => (pop.hidden ? open() : close());
  search.oninput = drawList;
  search.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = Math.max(0, Math.min(shown.length - 1, act + (e.key === 'ArrowDown' ? 1 : -1))); [...list.children].forEach((c, i) => c.classList.toggle('act', i === act)); list.children[act]?.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); if (shown[act]) pick(shown[act]); }
    else if (e.key === 'Escape') { e.stopPropagation(); close(); btn.focus(); }
  };
  document.addEventListener('mousedown', (e) => { if (!box.contains(e.target)) close(); });
  new MutationObserver(() => { drawBtn(); if (!pop.hidden) drawList(); }).observe(sel, { childList: true, subtree: true, characterData: true, attributes: true });
  sel.addEventListener('change', drawBtn);
  drawBtn();
  return { box, refresh: () => { drawBtn(); } };
}

/* ---------- chips mirroring a <select> (aspect ratio / resolution / duration / mode) ---------- */
function chipsFor(sel, { shape = false } = {}) {
  const box = h('div', { class: 'chips' + (shape ? '' : ' plain') });
  const lab = sel.previousElementSibling && sel.previousElementSibling.tagName === 'LABEL' ? sel.previousElementSibling : null;
  const wrap = h('div'); (lab || sel).before(wrap); if (lab) wrap.append(lab); wrap.append(box);
  sel.hidden = true; sel.style.display = 'none';
  const draw = () => {
    box.innerHTML = ''; const opts = [...sel.options].filter((o) => o.value !== '' || o.textContent);
    wrap.style.display = sel.disabled || !opts.length ? 'none' : '';
    for (const o of opts) {
      const c = h('button', { type: 'button', class: 'chip' + (o.value === sel.value ? ' active' : ''), onclick: () => { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); draw(); } });
      if (shape) {
        const m = o.value.match(/^([\d.]+):([\d.]+)$/); let w = 24, hh = 24;
        if (m) { const r = +m[1] / +m[2]; if (r >= 1) hh = Math.max(8, 24 / r); else w = Math.max(8, 24 * r); }
        c.append(h('span', { class: 'shape', style: `width:${w}px;height:${hh}px` }));
      }
      c.append(h('span', {}, o.textContent || o.value));
      box.append(c);
    }
  };
  new MutationObserver(draw).observe(sel, { childList: true, subtree: true, attributes: true });
  sel.addEventListener('change', draw); draw();
  return box;
}

/* ---------- reference images widget ---------- */
function refsWidget({ label, accept = 'image/*', canUpload = true, multiple = true, max = 99, hint }) {
  let list = [];
  const wrap = h('div'); const refs = h('div', { class: 'refs' });
  const draw = () => { refs.innerHTML = ''; list.forEach((u, i) => refs.append(h('div', { class: 'ref', title: u }, /\.(mp4|webm|mov)(\?|$)/i.test(u) ? ic('film') : h('img', { src: u, onerror: (e) => { e.target.replaceWith(ic('link')); } }), h('b', { title: 'Убрать', onclick: () => { list.splice(i, 1); draw(); } }, '×')))); };
  const add = (u) => { u = u.trim(); if (!u) return; if (!multiple) list = []; if (list.length >= max) return toast('Максимум: ' + max, true); list.push(u); draw(); };
  const urlIn = h('input', { placeholder: 'или вставьте https-ссылку и Enter', onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); add(urlIn.value); urlIn.value = ''; } } });
  const uploadFiles = async (files) => {
    for (const f of files) { try { const fd = new FormData(); fd.append('file', f); const r = await api('/v1/media/upload', { method: 'POST', form: fd }); add(r.url); toast('Файл загружен'); } catch (e) { toast('Загрузка не удалась: ' + e.message, true); } }
  };
  const file = h('input', { type: 'file', accept, multiple, style: 'display:none', onchange: async () => { await uploadFiles([...file.files]); file.value = ''; } });
  const upBtn = canUpload ? h('button', { class: 'ghost', type: 'button', onclick: () => file.click() }, ic('upload'), 'Загрузить') : null;
  const drop = h('div', { class: 'drop' }, h('div', { class: 'drop-row' }, urlIn, upBtn), file, canUpload ? h('div', { class: 'drop-hint' }, 'Перетащите ' + (accept.startsWith('image') ? 'изображение' : 'файл') + ' сюда') : null, refs);
  if (canUpload) {
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', (e) => { const fs = [...(e.dataTransfer?.files || [])]; if (fs.length) uploadFiles(fs); else { const u = e.dataTransfer?.getData('text/uri-list'); if (u) add(u); } });
  }
  put(wrap, label ? h('label', {}, label) : null, drop);
  if (hint) wrap.append(h('div', { class: 'hint' }, hint));
  return { el: wrap, get: () => [...list], set: (v) => { list = [...(v || [])]; draw(); } };
}

/* ---------- standard image/video panel ---------- */
let STD_MODELS = [], PRICING = null, PRICINGALL = null;
function minPrice(id) { const pm = (PRICING || []).find((m) => m.id === id); if (!pm) return null; let mn = null; for (const md of pm.modes || []) for (const r of md.rows || []) for (const p of r.prices || []) if (typeof p === 'number' && (mn == null || p < mn)) mn = p; return mn; }
function stdPanel(kind) {
  const root = $('#tab-' + kind); const isVideo = kind === 'video';
  const card = h('div', { class: 'card' }); root.append(card);
  const f = {};
  f.model = h('select'); f.mode = h('select'); f.aspect = h('select'); f.res = h('select'); f.dur = h('select'); f.quality = h('select', {}, ...['', 'auto', 'low', 'medium'].map((v) => h('option', { value: v }, v || 'по умолчанию')));
  f.count = h('input', { type: 'number', min: 1, max: 8, value: 1 });
  f.prompt = h('textarea', { placeholder: isVideo ? 'Опишите видео…' : 'Опишите изображение…' });
  f.extra = h('textarea', { placeholder: '{"seed": 42}', style: 'min-height:60px;font-family:monospace' });
  f.refs = refsWidget({ label: isVideo ? 'Референс-изображения (i2v/r2v/startend: первый кадр, затем последний)' : 'Референс-изображения (i2i)', max: 12 });
  f.vrefs = isVideo ? refsWidget({ label: 'Референс-видео (для motion: публичный https MP4 до 20МБ)', canUpload: false, multiple: true, max: 1 }) : null;
  const price = h('span', { class: 'price' }); const go = h('button', { class: 'primary' }, isVideo ? 'Сгенерировать видео' : 'Сгенерировать');
  const cur = () => STD_MODELS.find((m) => m.id === f.model.value);
  const opts = (sel, arr, def) => { const old = sel.value; sel.innerHTML = ''; for (const v of arr) sel.append(h('option', { value: v }, v)); if (arr.includes(old)) sel.value = old; else if (def && arr.includes(def)) sel.value = def; };
  const onModel = () => {
    const m = cur(); if (!m) return; const c = m.caps || {};
    opts(f.mode, c.modes?.length ? c.modes : [isVideo ? 't2v' : 't2i']);
    opts(f.aspect, c.aspectRatios?.length ? c.aspectRatios : ['16:9'], '16:9'); f.aspect.disabled = !c.aspectRatios?.length;
    opts(f.res, c.resolutions?.length ? c.resolutions : ['']); f.res.disabled = !c.resolutions?.length;
    if (isVideo) { opts(f.dur, c.durations?.length ? c.durations : ['']); f.dur.disabled = !c.durations?.length; }
    quote.cancelled = true; price.textContent = '';
  };
  const fillModels = () => {
    const keep = f.model.value; f.model.innerHTML = '';
    const mp = (m) => minPrice(m.id); const list = STD_MODELS.filter((m) => m.type === kind && m.is_active && !m.is_maintenance).sort((a, b) => (mp(a) ?? Infinity) - (mp(b) ?? Infinity));
    for (const m of list) f.model.append(h('option', { value: m.id }, m.name + (m.id.startsWith('model-') ? '  ·  ' + m.id.slice(6, 14) : '') + (mp(m) != null ? `  ·  от ${mp(m)} кр.` : '  ·  цена ?')));
    if (keep) f.model.value = keep; onModel();
  };
  const body = () => {
    const b = { model: f.model.value, prompt: f.prompt.value.trim() }; const c = cur()?.caps || {};
    b.mode = f.mode.value; if (!f.aspect.disabled && f.aspect.value) b.aspectRatio = f.aspect.value; if (!f.res.disabled && f.res.value) b.resolution = f.res.value;
    if (isVideo && !f.dur.disabled && f.dur.value) b.duration = f.dur.value;
    if (!isVideo && f.quality.value) b.quality = f.quality.value;
    const rf = f.refs.get(); if (rf.length) b.referenceImages = rf;
    if (isVideo) { const rv = f.vrefs.get(); if (rv.length) b.referenceVideos = rv; }
    const ex = f.extra.value.trim(); if (ex) { try { b.params = JSON.parse(ex); } catch { throw new Error('Доп. параметры: невалидный JSON'); } }
    return b;
  };
  let quoteSeq = 0, PRICEFLAT = null;
  async function quote() {
    const seq = ++quoteSeq;
    try {
      if (!PRICINGALL) PRICINGALL = await api('/v1/pricing');
      PRICING = PRICINGALL.models || []; PRICEFLAT = PRICINGALL.pricing || [];
      const b = body(); const pm = PRICING.find((m) => m.id === b.model); if (!pm) { price.textContent = 'цена неизвестна'; return null; }
      const mode = pm.modes.find((x) => x.mode === b.mode) || pm.modes.find((x) => x.mode === 'default');
      if (!mode) { price.textContent = `нет цены для режима ${b.mode}`; return null; }
      let ri = 0;
      if (b.resolution && mode.resolutions[0] !== 'default') { ri = mode.resolutions.indexOf(b.resolution); if (ri < 0) { price.textContent = `нет цены для ${b.resolution}`; return null; } }
      let row;
      if (b.duration) { row = mode.rows.find((r) => r.duration === b.duration); if (!row) { price.textContent = `нет цены для ${b.duration}`; return null; } }
      else row = mode.rows.find((r) => r.duration === '—') || mode.rows[0];
      let p = row?.prices?.[ri]; if (p == null) { price.textContent = 'цена неизвестна'; return null; }
      const unit = (PRICEFLAT.find((r) => r.model === b.model && (!r.input_mode || r.input_mode === mode.mode || mode.mode === 'default')) || {}).price_unit;
      let note = '';
      if (unit === 'per_second') note = ' / сек';
      const n = isVideo ? 1 : Math.max(1, Math.min(8, +f.count.value || 1));
      if (n > 1) { p = p * n; note += ` за ${n} шт.`; }
      let live = null;
      if (b.model.startsWith('model-') && b.prompt) {
        // models flagged livePricing: ask the API for the exact price of the current params (free estimate)
        const { params, model, ...std } = b;
        try { const r = await api('/v1/jobs/estimate', { method: 'POST', body: { model, standard: std } }); if (r.cost != null) live = r.cost; } catch (e) { /* keep matrix price */ }
      }
      if (seq !== quoteSeq) return null;
      if (live != null && live !== p / n) { price.textContent = '≈ ' + priceTxt(live * n) + note; return live * n; }
      price.textContent = '≈ ' + priceTxt(p) + note; return p;
    } catch (e) { price.textContent = ''; toast('Оценка цены: ' + e.message.split('\n')[0], true); return null; }
  }
  const state = () => ({ model: f.model.value, mode: f.mode.value, aspect: f.aspect.value, res: f.res.value, dur: f.dur.value, quality: f.quality.value, count: f.count.value, prompt: f.prompt.value, extra: f.extra.value, refs: f.refs.get() });
  const apply = (s) => { if (s.model) { f.model.value = s.model; onModel(); } for (const k of ['mode', 'aspect', 'res', 'dur']) if (s[k] != null) f[{ aspect: 'aspect', res: 'res', dur: 'dur', mode: 'mode' }[k]].value = s[k]; f.quality.value = s.quality || ''; f.count.value = s.count || 1; f.prompt.value = s.prompt || ''; f.extra.value = s.extra || ''; f.refs.set(s.refs); };
  f.model.onchange = onModel;
  const goLabel = h('span', {}, isVideo ? 'Сгенерировать видео' : 'Сгенерировать'); const goPrice = h('span', { class: 'pp' });
  go.innerHTML = ''; go.append(goLabel, goPrice, h('span', { class: 'kbd' }, 'Ctrl+Enter'));
  const syncPrice = () => { goPrice.textContent = /\$/.test(price.textContent) ? price.textContent.replace('≈ ', '') : ''; };
  new MutationObserver(syncPrice).observe(price, { childList: true, characterData: true, subtree: true });
  let qt; const scheduleQuote = () => { clearTimeout(qt); qt = setTimeout(() => quote(), 250); };
  for (const k of ['mode', 'aspect', 'res', 'dur', 'model']) f[k].addEventListener('change', () => { price.textContent = ''; scheduleQuote(); });
  f.prompt.addEventListener('input', scheduleQuote);
  f.count.addEventListener('input', () => { price.textContent = ''; scheduleQuote(); });
  f.prompt.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go.click(); } });
  setTimeout(scheduleQuote, 1500);
  go.onclick = async () => {
    let b; try { b = body(); } catch (e) { return toast(e.message, true); }
    if (!b.prompt) return toast('Введите промпт', true);
    const n = isVideo ? 1 : Math.max(1, Math.min(8, +f.count.value || 1));
    const mname = f.model.selectedOptions[0]?.textContent || b.model;
    askNotify();
    await btnRun(go, async () => { for (let i = 0; i < n; i++) run(b, mname, n > 1 ? ` (${i + 1}/${n})` : ''); await sleep(500); });
  };
  async function run(b, mname, suffix) {
    const task = addTask(`${mname}${suffix}`, b.prompt.slice(0, 160), { retry: () => run(b, mname, suffix), aspect: b.aspectRatio, eta: isVideo ? 90 : 20 });
    const meta = { model: b.model, prompt: b.prompt, aspectRatio: b.aspectRatio, resolution: b.resolution, duration: b.duration, mode: b.mode };
    try {
      if (!isVideo) {
        if (!MOCK) task.set({ status: 'running', progress: 30, sub: 'идёт генерация (до ~25 с)…' });
        const r = MOCK ? await mockCall('image', task) : await api('/v1/images', { method: 'POST', body: b });
        task.set({ status: 'completed', progress: 100, sub: `стоимость: ${priceTxt(r.cost)}` }); await task.outputs(r.images || [], 'image', { ...meta, cost: r.cost });
      } else {
        const r = MOCK ? await mockCall('video', task) : await api('/v1/jobs', { method: 'POST', body: b });
        if (r._mockFail !== undefined) {
          task.set({ status: 'queued', progress: 5, sub: `задача ${r.jobId}` });
          const d = await mockPoll(task, r._mockFail);
          task.set({ status: 'completed', progress: 100 }); await task.outputs(d.outputs, 'image', meta);
        } else if (r.images) { task.set({ status: 'completed', progress: 100 }); await task.outputs(r.images, 'image', meta); }
        else {
          task.set({ status: 'queued', progress: 5, sub: `задача #${r.jobId} · резерв ${priceTxt(r.cost)}` });
          const d = await pollJob(`/v1/jobs/${r.jobId}`, (x) => x.job, task);
          if (d.outputs_expired) throw new Error('Результат уже удалён (срок хранения истёк).');
          await task.outputs(d.outputs || [], 'video', { ...meta, cost: d.cost_credits, jobId: d.id });
        }
      }
    } catch (e) { if (/отменена/.test(e.message)) task.set({ status: 'cancelled' }); else task.set({ status: 'failed', error: e.message }); toast(e.message.split('\n')[0], true); }
    refreshBalance();
  }
  card.classList.add('panel-card');
  put(card,
    h('div', { class: 'card-head' }, h('div', { class: 'title-wrap' }, h('h2', {}, isVideo ? 'Видео' : 'Изображения'), h('span', { class: 'sub' }, 'Стандартный API Jenca')), presetBar('std-' + kind, state, apply)),
    h('label', {}, 'Модель'), f.model,
    h('label', {}, 'Промпт'), f.prompt,
    h('label', {}, 'Соотношение сторон'), f.aspect,
    h('div', { class: 'grid2' }, h('div', {}, h('label', {}, 'Режим'), f.mode), isVideo ? h('div', {}, h('label', {}, 'Длительность'), f.dur) : h('div', {}, h('label', {}, 'Разрешение'), f.res)),
    isVideo ? h('div', {}, h('label', {}, 'Разрешение'), f.res) : null,
    f.refs.el, f.vrefs?.el,
    h('details', {}, h('summary', {}, 'Дополнительно'),
      isVideo ? null : h('div', {}, h('label', {}, 'Качество (quality, для части моделей)'), f.quality),
      isVideo ? null : h('div', {}, h('label', {}, 'Количество (каждое — отдельный платный запрос, лимит 8/мин)'), f.count),
      isVideo ? h('div', {}, h('label', {}, 'Дополнительные параметры (JSON → params)'), f.extra, h('div', { class: 'hint' }, 'Передаются как поле params в POST /v1/jobs (если модель их принимает).')) : null,
      h('div', { class: 'hint' }, 'Стандартный API Jenca не имеет seed / steps / guidance / negative prompt. Для моделей с такими полями используйте вкладку «Расширенные».')),
    h('div', { class: 'sticky-actions' }, go, h('button', { class: 'ghost', type: 'button', onclick: quote, title: 'Обновить цену' }, ic('tag'))),
    h('div', { class: 'hint', style: 'display:none' }, price));
  modelCombo(f.model, { icon: isVideo ? '' : '' });
  chipsFor(f.aspect, { shape: true }); chipsFor(f.mode); chipsFor(f.res); if (isVideo) chipsFor(f.dur); if (!isVideo) chipsFor(f.quality);
  return { fillModels };
}

/* ---------- dynamic (extended / music) panel ---------- */
function dynPanel({ tab, title, key, loadModels, estimatePath, submitPath, submitExtra, typeFilter, kindFor, withTitle }) {
  const root = $('#tab-' + tab); const card = h('div', { class: 'card' }); root.append(card);
  let models = [], fields = [], values = {}, curId = '', cost = null;
  const search = h('input', { placeholder: 'поиск по названию…' }); const typeSel = h('select');
  const modelSel = h('select'); const formBox = h('div'); const price = h('span', { class: 'price' });
  const titleIn = withTitle ? h('input', { placeholder: 'название трека (необязательно)' }) : null;
  const go = h('button', { class: 'primary' }, '▶ Запустить');
  if (typeFilter) { typeSel.append(h('option', { value: '' }, 'все типы'), ...['video', 'image', 'audio', 'text'].map((t) => h('option', { value: t }, { video: 'Видео', image: 'Изображения', audio: 'Аудио', text: 'Текст' }[t]))); typeSel.value = LS.get('jenca.ext.type', ''); }
  const fmtP = (m) => (m.default_price != null ? ` · база ${m.default_price} кр.` : ' · цена ?');
  const fillList = () => {
    const q = search.value.toLowerCase(), t = typeSel.value; modelSel.innerHTML = '';
    const arr = models.filter((m) => !m.is_maintenance && (!t || m.type === t) && (!q || m.name.toLowerCase().includes(q) || (window.trVI ? trVI(m.name) : m.name).toLowerCase().includes(q) || m.id.includes(q))).sort((a, b) => (a.default_price ?? Infinity) - (b.default_price ?? Infinity));
    for (const m of arr.slice(0, 300)) modelSel.append(h('option', { value: m.id }, m.name + fmtP(m)));
    if (arr.length > 300) modelSel.append(h('option', { disabled: true }, `… ещё ${arr.length - 300}, уточните поиск`));
    if (!arr.length) modelSel.append(h('option', { value: '' }, 'ничего не найдено'));
    modelSel.removeAttribute('size'); if (arr.length && ![...modelSel.options].some((o) => o.selected && o.value)) { const fo = [...modelSel.options].find((o) => o.value); if (fo) modelSel.value = fo.value; }
    const cnt = arr.length; countEl.textContent = `Моделей: ${cnt}`;
  };
  const countEl = h('div', { class: 'hint' });
  search.oninput = fillList; typeSel.onchange = () => { LS.set('jenca.ext.type', typeSel.value); fillList(); };
  modelSel.onchange = () => loadFields(modelSel.value);

  async function loadFields(id, preset) {
    curId = id; cost = null; price.textContent = ''; if (!id) { formBox.innerHTML = ''; return; }
    formBox.innerHTML = '<div class="muted">загрузка полей…</div>';
    try { const r = await api('/v1/models/extended/' + encodeURIComponent(id)); fields = r.fields || []; } catch (e) { formBox.innerHTML = ''; formBox.append(h('div', { class: 'err-box' }, e.message)); return; }
    values = {}; for (const fl of fields) if (fl.default !== undefined) values[fl.name] = fl.default;
    if (preset) Object.assign(values, preset);
    render(); scheduleEst();
  }
  const visible = (fl) => !fl.only_if || (fl.only_if.in || []).map(String).includes(String(values[fl.only_if.param]));
  const optionsOf = (fl) => (fl.options_by ? fl.options_by.map[String(values[fl.options_by.param])] || [] : fl.options || []);
  const hasDeps = () => fields.some((x) => x.only_if || x.options_by);
  function render() {
    formBox.innerHTML = '';
    for (const fl of fields) {
      if (!visible(fl)) continue;
      const lab = fieldLabel(fl);
      let ctl; const changed = () => { cost = null; price.textContent = ''; scheduleEst(); };
      if (fl.type === 'enum') {
        const o = optionsOf(fl); ctl = h('select', {}); if (!fl.required && fl.default === undefined) ctl.append(h('option', { value: '' }, '— по умолчанию —'));
        for (const x of o) ctl.append(h('option', { value: String(x.value) }, x.label ?? String(x.value)));
        const cv = values[fl.name]; if (cv !== undefined && o.some((x) => String(x.value) === String(cv))) ctl.value = String(cv); else if (o.length && fl.required) { ctl.value = String(o[0].value); values[fl.name] = o[0].value; } else ctl.value = '';
        ctl.onchange = () => { const x = o.find((y) => String(y.value) === ctl.value); if (x) values[fl.name] = x.value; else delete values[fl.name]; changed(); if (hasDeps()) render(); };
      } else if (fl.type === 'boolean') {
        ctl = h('input', { type: 'checkbox' }); ctl.checked = !!values[fl.name]; ctl.onchange = () => { values[fl.name] = ctl.checked; changed(); if (hasDeps()) render(); };
        formBox.append(h('label', { class: 'row' }, ctl, h('span', { class: 'fl-txt' }, humanize(fl.name), fl.description && !sameText(fl.description, fl.name) ? h('span', { class: 'fl-desc' }, fl.description) : ''))); continue;
      } else if (fl.type === 'number' || fl.type === 'integer') {
        const step = fl.type === 'integer' ? 1 : (fl.max != null && fl.min != null && fl.max - fl.min <= 10 ? 0.05 : 'any');
        ctl = h('input', { type: 'number', min: fl.min, max: fl.max, step }); if (values[fl.name] !== undefined) ctl.value = values[fl.name];
        ctl.oninput = () => { if (ctl.value === '') delete values[fl.name]; else values[fl.name] = +ctl.value; changed(); };
        if (fl.min != null && fl.max != null) { const rg = h('input', { type: 'range', min: fl.min, max: fl.max, step, value: values[fl.name] ?? fl.min }); rg.oninput = () => { ctl.value = rg.value; ctl.oninput(); }; formBox.append(lab, h('div', { class: 'grid2', style: 'grid-template-columns:1fr 110px;align-items:center' }, rg, ctl)); continue; }
      } else if (fl.type === 'file_url') {
        const multi = fl.multiple; const isImg = fl.file_type === 'image';
        const rw = refsWidget({ label: '', accept: fl.file_type ? fl.file_type + '/*' : '*/*', canUpload: isImg || !fl.file_type, multiple: !!multi, max: fl.max_files || (multi ? 99 : 1), hint: !isImg && fl.file_type ? 'Загрузка файлов этого типа в API недоступна — укажите публичную https-ссылку.' : null });
        rw.set(multi ? values[fl.name] : (values[fl.name] ? [values[fl.name]] : []));
        const origGet = rw.get; const sync = () => { const v = origGet(); if (!v.length) delete values[fl.name]; else values[fl.name] = multi ? v : v[0]; changed(); };
        const box = rw.el; box.addEventListener('click', () => setTimeout(sync, 50)); box.addEventListener('keydown', () => setTimeout(sync, 50)); box.addEventListener('change', () => setTimeout(sync, 1200));
        new MutationObserver(sync).observe(box.querySelector('.refs'), { childList: true });
        formBox.append(lab, box); continue;
      } else {
        const long = fl.max > 300 || /prompt|text|lyrics|script/i.test(fl.name);
        ctl = h(long ? 'textarea' : 'input', { maxlength: fl.max || false, placeholder: fl.description || '' }); if (values[fl.name] != null) ctl.value = values[fl.name];
        ctl.oninput = () => { if (ctl.value === '') delete values[fl.name]; else values[fl.name] = ctl.value; changed(); };
      }
      formBox.append(lab, ctl);
    }
    if (!fields.length) formBox.append(h('div', { class: 'muted' }, 'У модели нет полей ввода.'));
  }
  function build() {
    const inputs = {};
    for (const fl of fields) {
      if (!visible(fl)) continue; let v = values[fl.name];
      const empty = v === undefined || v === '' || (Array.isArray(v) && !v.length);
      if (empty) { if (fl.required) throw new Error(`Заполните обязательное поле: ${fl.name}`); continue; }
      if (fl.type === 'number') v = +v; else if (fl.type === 'integer') v = Math.trunc(+v);
      inputs[fl.name] = v;
    }
    return inputs;
  }
  let estT, estSeq = 0;
  function scheduleEst() { clearTimeout(estT); estT = setTimeout(() => quote(true), 700); }
  async function quote(silent) {
    if (!curId) { if (!silent) toast('Выберите модель', true); return null; }
    try { const inputs = build(); const r = await api(estimatePath, { method: 'POST', body: { model: curId, inputs } }); cost = r.cost; price.textContent = '≈ ' + priceTxt(r.cost); return r.cost; }
    catch (e) { if (!silent) toast(e.message.split('\n')[0], true); price.textContent = silent ? 'нажмите кнопку цены' : ''; return null; }
  }
  go.onclick = async () => {
    if (!curId) return toast('Выберите модель', true);
    let inputs; try { inputs = build(); } catch (e) { return toast(e.message, true); }
    const mname = models.find((m) => m.id === curId)?.name || curId; const mtype = models.find((m) => m.id === curId)?.type;
    await btnRun(go, () => runDyn(inputs, mname, mtype));
  };
  async function runDyn(inputs, mname, mtype) {
    const task = addTask(`${mname}`, JSON.stringify(inputs).slice(0, 200), { retry: () => runDyn(inputs, mname, mtype), eta: tab === 'music' ? 40 : 60 }); task.set({ status: 'pending', progress: 3, sub: 'запрашиваю цену…' });
    try {
      const c = cost ?? (await (async () => { const r = await api(estimatePath, { method: 'POST', body: { model: curId, inputs } }); return r.cost; })());
      price.textContent = '≈ ' + priceTxt(c); task.set({ sub: `отправка (цена ${priceTxt(c)})…` });
      const r = await api(submitPath, { method: 'POST', body: { model: curId, inputs, expectedCost: c, ...(titleIn?.value ? { title: titleIn.value } : {}), ...(submitExtra || {}) } });
      if (r.images) { task.set({ status: 'completed', progress: 100 }); await task.outputs(r.images, 'image', { model: curId, inputs }); }
      else {
        task.set({ status: 'queued', progress: 5, sub: `задача #${r.jobId} · резерв ${priceTxt(r.cost)}` });
        const d = await pollJob(`/v1/jobs/${r.jobId}`, (x) => x.job, task);
        if (d.outputs_expired) throw new Error('Результат уже удалён (срок хранения истёк).');
        await task.outputs(d.outputs || [], kindFor ? kindFor(mtype) : (mtype === 'audio' ? 'audio' : mtype || 'file'), { model: curId, modelName: mname, inputs, cost: d.cost_credits, jobId: d.id });
        if (d.params && d.error) task.set({ error: d.error });
      }
    } catch (e) { if (/отменена/.test(e.message)) task.set({ status: 'cancelled' }); else task.set({ status: 'failed', error: e.message }); toast(e.message.split('\n')[0], true); }
    refreshBalance();
  }
  const state = () => ({ model: curId, values: structuredClone(values), type: typeSel.value });
  const apply = async (s) => { if (typeFilter) { typeSel.value = s.type || ''; } search.value = ''; fillList(); modelSel.value = s.model; await loadFields(s.model, s.values); };
  search.hidden = true; countEl.hidden = true;
  go.innerHTML = ''; const goP = h('span', { class: 'pp' }); go.append(h('span', {}, tab === 'music' ? 'Сгенерировать музыку' : 'Сгенерировать'), goP, h('span', { class: 'kbd' }, 'Ctrl+Enter'));
  new MutationObserver(() => { goP.textContent = /\$/.test(price.textContent) ? price.textContent.replace('≈ ', '') : ''; }).observe(price, { childList: true, characterData: true, subtree: true });
  put(card, h('div', { class: 'card-head' }, h('div', { class: 'title-wrap' }, h('h2', {}, tab === 'music' ? 'Музыка' : 'Расширенные модели'), h('span', { class: 'sub' }, tab === 'music' ? 'Генерация музыки' : 'Динамические поля: seed, steps и др.')), presetBar(key, state, apply)),
    h('div', { class: 'model-filters' }, typeFilter ? h('div', {}, h('label', {}, 'Тип'), typeSel) : null),
    h('label', {}, 'Модель'), modelSel, titleIn ? h('div', {}, h('label', {}, 'Название'), titleIn) : null,
    h('div', { style: 'margin-top:8px' }, formBox),
    h('div', { class: 'sticky-actions' }, go, h('button', { class: 'ghost', type: 'button', onclick: quote, title: 'Оценить цену' }, ic('tag'))),
    h('div', { style: 'display:none' }, price, search));
  modelCombo(modelSel, { icon: tab === 'music' ? '' : '' });
  return { async init() { try { models = await loadModels(); } catch (e) { card.append(h('div', { class: 'err-box' }, e.message)); return; } fillList(); if (modelSel.value) loadFields(modelSel.value); } };
}

/* ---------- voice (TTS) ---------- */
function voicePanel() {
  const root = $('#tab-voice'); const card = h('div', { class: 'card' }); root.append(card);
  const prov = h('select', {}, h('option', { value: 'elevenlabs' }, 'ElevenLabs'), h('option', { value: 'minimax' }, 'MiniMax'));
  const model = h('select'); const voiceSearch = h('input', { placeholder: 'поиск голоса…' }); const voice = h('select'); const lang = h('select');
  const more = h('button', { class: 'ghost small', type: 'button' }, 'ещё голоса'); const preview = h('audio', { controls: true, style: 'width:100%;margin-top:6px;display:none' });
  const text = h('textarea', { maxlength: 20000, placeholder: 'Текст для озвучки…', style: 'min-height:140px' }); const cnt = h('div', { class: 'hint' }, '0 / 20000');
  const srt = h('input', { type: 'checkbox' }); const name = h('input', { placeholder: 'название (необязательно)' });
  const useVs = h('input', { type: 'checkbox' }); const vs = {};
  const sl = (k, label, min, max, step, def) => { const v = h('input', { type: 'range', min, max, step, value: def }); const o = h('span', { class: 'muted' }, def); v.oninput = () => (o.textContent = v.value); vs[k] = v; return h('div', {}, h('label', {}, label + ': ', o), v); };
  const boost = h('input', { type: 'checkbox', checked: true }); vs.use_speaker_boost = boost;
  const rawVs = h('textarea', { placeholder: '{"speed": 1.0}  — свой JSON (перекрывает ползунки; нужен для MiniMax)', style: 'min-height:56px;font-family:monospace' });
  const price = h('span', { class: 'price' }); const go = h('button', { class: 'primary' }, 'Озвучить');
  let page = 0, quoteObj = null;
  const P = () => prov.value;
  async function loadModels() { try { const r = await api('/v1/voice/models?provider=' + P()); const pv = P(); const ck = 'jenca.vprice.' + pv; const cache = JSON.parse(sessionStorage.getItem(ck) || '{}');
      const sample = 'x'.repeat(1000);
      await Promise.all(r.models.filter((m) => !(m.model_id in cache)).map(async (m) => { try { const q = await api('/v1/voice/quote', { method: 'POST', body: { provider: pv, modelId: m.model_id, text: sample } }); cache[m.model_id] = q.sellCredits; } catch { cache[m.model_id] = null; } }));
      sessionStorage.setItem(ck, JSON.stringify(cache));
      const list = [...r.models].sort((a, b) => (cache[a.model_id] ?? Infinity) - (cache[b.model_id] ?? Infinity));
      model.innerHTML = ''; for (const m of list) model.append(h('option', { value: m.model_id }, (m.name || m.model_id) + (cache[m.model_id] != null ? `  ·  ${cache[m.model_id]} кр./1000 симв.` : '  ·  цена ?'))); } catch (e) { toast('Модели озвучки: ' + e.message.split('\n')[0], true); } }
  async function loadLang() { try { const r = await api('/v1/voice/languages?provider=' + P()); lang.innerHTML = ''; const L = Array.isArray(r.languages) ? r.languages : Object.entries(r.languages || {}).map(([code, name]) => ({ code, name })); for (const l of L) { const code = l.code ?? l.language_code ?? l.id ?? l; const nm = l.name ?? l.label ?? code; lang.append(h('option', { value: code }, `${nm} (${code})`)); } lang.value = [...lang.options].find((o) => o.value === 'ru') ? 'ru' : lang.value; } catch (e) { toast('Языки: ' + e.message.split('\n')[0], true); } }
  async function loadVoices(reset) {
    if (reset) { page = 0; voice.innerHTML = ''; }
    try {
      const r = await api(`/v1/voice/voices?provider=${P()}&all=0&page=${page}&page_size=50&search=${encodeURIComponent(voiceSearch.value)}`);
      for (const v of r.voices) { const o = h('option', { value: v.voice_id }, v.name || v.voice_id); o.dataset.prev = v.preview_url || ''; o.title = v.description || ''; voice.append(o); }
      more.style.display = r.hasMore ? '' : 'none'; page++;
    } catch (e) { toast('Голоса: ' + e.message.split('\n')[0], true); }
  }
  voice.onchange = () => { const p = voice.selectedOptions[0]?.dataset.prev; if (p) { preview.src = p; preview.style.display = ''; } else preview.style.display = 'none'; };
  more.onclick = () => loadVoices(false);
  let t; voiceSearch.oninput = () => { clearTimeout(t); t = setTimeout(() => loadVoices(true), 400); };
  prov.onchange = () => { loadModels(); loadLang(); loadVoices(true); };
  text.oninput = () => { cnt.textContent = `${text.value.length} / 20000`; price.textContent = ''; quoteObj = null; };
  const voiceSettings = () => {
    const raw = rawVs.value.trim(); if (raw) { try { return JSON.parse(raw); } catch { throw new Error('voiceSettings: невалидный JSON'); } }
    if (!useVs.checked) return undefined; const o = {}; for (const k of ['stability', 'similarity_boost', 'style', 'speed']) o[k] = +vs[k].value; o.use_speaker_boost = boost.checked; return o;
  };
  const base = () => ({ provider: P(), modelId: model.value, text: text.value, exportTranscript: srt.checked });
  async function quote() {
    if (!text.value.trim()) { toast('Введите текст', true); return null; }
    try { const r = await api('/v1/voice/quote', { method: 'POST', body: base() }); quoteObj = r; price.textContent = '≈ ' + priceTxt(r.sellCredits) + ` · ${r.characters} симв.` + (r.enough === false ? ' · НЕ ХВАТАЕТ' : ''); return r; }
    catch (e) { toast(e.message.split('\n')[0], true); return null; }
  }
  go.onclick = async () => {
    if (!text.value.trim()) return toast('Введите текст', true); if (!voice.value) return toast('Выберите голос', true);
    let vsv; try { vsv = voiceSettings(); } catch (e) { return toast(e.message, true); }
    await btnRun(go, () => runVoice(vsv));
  };
  async function runVoice(vsv) {
    const task = addTask(`${model.selectedOptions[0]?.textContent || ''} · ${voice.selectedOptions[0]?.textContent || ''}`, text.value.slice(0, 160), { retry: () => runVoice(vsv), eta: 15 }); task.set({ status: 'pending', progress: 3 });
    try {
      const q = quoteObj || (await quote()); if (!q) throw new Error('Не удалось получить цену.');
      const body = { ...base(), voiceId: voice.value, languageCode: lang.value, confirmSellCredits: Math.ceil(q.sellCredits), ...(vsv ? { voiceSettings: vsv } : {}), ...(name.value ? { name: name.value } : {}) };
      const r = await api('/v1/voice/tts', { method: 'POST', body: body }); const id = r.job.id;
      task.set({ status: 'queued', progress: 5, sub: `задача #${id} · ${priceTxt(r.quote?.sellCredits)}` });
      const d = await pollJob(`/v1/voice/tts/${id}`, (x) => ({ ...x.job, outputs_expired: x.job.expired }), task);
      if (d.expired || !d.audioUrl) throw new Error('Аудио недоступно (истёк срок или нет audioUrl).');
      await task.outputs([d.audioUrl], 'audio', { provider: P(), modelId: model.value, voiceId: voice.value, text: text.value.slice(0, 300), cost: d.sellCredits });
      if (d.transcriptSrt) task.text(d.transcriptSrt);
    } catch (e) { if (/отменена/.test(e.message)) task.set({ status: 'cancelled' }); else task.set({ status: 'failed', error: e.message }); toast(e.message.split('\n')[0], true); }
    refreshBalance();
  }
  const state = () => ({ prov: P(), model: model.value, lang: lang.value, srt: srt.checked, useVs: useVs.checked, vs: Object.fromEntries(['stability', 'similarity_boost', 'style', 'speed'].map((k) => [k, vs[k].value])), boost: boost.checked, raw: rawVs.value, text: text.value });
  const apply = async (s) => { prov.value = s.prov; await Promise.all([loadModels(), loadLang()]); model.value = s.model; lang.value = s.lang; voiceSearch.value = ''; await loadVoices(true); if (![...voice.options].some((o) => o.value === s.voice)) { const o = h('option', { value: s.voice }, s.voice); voice.append(o); } voice.value = s.voice; srt.checked = s.srt; useVs.checked = s.useVs; for (const k in s.vs) { vs[k].value = s.vs[k]; vs[k].oninput(); } boost.checked = s.boost; rawVs.value = s.raw || ''; text.value = s.text || ''; text.oninput(); };
  go.innerHTML = ''; const goP = h('span', { class: 'pp' }); go.append(h('span', {}, 'Озвучить'), goP, h('span', { class: 'kbd' }, 'Ctrl+Enter'));
  new MutationObserver(() => { goP.textContent = /\$/.test(price.textContent) ? price.textContent.replace('≈ ', '') : ''; }).observe(price, { childList: true, characterData: true, subtree: true });
  text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go.click(); } });
  put(card, h('div', { class: 'card-head' }, h('div', { class: 'title-wrap' }, h('h2', {}, 'Озвучка'), h('span', { class: 'sub' }, 'Текст в речь · ElevenLabs / MiniMax')), presetBar('voice', state, apply)),
    h('div', { class: 'grid2', style: 'grid-template-columns:minmax(0,1fr)' }, h('div', {}, h('label', {}, 'Провайдер'), prov), h('div', {}, h('label', {}, 'Модель'), model)),
    h('label', {}, 'Голос'), voiceSearch, voice, h('div', { class: 'actions', style: 'margin-top:4px' }, more), preview,
    h('label', {}, 'Язык'), lang, h('label', {}, 'Текст'), text, cnt,
    h('label', { class: 'row' }, srt, 'Вернуть расшифровку (SRT)'),
    h('details', {}, h('summary', {}, 'Настройки голоса (voiceSettings)'),
      h('label', { class: 'row' }, useVs, 'Передавать настройки (ElevenLabs)'),
      sl('stability', 'Стабильность', 0, 1, 0.05, 0.5), sl('similarity_boost', 'Сходство', 0, 1, 0.05, 0.75), sl('style', 'Стиль', 0, 1, 0.05, 0), sl('speed', 'Скорость', 0.7, 1.2, 0.05, 1),
      h('label', { class: 'row' }, boost, 'Усиление диктора'), h('label', {}, 'Или свой JSON'), rawVs),
    h('label', {}, 'Название задачи'), name,
    h('div', { class: 'sticky-actions' }, go, h('button', { class: 'ghost', type: 'button', onclick: quote, title: 'Оценить цену' }, ic('tag'))),
    h('div', { style: 'display:none' }, price));
  modelCombo(model, { icon: '', placeholder: 'Поиск модели…' });
  modelCombo(voice, { icon: '', placeholder: 'Поиск голоса…' });
  modelCombo(lang, { icon: '', placeholder: 'Поиск языка…' });
  return { async init() { await Promise.all([loadModels(), loadLang(), loadVoices(true)]); } };
}

/* ---------- history ---------- */
let histFilter = 'all';
async function histLoad() {
  const root = $('#tab-history'); const r = await (await fetch('/api/history', { headers: TUNNEL_HEADERS })).json(); root.innerHTML = '';
  const kinds = ['all', ...new Set(r.items.map((i) => i.kind))];
  if (!kinds.includes(histFilter)) histFilter = 'all';
  const KN = { all: 'Все', image: 'Изображения', video: 'Видео', audio: 'Аудио', music: 'Музыка', file: 'Файлы' };
  const seg = h('div', { class: 'seg' }, ...kinds.map((k) => h('button', { class: k === histFilter ? 'active' : '', onclick: () => { histFilter = k; histLoad(); } }, KN[k] || k)));
  root.append(h('div', { class: 'filters' }, h('b', {}, `Сохранено: ${r.items.length}`), seg, h('span', { class: 'muted' }, 'Файлы лежат в outputs/ рядом с сервером')));
  const g = h('div', { class: 'hgrid' }); root.append(g);
  if (!r.items.length) root.append(h('div', { class: 'empty' }, h('div', { class: 'empty-t' }, 'Пока пусто'), h('div', { class: 'muted' }, 'Сохранённые результаты появятся здесь')));
  for (const it of r.items.filter((i) => histFilter === 'all' || i.kind === histFilter)) {
    const o = renderOutput(it, async () => { if (!confirm('Удалить файл?')) return; await fetch('/api/history?id=' + it.id, { method: 'DELETE', headers: TUNNEL_HEADERS }); histLoad(); });
    const m = it.meta || {}; const pr = m.prompt || m.text || (typeof m.inputs?.prompt === 'string' ? m.inputs.prompt : '');
    o.append(h('div', { class: 'hmeta', title: JSON.stringify(m, null, 1) },
      h('div', { class: 'hm-title' }, m.modelName || m.model || m.modelId || it.kind),
      pr ? h('div', { class: 'hm-prompt' }, pr) : null,
      m.cost != null ? h('div', { style: 'margin-top:4px' }, pval(m.cost)) : null));
    o.style.setProperty('--i', g.children.length); g.append(o);
  }
}

/* ---------- init ---------- */
const tabs = {};
function showTab(name) {
  $$('#tabs button').forEach((b) => { const on = b.dataset.tab === name; b.classList.toggle('active', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  $$('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + name));
  document.body.classList.toggle('hist', name === 'history'); LS.set('jenca.tab', name);
  if (name === 'history') histLoad();
  moveTabInd();
}

/* field label: readable name first, API key as a quiet tag, description underneath (never "key — long sentence") */
function humanize(k) { const t = String(k).replace(/[_-]+/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1); }
function sameText(a, b) { const f = (x) => String(x).toLowerCase().replace(/[^a-z0-9а-я]+/g, ''); return f(a) === f(b); }
function fieldLabel(fl) {
  const d = fl.description && !sameText(fl.description, fl.name) ? String(fl.description) : '';
  const short = false;
  return h('label', { title: fl.name }, h('span', { class: 'fl-name' }, short ? d : humanize(fl.name)), fl.required ? h('span', { class: 'req', title: 'Обязательное поле', 'aria-label': 'обязательное поле' }, ' *') : '', short ? h('code', { class: 'fl-key' }, fl.name) : '', d && !short ? h('span', { class: 'fl-desc' }, d) : '');
}
function moveTabInd() {
  const nav = $('#tabs'); let ind = nav.querySelector('.tab-ind');
  let first = false;
  if (!ind) { ind = h('span', { class: 'tab-ind' }); ind.style.transition = 'none'; nav.append(ind); first = true; }
  const b = nav.querySelector('button.active'); if (!b) return;
  if (nav.scrollWidth > nav.clientWidth) { const to = b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2; nav.scrollTo({ left: Math.max(0, to), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  ind.style.transform = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`; ind.style.width = b.offsetWidth + 'px'; ind.style.height = b.offsetHeight + 'px';
  if (first) requestAnimationFrame(() => requestAnimationFrame(() => { ind.style.transition = ''; }));
}
window.addEventListener('resize', () => moveTabInd());
setTimeout(moveTabInd, 50);
$('#tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) showTab(b.dataset.tab); };

const dlg = $('#dlg-settings');
$('#btn-settings').onclick = async () => {
  const c = await (await fetch('/api/config', { headers: { ...TUNNEL_HEADERS, ...(settings().key ? { 'X-Jenca-Key': settings().key } : {}) } })).json();
  $('#key-state').textContent = (c.hasEnvKey ? 'Ключ из .env загружен. ' : 'Ключ в .env не задан. ') + (settings().key ? 'Используется ключ из этого браузера: ' : 'Активный ключ: ') + (c.keyMask || '—');
  $('#theme-sel').value = LS.get('jenca.theme', 'light');
  $('#cpd').value = settings().cpd; $('#cpd-hint').textContent = `Сейчас: 1 кр. = ${fmtUsd(usdOf(1))}, 1000 кр. = ${fmtUsd(usdOf(1000))}. По умолчанию 25 000 (20 000 кр. = $0.80).`;
  $('#key-override').value = settings().key; $('#poll-sec').value = settings().poll; $('#auto-archive').checked = settings().archive; dlg.showModal();
};
$('#save-settings').onclick = () => { LS.set('jenca.key', $('#key-override').value.trim()); LS.set('jenca.poll', +$('#poll-sec').value || 4); LS.set('jenca.archive', $('#auto-archive').checked); LS.set('jenca.theme', $('#theme-sel').value); applyTheme(); const cpd = +$('#cpd').value; if (cpd > 0) LS.set('jenca.cpd', cpd); setTimeout(boot, 50); toast('Настройки сохранены'); };

let booted = false, std = {}, ext, music, voiceP;
async function boot() {
  refreshBalance();
  try { PRICINGALL = await api("/v1/pricing"); PRICING = PRICINGALL.models || []; } catch (e) { toast('Прайс: ' + e.message.split('\n')[0], true); }
  try { STD_MODELS = (await api('/v1/models')).models; } catch (e) { toast('Список моделей: ' + e.message.split('\n')[0], true); }
  std.image?.fillModels(); std.video?.fillModels();
  ext?.init(); music?.init(); voiceP?.init();
}
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return;
  const t = $('.tab.active'); if (!t || t.id === 'tab-image' || t.id === 'tab-video' || t.id === 'tab-history') return;
  if (e.target.closest('.combo-pop')) return;
  const go = t.querySelector('.sticky-actions .primary'); if (go) { e.preventDefault(); go.click(); }
});
(async () => {
  std.image = stdPanel('image'); std.video = stdPanel('video');
  ext = dynPanel({ tab: 'ext', title: 'Расширенные модели (динамические поля, seed/steps и др.)', key: 'ext', typeFilter: true, loadModels: async () => (await api('/v1/models/extended')).models, estimatePath: '/v1/jobs/estimate', submitPath: '/v1/jobs' });
  music = dynPanel({ tab: 'music', title: 'Генерация музыки', key: 'music', withTitle: true, loadModels: async () => (await api('/v1/music/models')).models.map((m) => ({ ...m, type: 'audio' })), estimatePath: '/v1/music/estimate', submitPath: '/v1/music/generate', kindFor: () => 'music' });
  voiceP = voicePanel();
  showTab(LS.get('jenca.tab', 'image')); boot();
})();

/* a11y: bind every <label> to the control that follows it, and name unlabeled controls (runs once per DOM change) */
let __uid = 0;
function bindLabels(root = document) {
  root.querySelectorAll('label:not([for])').forEach((lb) => {
    if (lb.querySelector('input,select,textarea')) return;
    let c = lb.nextElementSibling;
    while (c && !(c.matches('input,select,textarea,.combo,.chips,.drop') || c.querySelector?.('input,select,textarea,.combo-btn'))) { if (c.tagName === 'LABEL') { c = null; break; } c = c.nextElementSibling; }
    if (!c) return;
    const ctl = c.matches('input,select,textarea,button') ? c : c.querySelector('select,textarea,input:not([type=range]),.combo-btn,input');
    if (!ctl) return;
    if (!lb.id) lb.id = 'lb' + (++__uid);
    if (c.matches('.chips')) { c.setAttribute('role', 'group'); c.setAttribute('aria-labelledby', lb.id); return; }
    if (!ctl.id) ctl.id = 'ct' + (++__uid);
    lb.setAttribute('for', ctl.id);
  });
  root.querySelectorAll('label .fl-desc').forEach((d) => { const n = d.parentElement.querySelector('.fl-name'); if (n) d.hidden = sameText(d.textContent, n.textContent); });
  root.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', c.classList.contains('active') ? 'true' : 'false'));
}
new MutationObserver(() => { clearTimeout(bindLabels.t); bindLabels.t = setTimeout(() => bindLabels(), 60); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'], characterData: true });
bindLabels();
