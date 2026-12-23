import { I18N, SUPPORTED_LANGUAGES } from './i18n.js?v=6';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const isReducedMotion = () => reducedMotionQuery.matches;
const LANG_KEY = 'tunnelwhisper-language';
const THEME_KEY = 'tunnelwhisper-theme';

const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* storage unavailable */ } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* storage unavailable */ } },
};

/* ---------- Language ---------- */

let lang = 'en';
const t = (key) => I18N[lang][key] ?? I18N.en[key] ?? '';

function detectLanguage() {
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (SUPPORTED_LANGUAGES.includes(fromUrl)) return fromUrl;
  const saved = store.get(LANG_KEY);
  if (SUPPORTED_LANGUAGES.includes(saved)) return saved;
  const preferred = (navigator.languages || [navigator.language || 'en'])[0] || 'en';
  return preferred.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

const listeners = [];
function applyLanguage(next) {
  lang = SUPPORTED_LANGUAGES.includes(next) ? next : 'en';
  document.documentElement.lang = lang;
  document.title = t('metaTitle');
  $('meta[name="description"]')?.setAttribute('content', t('metaDescription'));
  $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $$('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  $$('[data-i18n-aria-label]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel)); });
  $$('[data-i18n-alt]').forEach((el) => { el.setAttribute('alt', t(el.dataset.i18nAlt)); });
  $$('img[data-src-en][data-src-ru]').forEach((img) => {
    const targetSrc = lang === 'ru' ? img.dataset.srcRu : img.dataset.srcEn;
    if (targetSrc && img.getAttribute('src') !== targetSrc) img.setAttribute('src', targetSrc);
  });
  $$('[data-language]').forEach((a) => {
    if (a.dataset.language === lang) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
  listeners.forEach((fn) => fn());
}

$$('[data-language]').forEach((a) => a.addEventListener('click', (event) => {
  event.preventDefault();
  store.set(LANG_KEY, a.dataset.language);
  const url = new URL(location.href);
  url.searchParams.set('lang', a.dataset.language);
  history.replaceState(null, '', url);
  applyLanguage(a.dataset.language);
}));

/* ---------- Dark mode toggle (meta color-scheme + system undo + cross-tab sync) ---------- */

const root = document.documentElement;
const colorSchemeMeta = $('meta[name="color-scheme"]');

function applyThemeOverride(value) {
  if (value === 'light' || value === 'dark') {
    root.dataset.theme = value;
    if (colorSchemeMeta) colorSchemeMeta.content = value;
  } else {
    delete root.dataset.theme;
    if (colorSchemeMeta) colorSchemeMeta.content = 'light dark';
  }
}

$('#theme')?.addEventListener('click', () => {
  const systemDark = matchMedia('(prefers-color-scheme: dark)').matches;
  const systemScheme = systemDark ? 'dark' : 'light';
  const renderedScheme = root.dataset.theme === 'dark' || root.dataset.theme === 'light'
    ? root.dataset.theme
    : systemScheme;
  const target = renderedScheme === 'dark' ? 'light' : 'dark';
  if (target === systemScheme) {
    store.remove(THEME_KEY);
    applyThemeOverride(null);
  } else {
    store.set(THEME_KEY, target);
    applyThemeOverride(target);
  }
});

addEventListener('storage', (event) => {
  if (event.key === THEME_KEY) applyThemeOverride(event.newValue);
});

/* ---------- Header scroll state, scroll progress & reveal fallbacks ---------- */

const header = $('#top');
const progressBar = $('#scroll-progress');
const nativeScrollProgress = typeof CSS !== 'undefined' && CSS.supports('animation-timeline', 'scroll()');
const nativeViewReveal = typeof CSS !== 'undefined' && CSS.supports('(animation-timeline: view()) and (animation-range: entry)');

const onScroll = () => {
  header?.classList.toggle('is-scrolled', scrollY > 8);
  if (progressBar && !nativeScrollProgress && !isReducedMotion()) {
    const scrollable = document.documentElement.scrollHeight - innerHeight;
    const ratio = scrollable > 0 ? Math.min(1, Math.max(0, scrollY / scrollable)) : 0;
    progressBar.style.transform = `scaleX(${ratio})`;
  }
};
addEventListener('scroll', onScroll, { passive: true });
onScroll();

if (!nativeViewReveal) {
  if ('IntersectionObserver' in window && !isReducedMotion()) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach((el) => io.observe(el));
  } else {
    $$('.reveal').forEach((el) => el.classList.add('is-in'));
  }
}

/* ---------- Navigation scrollspy ---------- */

function setupScrollSpy() {
  const navLinks = $$('.nav a[href^="#"], .mobile-nav a[href^="#"]');
  const ids = [...new Set(navLinks.map((a) => a.getAttribute('href').slice(1)))];
  const sections = ids.map((id) => document.getElementById(id)).filter(Boolean);
  if (!sections.length || !('IntersectionObserver' in window)) return;
  const setCurrent = (id) => {
    navLinks.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === `#${id}`));
  };
  const spy = new IntersectionObserver((entries) => {
    const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
    if (visible[0]) setCurrent(visible[0].target.id);
  }, { rootMargin: '-28% 0px -55% 0px', threshold: [0.1, 0.4] });
  sections.forEach((s) => spy.observe(s));
}

/* ---------- Traffic scene ---------- */

const SCENES = {
  ok: { key: 'Ok', glyph: 'ok', gate: 'closed', pipe: 'ok', main: 'on-tunnel', up: 'on-tunnel', direct: '',
    route: 'r-tunnel', color: 'var(--tunnel)', lamp: 'var(--tunnel)', chip: 'chip-tunnel' },
  leak: { key: 'Leak', glyph: 'off', gate: 'hidden', pipe: 'broken', main: 'on-leak', up: '', direct: 'on-leak',
    route: 'r-direct', color: 'var(--leak)', lamp: 'var(--tunnel)', chip: 'chip-leak',
    bubble: { bg: 'var(--leak)', fg: '#fff', textKey: 'scnLeakBubble' } },
  hold: { key: 'Hold', glyph: 'lost', gate: 'closed', pipe: 'broken', main: '', up: '', direct: '',
    route: 'r-blocked', color: 'var(--ink-3)', lamp: 'var(--paper-2)', chip: 'chip-hold', toast: true },
  disabled: { key: 'Disabled', glyph: 'disabled', gate: 'open', pipe: 'idle', main: 'on-pause', up: '', direct: 'on-pause',
    route: 'r-direct', color: 'var(--pause)', lamp: 'var(--pause)', chip: 'chip-pause',
    bubble: { bg: 'var(--pause)', fg: '#16161B', textKey: 'scnDisabledBubble' } },
};
const ORDER = ['ok', 'leak', 'hold', 'disabled'];

function setupScene() {
  const svg = $('svg.net');
  if (!svg) return;
  const NS = 'http://www.w3.org/2000/svg';
  const routes = {};
  $$('path[id^="r-"]', svg).forEach((p) => { routes[p.id] = { el: p, len: p.getTotalLength() }; });
  const layer = $('#pkts');
  const bounce = $('#bounce');
  const bounce2 = $('#bounce-2');
  const buttons = $$('.seg button');
  const autoBtn = $('#autoplay');
  const bubbleText = $('#bubble-text');
  let current = 'ok';
  let packets = [];
  let spawnAcc = 0;
  let lanAcc = 0;
  let bounceT = 1;
  let auto = !isReducedMotion();
  let autoTimer = null;
  let inView = true;
  const running = () => inView && !document.hidden;

  const cls = (el, base, extra) => el.setAttribute('class', extra ? `${base} ${extra}` : base);

  function fitBubble() {
    try {
      const bb = bubbleText.getBBox();
      const r = $('#bubble-bg');
      r.setAttribute('x', bb.x - 16); r.setAttribute('width', bb.width + 32);
      r.setAttribute('y', bb.y - 9); r.setAttribute('height', bb.height + 18);
      r.setAttribute('rx', (bb.height + 18) / 2);
    } catch { /* not rendered yet */ }
  }

  function makePacket(route, color, duration) {
    const el = document.createElementNS(NS, 'circle');
    el.setAttribute('r', route === 'r-lan' ? 4 : 5.5);
    el.style.fill = color;
    layer.appendChild(el);
    return { el, route, t: 0, duration };
  }
  function place(p) {
    const r = routes[p.route];
    const pt = r.el.getPointAtLength(Math.min(p.t, 1) * r.len);
    p.el.setAttribute('cx', pt.x);
    p.el.setAttribute('cy', pt.y);
  }
  function drawStatic() {
    const s = SCENES[current];
    const n = s.route === 'r-blocked' ? 3 : 7;
    for (let i = 0; i < n; i += 1) { const p = makePacket(s.route, s.color, 1); p.t = (i + 0.5) / n; place(p); packets.push(p); }
    for (let i = 0; i < 2; i += 1) { const p = makePacket('r-lan', 'var(--ink-3)', 1); p.t = (i + 0.5) / 2; place(p); packets.push(p); }
  }

  function renderText() {
    const s = SCENES[current];
    const chip = $('#verdict-chip');
    chip.className = `chip ${s.chip}`;
    chip.textContent = t(`scn${s.key}Chip`);
    $('#verdict-title').textContent = t(`scn${s.key}Title`);
    $('#verdict-body').textContent = t(`scn${s.key}Body`);
    if (s.bubble) {
      bubbleText.textContent = t(s.bubble.textKey);
      fitBubble();
    }
    autoBtn.textContent = t(auto ? 'autoplayOn' : 'autoplayOff');
  }

  function apply(key) {
    current = key;
    const s = SCENES[key];
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scn === key)));
    $('#mb-glyph').dataset.state = s.glyph;
    $('#mb-slot').classList.toggle('is-hot', s.glyph !== 'off');
    const gate = $('#gate');
    gate.classList.toggle('is-hidden', s.gate === 'hidden');
    gate.classList.toggle('is-open', s.gate === 'open');
    $('#gate-lamp').style.fill = s.lamp;
    const pipe = $('#pipe');
    cls(pipe, 'pipe', s.pipe === 'broken' ? 'is-broken' : '');
    pipe.style.opacity = s.pipe === 'idle' ? 0.35 : 1;
    $('#pipe-label').style.opacity = s.pipe === 'ok' ? 1 : 0.45;
    $('#crack').style.opacity = s.pipe === 'broken' ? 1 : 0;
    cls($('#w-main'), 'wire', s.main);
    cls($('#w-tunnel'), 'wire', s.up);
    cls($('#w-direct'), 'wire', s.direct);
    const bubble = $('#bubble');
    bubble.classList.toggle('is-on', Boolean(s.bubble));
    if (s.bubble) {
      $('#bubble-bg').style.fill = s.bubble.bg;
      bubbleText.style.fill = s.bubble.fg;
    }
    $('#toast').classList.toggle('is-on', Boolean(s.toast));
    renderText();
    packets.forEach((p) => p.el.remove());
    packets = [];
    if (isReducedMotion()) drawStatic();
  }

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(now - last, 64);
    last = now;
    if (running() && !isReducedMotion()) {
      const s = SCENES[current];
      spawnAcc += dt;
      lanAcc += dt;
      if (spawnAcc > (s.route === 'r-blocked' ? 400 : 230)) {
        spawnAcc = 0;
        packets.push(makePacket(s.route, s.color, s.route === 'r-tunnel' ? 2050 : s.route === 'r-blocked' ? 860 : 1850));
      }
      if (lanAcc > 1080) { lanAcc = 0; packets.push(makePacket('r-lan', 'var(--ink-3)', 880)); }
      packets = packets.filter((p) => {
        p.t += dt / p.duration;
        if (p.t >= 1) {
          if (p.route === 'r-blocked') bounceT = 0;
          p.el.remove();
          return false;
        }
        place(p);
        return true;
      });
      if (bounceT < 1) {
        bounceT = Math.min(1, bounceT + dt / 460);
        bounce.setAttribute('r', 4 + 17 * bounceT);
        bounce.setAttribute('opacity', (1 - bounceT).toFixed(3));
        if (bounce2) {
          const b2 = Math.max(0, (bounceT - 0.16) / 0.84);
          bounce2.setAttribute('r', 4 + 26 * b2);
          bounce2.setAttribute('opacity', b2 > 0 ? ((1 - b2) * 0.55).toFixed(3) : '0');
        }
      }
    }
    requestAnimationFrame(tick);
  }

  function setAuto(on) {
    auto = on;
    autoBtn.textContent = t(on ? 'autoplayOn' : 'autoplayOff');
    clearInterval(autoTimer);
    if (on) {
      autoTimer = setInterval(() => {
        if (running()) apply(ORDER[(ORDER.indexOf(current) + 1) % ORDER.length]);
      }, 6000);
    }
  }

  buttons.forEach((b) => b.addEventListener('click', () => { setAuto(false); apply(b.dataset.scn); }));
  autoBtn.addEventListener('click', () => setAuto(!auto));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; }).observe(svg);
  }
  addEventListener('resize', () => requestAnimationFrame(fitBubble));
  listeners.push(renderText);

  apply('ok');
  setAuto(auto);
  requestAnimationFrame(tick);
}

/* ---------- Capabilities tabs (ARIA tablist + hidden="until-found" + beforematch) ---------- */

function setupCapabilitiesTabs() {
  const tablist = $('.cap-tablist');
  if (!tablist) return;
  const tabs = $$('[role="tab"]', tablist);
  const panels = tabs.map((tab) => $(`[role="tabpanel"][aria-labelledby="${tab.id}"]`));

  function selectTab(target, focusTab = false) {
    tabs.forEach((tab, idx) => {
      const active = tab === target;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      tab.toggleAttribute('focusgroupstart', active);
      const panel = panels[idx];
      if (!panel) return;
      if (active) {
        panel.hidden = false;
      } else {
        panel.hidden = 'until-found';
      }
    });
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (focusTab) target.focus();
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', (event) => {
      let nextIdx = null;
      if (event.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') nextIdx = 0;
      else if (event.key === 'End') nextIdx = tabs.length - 1;
      if (nextIdx !== null) {
        event.preventDefault();
        selectTab(tabs[nextIdx], true);
      }
    });
  });

  panels.forEach((panel, idx) => {
    panel?.addEventListener('beforematch', () => selectTab(tabs[idx]));
  });
}

/* ---------- A day with Tunnel Whisper ---------- */

const DAY = [
  { glyph: 'ok', clock: '09:05' },
  { glyph: 'lost', clock: '11:47' },
  { glyph: 'ok', clock: '11:48' },
  { glyph: 'ok', clock: '14:30' },
  { glyph: 'disabled', clock: '15:10' },
  { glyph: 'unknown', clock: '16:10', warn: true },
  { glyph: 'ok', clock: '18:20' },
];

function glyphSvg(state) {
  return `<svg class="glyph" viewBox="0 0 24 24" data-state="${state}" aria-hidden="true"><rect class="base" x="2" y="20.5" width="20" height="1.6" rx=".8"/><rect class="post" x="4" y="7.5" width="3" height="13.5" rx="1"/><rect class="arm" x="7" y="10" width="15" height="3" rx="1.5"/><path class="arm-dash" d="M8 11.5H21.5"/><circle class="lamp" cx="5.5" cy="4" r="2"/></svg>`;
}

function setupDay() {
  const pop = $('#pop');
  if (!pop) return;
  let active = 0;
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function show(i) {
    active = i;
    const d = DAY[i];
    $('#day-glyph').dataset.state = d.glyph;
    $('#day-clock').textContent = d.clock;
    const head = el('div', 'pop-head');
    head.insertAdjacentHTML('beforeend', glyphSvg(d.glyph));
    const titles = el('div');
    const title = el('div', 'pop-title', t(`pop${i}Title`));
    if (d.warn) title.style.color = 'var(--leak-text)';
    titles.append(title, el('div', 'pop-sub', t(`pop${i}Sub`)));
    head.appendChild(titles);
    const rows = t(`pop${i}Rows`).split('|').map((pair) => {
      const [k, v] = pair.split('=');
      const row = el('div', 'pop-row');
      row.append(el('span', '', k), el('span', '', v));
      return row;
    });
    pop.replaceChildren(head, ...rows, el('div', 'pop-btn', t(`pop${i}Btn`)));
    $$('.step').forEach((s) => s.classList.toggle('is-active', Number(s.dataset.i) === i));
  }
  listeners.push(() => show(active));
  show(0);
  $$('.step').forEach((s) => {
    s.addEventListener('click', () => show(Number(s.dataset.i)));
  });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) show(Number(e.target.dataset.i)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    $$('.step').forEach((s) => io.observe(s));
  }
}

/* ---------- Interactive rule precedence probe ---------- */

const PROBES = {
  nas: { target: 0, msgKey: 'probeMatchNas' },
  printer: { target: 1, msgKey: 'probeMatchPrinter' },
  airdrop: { target: 2, msgKey: 'probeMatchAirdrop' },
  drop: { target: 4, msgKey: 'probeMatchDrop' },
};

function setupRuleProbe() {
  const ladder = $('.ladder');
  const buttons = $$('.probe-btn');
  const output = $('#probe-result');
  if (!ladder || !buttons.length || !output) return;
  const rungs = $$('.rung', ladder);
  let activeProbe = null;
  let timers = [];

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function renderResult() {
    output.textContent = activeProbe ? t(PROBES[activeProbe].msgKey) : t('probeIdle');
  }

  function runProbe(key) {
    clearTimers();
    if (activeProbe === key) {
      activeProbe = null;
      ladder.classList.remove('is-tracing');
      rungs.forEach((r) => r.classList.remove('is-checking', 'is-matched'));
      buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      renderResult();
      return;
    }
    activeProbe = key;
    const { target } = PROBES[key];
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.probe === key)));
    ladder.classList.add('is-tracing');
    rungs.forEach((r) => r.classList.remove('is-checking', 'is-matched'));

    if (isReducedMotion()) {
      rungs[target]?.classList.add('is-matched');
      renderResult();
      return;
    }
    for (let step = 0; step <= target; step += 1) {
      timers.push(setTimeout(() => {
        rungs.forEach((r) => r.classList.remove('is-checking'));
        if (step < target) {
          rungs[step]?.classList.add('is-checking');
        } else {
          rungs[target]?.classList.add('is-matched');
          renderResult();
        }
      }, step * 115));
    }
  }

  buttons.forEach((b) => b.addEventListener('click', () => runProbe(b.dataset.probe)));
  listeners.push(renderResult);
}

/* ---------- Exclusive <details name="faq"> fallback for older browsers ---------- */

if (!Object.hasOwn(HTMLDetailsElement.prototype, 'name')) {
  document.addEventListener('toggle', (event) => {
    const details = event.target;
    if (!(details instanceof HTMLDetailsElement) || !details.open || !details.hasAttribute('name')) return;
    const name = CSS.escape(details.getAttribute('name'));
    for (const other of $$(`details[name="${name}"]`)) {
      if (other !== details) other.open = false;
    }
  }, { capture: true });
}

/* ---------- Copy verification commands ---------- */

function setupCopyButton() {
  const btn = $('#copy-verify');
  const code = $('#verify-code');
  if (!btn || !code) return;
  let resetTimer = null;

  btn.addEventListener('click', async () => {
    const text = code.textContent || '';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try { document.execCommand('copy'); } catch { /* noop */ }
      area.remove();
    }
    btn.textContent = t('copiedBtn');
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => { btn.textContent = t('copyBtn'); }, 1800);
  });
}

setupScene();
setupCapabilitiesTabs();
setupDay();
setupRuleProbe();
setupScrollSpy();
setupCopyButton();
applyLanguage(detectLanguage());
