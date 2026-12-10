/* Vietnamese → English display translation for texts coming from the Jenca API.
   Only display labels are translated; values sent to the API are untouched. */
(function () {
  const VI = /[ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/;
  let exact = Object.create(null), phrases = [], compiled = null;
  const cache = new Map();
  const ready = fetch('i18n-vi-en.json', { cache: 'no-cache' }).then((r) => r.json()).then((d) => {
    exact = Object.assign(Object.create(null), d.exact || {});
    phrases = d.phrases || [];
    compiled = phrases.map(([a, b]) => {
      const pre = /^[\p{L}\p{N}]/u.test(a) ? '(?<![\\p{L}\\p{N}])' : '';
      const post = /[\p{L}\p{N}]$/u.test(a) ? '(?![\\p{L}\\p{N}])' : '';
      let re = null; try { re = new RegExp(pre + a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + post, 'gu'); } catch (e) { re = null; }
      return [a, b, re];
    });
    cache.clear();
    schedule();
  }).catch(() => {});

  function dediacritics(s) {
    return s.replace(/đ/g, 'd').replace(/Đ/g, 'D').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  function tr(s) {
    if (typeof s !== 'string' || !VI.test(s)) return s;
    if (cache.has(s)) return cache.get(s);
    let out;
    if (Object.prototype.hasOwnProperty.call(exact, s)) out = exact[s];
    else {
      out = s;
      if (compiled) {
        for (let pass = 0; pass < 4; pass++) {
          const before = out;
          for (const [a, b, re] of compiled) {
            if (out.includes(a)) out = re ? out.replace(re, () => b) : out.split(a).join(b);
          }
          if (out === before) break;
        }
      }
      if (VI.test(out)) out = dediacritics(out);
    }
    if (compiled) cache.set(s, out);
    return out;
  }
  window.trVI = tr;

  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT']);
  function walk(node) {
    if (node.nodeType === 3) {
      const p = node.parentNode; if (!p || SKIP.has(p.nodeName)) return;
      const t = node.nodeValue; if (VI.test(t)) { const n = tr(t); if (n !== t) node.nodeValue = n; }
      return;
    }
    if (node.nodeType !== 1 && node.nodeType !== 11) return;
    if (node.nodeType === 1) {
      for (const a of ['placeholder', 'title', 'aria-label']) {
        if (node.hasAttribute && node.hasAttribute(a)) { const v = node.getAttribute(a); if (VI.test(v)) node.setAttribute(a, tr(v)); }
      }
      if (SKIP.has(node.nodeName)) return;
    }
    for (const c of Array.from(node.childNodes)) walk(c);
  }
  let queued = false;
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; walk(document.body); }); }
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'characterData') walk(m.target);
      else if (m.type === 'attributes') walk(m.target);
      else for (const n of m.addedNodes) walk(n);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
  window.i18nReady = ready;
})();
