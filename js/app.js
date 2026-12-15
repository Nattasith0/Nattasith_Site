/* Portfolio app: renders every page from content/en.json and content/th.json.
   No dependencies. Works on index.html (home) and project.html (case study). */
(() => {
  'use strict';
  const PAGE = document.body.dataset.page; // "home" | "project"
  const LANGS = ['en', 'th'];
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Documents that open in the preview window. The page pictures are in assets/docs/,
  // made from the PDF files. If a PDF changes, make its pictures again and check these numbers.
  const DOCS = { resume: { pages: 1, height: 1910 }, portfolio: { pages: 5, height: 1909 } };

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode: ignore */ } },
  };
  const params = new URLSearchParams(location.search);
  const pick = (list, ...cands) => cands.find((c) => list.includes(c)) || list[0];
  let lang = pick(LANGS, params.get('lang'), store.get('lang'), (navigator.language || '').toLowerCase().startsWith('th') ? 'th' : 'en');
  const cache = {};
  let observers = [];
  let cleanups = [];

  /* ---------- helpers ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const todo = (s) => (String(s).includes('[TODO') ? `<span class="todo">${esc(s)}</span>` : esc(s));
  const THAI = /[฀-๿]/;
  const svgPaths = {
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
    box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/>',
    chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    layout: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>',
    linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/>',
    flow: '<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>',
  };
  const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${svgPaths[name]}</svg>`;
  const LOGO = { 'Figma': 'figma', 'JavaScript': 'javascript', 'Python': 'python', 'Unity': 'unity', 'GitHub': 'github', 'Trello': 'trello', 'VS Code': 'vscode', 'Claude': 'claude', 'Antigravity': 'antigravity' };
  const LINE = { 'Screen design': 'layout', 'User flow': 'flow', 'SQL': 'database', 'AR Foundation': 'box', 'ARCore': 'scan', 'ChatGPT': 'chat' };
  const skillIcon = (n) => (LOGO[n] ? `<img src="assets/logos/${LOGO[n]}.svg" alt="" width="22" height="22" loading="lazy">` : icon(LINE[n] || 'box'));

  async function load(l) {
    if (!cache[l]) {
      const res = await fetch(`content/${l}.json`);
      if (!res.ok) throw new Error(`Cannot load content/${l}.json`);
      cache[l] = await res.json();
    }
    return cache[l];
  }

  /* ---------- shared header / footer ---------- */
  function header(c) {
    const u = c.ui;
    const links = c.nav.map((n, i) => [n, ['top', 'about', 'projects', 'skills', 'contact'][i]]);
    const here = PAGE === 'home';
    const nav = links.map(([n, id]) => {
      const href = here ? (id === 'top' ? '#top' : `#${id}`) : `index.html#${id === 'top' ? '' : id}`;
      const cur = (PAGE === 'project' && id === 'projects') ? ' aria-current="page"' : '';
      return `<a href="${href}" data-nav="${id}"${cur}>${esc(n)}</a>`;
    }).join('');
    const seg = (name, labels, values, active) => `<div class="seg" role="group" aria-label="${esc(name)}">${labels.map((l, i) =>
      `<button type="button" data-lang="${values[i]}" aria-pressed="${values[i] === active}"${THAI.test(l) ? ' lang="th"' : ''}>${esc(l)}</button>`).join('')}</div>`;
    return `<a class="skip" href="#main">${esc(u.skip)}</a>
<header class="site-header"><div class="wrap bar">
  <a class="logo t-display" href="${here ? '#top' : 'index.html'}" aria-label="Nattasith">NATTASITH</a>
  <button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav" aria-label="${esc(u.menu)}">${icon('menu')}</button>
  <nav class="nav" id="nav" aria-label="${esc(u.menu)}">${nav}</nav>
  <div class="switches">
    ${seg(u.langName, ['EN', 'ไทย'], ['en', 'th'], lang)}
  </div>
</div><div class="progress" aria-hidden="true"></div></header>`;
  }

  /* ---------- home sections ---------- */
  function hero(c) {
    const h = c.hero;
    return `<section class="hero" id="top" aria-labelledby="hero-name"><div class="wrap hero-grid">
  <div class="hero-copy">
    <p class="pill">${esc(h.label)}</p>
    <h1 class="hero-name t-display" id="hero-name"><span>${esc(h.name.split(' ')[0])}</span> <span>${esc(h.name.split(' ').slice(1).join(' '))}</span></h1>
    <p class="hero-th" lang="th">${esc(h.thaiName)}</p>
    <p class="hero-intro">${esc(h.intro)}</p>
    <div class="btns">
      <a class="btn btn-primary" href="#projects">${esc(h.viewProjects)}</a>
      <a class="btn btn-outline" data-resume data-doc="resume" aria-haspopup="dialog" href="${esc(c.contact.resumeFile)}">${icon('eye')}${esc(h.resume)}</a>
      <a class="btn btn-outline" data-doc="portfolio" aria-haspopup="dialog" href="${esc(c.contact.portfolioFile)}">${icon('eye')}${esc(h.portfolio)}</a>
    </div>
  </div>
  <div class="hero-photo" data-follow><div class="glow" aria-hidden="true"></div>
    <img src="assets/profile/nattasith.jpg" alt="${esc(c.ui.photoAlt)}" width="880" height="924" fetchpriority="high"></div>
</div></section>`;
  }

  function about(c) {
    const a = c.about;
    const val = (v) => (v.includes('@') ? `<a href="mailto:${esc(v)}">${esc(v)}</a>` : /^github\.com\//i.test(v) ? `<a href="https://${esc(v)}" target="_blank" rel="noopener">${esc(v)}</a>` : esc(v));
    const info = Object.entries(a.info).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${val(v)}</dd>`).join('');
    const certs = a.certificates.items.map((i) => `<div class="cert"><strong>${esc(i.name)}</strong><p>${esc(i.date)}</p></div>`).join('');
    return `<section id="about" aria-labelledby="about-title"><div class="wrap">
  <h2 class="h2 t-head section-title" id="about-title">${esc(a.title)}</h2>
  <div class="about-top">
    <p class="about-bio reveal">${esc(a.bio)}</p>
    <div class="card looking reveal"><p class="label">${esc(a.looking.title)}</p><h3>${esc(a.looking.heading)}</h3><p>${esc(a.looking.text)}</p></div>
  </div>
  <div class="about-cards reveal">
    <div class="card"><p class="label">${esc(a.infoTitle)}</p><dl class="info">${info}</dl></div>
    <div class="card"><p class="label">${esc(a.education.title)}</p><h3>${esc(a.education.degree)}</h3><p>${esc(a.education.university)}</p><p>${esc(a.education.years)}</p></div>
    <div class="card"><p class="label">${esc(a.certificates.title)}</p>${certs}</div>
  </div>
</div></section>`;
  }

  function projects(c) {
    const p = c.projects;
    const cards = p.items.map((it) => {
      const imgs = (it.kind === 'web' ? it.images.slice(0, 1) : it.images);
      const media = imgs.map((im) => `<img src="assets/${esc(im.src)}" alt="${esc(im.alt)}" loading="lazy" decoding="async">`).join('');
      const chips = it.tools.map((t) => `<li class="chip">${todo(t)}</li>`).join('');
      const badge = it.status ? `<span class="badge">${esc(p.statusInProgress)}</span>` : '';
      return `<li><article class="project-card reveal">
  <div class="pc-media" data-kind="${esc(it.kind)}">${media}</div>
  <div class="pc-body">
    <div class="pc-head"><h3 class="pc-title">${esc(it.title)}</h3>${badge}</div>
    <p class="pc-sum">${esc(it.summary)}</p>
    <p class="pc-role">${todo(it.role)}</p>
    <ul class="chips" aria-label="${esc(c.ui.tools)}">${chips}</ul>
    <p class="pc-link"><a class="btn btn-outline" href="project.html?p=${esc(it.id)}" aria-label="${esc(p.readCaseStudy)}: ${esc(it.title)}">${esc(p.readCaseStudy)}</a></p>
  </div></article></li>`;
    }).join('');
    return `<section id="projects" aria-labelledby="projects-title"><div class="wrap">
  <h2 class="h2 t-head section-title" id="projects-title">${esc(p.title)}</h2>
  <ul class="projects-list">${cards}</ul>
  <div class="projects-foot"><p>${esc(p.moreOnGithub)}</p><a class="btn btn-outline" href="${esc(p.seeAllUrl)}" target="_blank" rel="noopener">${esc(p.seeAll)}</a></div>
</div></section>`;
  }

  function skills(c) {
    const s = c.skills;
    const body = s.groups.map((g) => `<div class="skill-card reveal"><h3>${esc(g.name)}</h3><ul>${g.items.map((n) => `<li><span class="sk-ico">${skillIcon(n)}</span>${esc(n)}</li>`).join('')}</ul></div>`).join('');
    return `<section id="skills" aria-labelledby="skills-title"><div class="wrap">
  <h2 class="h2 t-head section-title" id="skills-title">${esc(s.title)}</h2>
  <div class="skills-grid">${body}</div>
</div></section>`;
  }

  function footer(c) {
    const k = c.contact;
    return `<footer class="site-footer" id="contact" aria-labelledby="contact-title"><div class="wrap"><div class="contact-box">
  <div class="contact-text">
    <h2 class="h2 t-head" id="contact-title">${esc(k.title)}</h2>
    <p class="lead">${esc(k.sub)}</p>
    <p class="intern">${esc(k.internship)}</p>
  </div>
  <div class="contact-row">
    <a class="contact-link" href="mailto:${esc(k.email)}" aria-label="${esc(c.ui.emailAria)}"><span class="ci">${icon('mail')}</span><span><small>${esc(k.emailLabel)}</small><b>${esc(k.email)}</b></span></a>
    <a class="contact-link" href="${esc(k.github)}" target="_blank" rel="noopener" aria-label="${esc(c.ui.githubAria)}"><span class="ci"><img src="assets/logos/github.svg" alt="" width="20" height="20"></span><span><small>GitHub</small><b>${esc(k.github.replace('https://', ''))}</b></span></a>
    <a class="contact-link" href="${esc(k.linkedin)}" target="_blank" rel="noopener" aria-label="${esc(c.ui.linkedinAria)}"><span class="ci">${icon('linkedin')}</span><span><small>LinkedIn</small><b>${esc(k.linkedin.replace('https://www.', '').replace(/\/$/, ''))}</b></span></a>
    <a class="btn btn-primary" data-resume data-doc="resume" aria-haspopup="dialog" href="${esc(k.resumeFile)}">${icon('eye')}${esc(k.resume)}</a>
  </div>
</div></div></footer>`;
  }

  /* ---------- case study page ---------- */
  function renderItems(items) {
    return items.map((it) => {
      const [kind] = it;
      if (kind === 'p') return `<p>${todo(it[1])}</p>`;
      if (kind === 'label') return `<p class="lab">${esc(it[1])}</p>`;
      if (kind === 'flow') return `<ol class="flow" aria-label="flow">${it[1].map((s, i, a) => `<li class="step"><i>${i + 1}</i>${esc(s)}</li>${i < a.length - 1 ? '<li class="sep" aria-hidden="true">›</li>' : ''}`).join('')}</ol>`;
      if (kind === 'cards') return `<div class="cards" style="--cols:${it[2] || 2}">${it[1].map(([t, d]) => `<div class="card${it[3] ? ' big' : ''}"><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join('')}</div>`;
      if (kind === 'lists') return `<div class="lists">${it[1].map(([t, li]) => `<div class="card"><p class="label">${esc(t)}</p><ul>${li.map((x) => `<li>${todo(x)}</li>`).join('')}</ul></div>`).join('')}</div>`;
      return '';
    }).join('');
  }

  function caseStudy(c) {
    const id = params.get('p');
    const list = c.projects.items;
    const idx = list.findIndex((p) => p.id === id);
    if (idx < 0) return `<section><div class="wrap cs-head"><p>${esc(c.ui.notFound)}</p><p><a href="index.html#projects">${esc(c.ui.back)}</a></p></div></section>`;
    const p = list[idx], cs = c.caseStudies[id], next = list[(idx + 1) % list.length], u = c.ui;
    document.title = `${p.title} | ${c.ui.caseStudyOf} | Nattasith Manochai`;
    const btns = [p.github ? `<a class="btn btn-outline" href="${esc(p.github)}" target="_blank" rel="noopener">${esc(u.github)}</a>` : '', p.figma ? `<a class="btn btn-outline" href="${esc(p.figma)}" target="_blank" rel="noopener">${esc(u.figma)}</a>` : ''].join('');
    const cover = (p.kind === 'web' ? p.images : p.images).map((im) => `<img src="assets/${esc(im.src)}" alt="${esc(im.alt)}" decoding="async">`).join('');
    const sec = ['problem', 'design', 'build', 'result'].map((k, i) => `<section class="cs-sec reveal" aria-labelledby="cs-${k}"><div class="cs-sec-label"><span class="num" aria-hidden="true">${i + 1}</span><h2 id="cs-${k}">${esc(u.sections[i])}</h2></div><div class="cs-body">${renderItems(cs[k])}</div></section>`).join('');
    return `<article>
<div class="wrap cs-head">
  <a class="cs-back" href="index.html#projects">${icon('back')}${esc(u.back)}</a>
  <h1 class="cs-title">${esc(p.title)}</h1>
  <p class="cs-sub">${esc(p.summary)}</p>
  <dl class="meta"><div><dt>${esc(u.role)}</dt><dd>${todo(cs.meta.role)}</dd></div><div><dt>${esc(u.team)}</dt><dd>${todo(cs.meta.team)}</dd></div><div><dt>${esc(u.tools)}</dt><dd>${todo(cs.meta.tools)}</dd></div><div><dt>${esc(u.status)}</dt><dd>${todo(cs.meta.status)}</dd></div></dl>
  <div class="btns" style="margin-top:24px">${btns}</div>
  <div class="cs-cover${p.images.length === 1 ? ' one' : ''}" data-kind="${esc(p.kind)}">${cover}</div>
</div>
<div class="wrap cs-sections">${sec}
  ${cs.learned.length ? `<section class="cs-learned"><h2>${esc(u.learned)}</h2>${cs.learned.map((x) => `<p>${todo(x)}</p>`).join('')}</section>` : ''}
</div>
<p class="cs-next wrap"><a class="btn btn-outline" href="project.html?p=${esc(next.id)}">${esc(u.next)}${esc(next.title)}</a></p>
</article>`;
  }

  /* ---------- effects ---------- */
  function setupReveal() {
    document.querySelectorAll('.section-title').forEach((h) => h.classList.add('reveal'));
    // Cards in the same grid appear one after another (small delay by position).
    document.querySelectorAll('.projects-list, .skills-grid').forEach((g) => [...g.children].forEach((k, i) => k.style.setProperty('--i', i % 4)));
    const els = [...document.querySelectorAll('.reveal')];
    if (reduceMotion.matches || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('is-in')); return; }
    const io = new IntersectionObserver((ents) => ents.forEach((e) => { if (e.isIntersecting) { const t = e.target; t.classList.add('is-in'); io.unobserve(t); setTimeout(() => t.classList.add('done'), 1200); } }), { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
    els.forEach((e) => io.observe(e));
    observers.push(io);
  }

  // Pause looping animations when the section is not on screen (keeps the page light).
  function setupOffscreenPause() {
    if (reduceMotion.matches || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((ents) => ents.forEach((e) => e.target.classList.toggle('offscreen', !e.isIntersecting)), { rootMargin: '120px' });
    document.querySelectorAll('.hero, .contact-box .intern, .card.looking').forEach((e) => io.observe(e));
    observers.push(io);
  }

  // Photo follows the mouse a little (max 10px). Only for real mice, never with reduced motion.
  function setupFollow() {
    const target = document.querySelector('[data-follow] img');
    if (!target || reduceMotion.matches || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let raf = 0, x = 0, y = 0;
    const move = (ev) => {
      x = (ev.clientX / innerWidth - 0.5) * 20; y = (ev.clientY / innerHeight - 0.5) * 20;
      if (!raf) raf = requestAnimationFrame(() => { target.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; raf = 0; });
    };
    addEventListener('pointermove', move, { passive: true });
    cleanups.push(() => removeEventListener('pointermove', move));
  }

  // Resume buttons: if the PDF is not uploaded yet, show it as disabled instead of a broken link.
  function checkResume(c) {
    const links = [...document.querySelectorAll('[data-resume]')];
    if (!links.length) return;
    fetch(c.contact.resumeFile, { method: 'HEAD' }).then((r) => {
      if (r.ok) return;
      links.forEach((a) => { a.setAttribute('aria-disabled', 'true'); a.removeAttribute('download'); a.setAttribute('href', '#'); a.setAttribute('title', c.ui.resumeSoon); a.addEventListener('click', (e) => e.preventDefault()); });
    }).catch(() => { /* offline or file:// : leave the link as it is */ });
  }

  // Thin bar in the header that fills as you scroll down the page.
  function setupProgress() {
    const bar = document.querySelector('.progress');
    if (!bar) return; // not an animation: it only follows the scroll position, so it stays on with reduced motion
    let raf = 0;
    const upd = () => { raf = 0; const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h).toFixed(4) : 0})`; };
    const on = () => { if (!raf) raf = requestAnimationFrame(upd); };
    addEventListener('scroll', on, { passive: true }); addEventListener('resize', on);
    cleanups.push(() => { removeEventListener('scroll', on); removeEventListener('resize', on); cancelAnimationFrame(raf); });
    upd();
  }

  // Menu links (#about, #projects ...) glide to the section with easing instead of jumping.
  // The user asked for this glide to stay on even when system animations are off,
  // so it ignores prefers-reduced-motion. The page fade and all other effects still obey it.
  function initGlobalMotion() {
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    let raf = 0;
    const cancel = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; root.style.scrollBehavior = ''; } };
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const href = a.getAttribute('href');
      if (href.startsWith('#')) {
        const id = decodeURIComponent(href.slice(1));
        const t = id === 'top' || !id ? document.body : document.getElementById(id);
        if (!t) return;
        e.preventDefault();
        const max = document.documentElement.scrollHeight - innerHeight;
        const to = id === 'top' || !id ? 0 : Math.min(max, Math.max(0, t.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(t).scrollMarginTop) || 0)));
        const from = scrollY, dist = to - from;
        if (Math.abs(dist) < 2) return;
        cancel();
        const dur = Math.min(1100, Math.max(450, Math.abs(dist) * 0.45)), t0 = performance.now();
        root.style.scrollBehavior = 'auto';
        const step = (now) => {
          const p = Math.min(1, (now - t0) / dur);
          scrollTo(0, from + dist * ease(p));
          if (p < 1) { raf = requestAnimationFrame(step); return; }
          cancel(); history.replaceState(null, '', href);
          if (t !== document.body) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
        };
        raf = requestAnimationFrame(step);
        return;
      }
      // Moving to another page of this site: fade out first.
      if (!reduceMotion.matches && !a.target && !a.hasAttribute('download') && a.origin === location.origin && /\.html$/.test(a.pathname) && a.pathname !== location.pathname) {
        e.preventDefault();
        root.classList.add('is-leaving');
        setTimeout(() => { location.href = a.href; }, 220);
      }
    });
    ['wheel', 'touchstart', 'keydown'].forEach((n) => addEventListener(n, cancel, { passive: true }));
    addEventListener('pageshow', (e) => { if (e.persisted) root.classList.remove('is-leaving'); });
  }

  function setupNavSpy() {
    if (PAGE !== 'home' || !('IntersectionObserver' in window)) return;
    const links = [...document.querySelectorAll('.nav a[data-nav]')];
    const mark = (id) => links.forEach((a) => (a.dataset.nav === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    let section = 'top', inFooter = false;
    const io = new IntersectionObserver((ents) => ents.forEach((e) => {
      if (!e.isIntersecting) return;
      section = e.target.id;
      if (!inFooter) mark(section);
    }), { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main > section[id]').forEach((s) => io.observe(s));
    // The footer (contact) is short, so it counts as "current" once most of it is on screen.
    const foot = document.getElementById('contact');
    if (foot) {
      const fo = new IntersectionObserver((ents) => ents.forEach((e) => { inFooter = e.isIntersecting; mark(inFooter ? 'contact' : section); }), { threshold: 0.6 });
      fo.observe(foot);
      observers.push(fo);
    }
    observers.push(io);
  }

  /* ---------- document preview window ---------- */
  // Shows the pages of the resume or portfolio first; the visitor downloads the PDF from there.
  function openDoc(c, kind, opener) {
    const u = c.ui, doc = DOCS[kind], file = c.contact[`${kind}File`], title = u[`${kind}Title`];
    const count = (n) => u.pageOf.replace('{n}', n).replace('{total}', doc.pages);
    const pages = Array.from({ length: doc.pages }, (_, i) =>
      `<img src="assets/docs/${kind}-${lang}-${i + 1}.jpg" alt="${esc(`${title}, ${count(i + 1)}`)}" width="1350" height="${doc.height}"${i ? ' loading="lazy"' : ''} decoding="async">`).join('');
    const dlg = document.createElement('dialog');
    dlg.className = 'doc-dialog';
    dlg.setAttribute('aria-labelledby', 'doc-title');
    dlg.innerHTML = `<div class="doc-window">
  <h2 class="doc-title" id="doc-title">${esc(title)}</h2>
  <p class="doc-count">${esc(count(1))}</p>
  <a class="btn btn-primary doc-download" href="${esc(file)}" download>${icon('download')}${esc(u.download)}</a>
  <button class="doc-close" type="button" aria-label="${esc(u.close)}" autofocus>${icon('x')}</button>
  <div class="doc-pages" tabindex="0" role="region" aria-label="${esc(title)}">${pages}</div>
</div>`;
    const box = dlg.querySelector('.doc-pages'), counter = dlg.querySelector('.doc-count');
    // The page counter shows the page that covers the middle of the window.
    box.addEventListener('scroll', () => {
      const mid = box.getBoundingClientRect().top + box.clientHeight / 2;
      const n = [...box.children].filter((img) => img.getBoundingClientRect().top <= mid).length;
      counter.textContent = count(Math.max(1, n));
    }, { passive: true });
    dlg.querySelector('.doc-close').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); // click outside the window
    dlg.addEventListener('close', () => { dlg.remove(); opener.focus({ preventScroll: true }); });
    document.body.appendChild(dlg);
    dlg.showModal();
  }

  function setupDocs(c) {
    if (typeof HTMLDialogElement !== 'function') return; // old browser: the link opens the PDF
    document.querySelectorAll('[data-doc]').forEach((a) => a.addEventListener('click', (e) => {
      if (a.getAttribute('aria-disabled') === 'true' || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openDoc(c, a.dataset.doc, a);
    }));
  }

  /* ---------- render ---------- */
  async function render() {
    cleanups.forEach((f) => f()); cleanups = [];
    observers.forEach((o) => o.disconnect()); observers = [];
    const c = await load(lang);
    root.lang = lang;
    if (PAGE === 'home') { document.title = c.ui.pageTitle; const m = document.querySelector('meta[name="description"]'); if (m) m.content = c.ui.pageDesc; }
    const main = PAGE === 'home' ? hero(c) + about(c) + projects(c) + skills(c) : caseStudy(c);
    document.getElementById('app').innerHTML = `${header(c)}<main id="main">${main}</main>${footer(c)}`;
    bind(c);
    setupReveal(); setupOffscreenPause(); setupFollow(); setupNavSpy(); setupProgress(); setupDocs(c); checkResume(c);
  }

  function bind(c) {
    const app = document.getElementById('app');
    app.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => { if (lang !== b.dataset.lang) { lang = b.dataset.lang; store.set('lang', lang); keepScroll(render); } }));
    const btn = app.querySelector('.menu-btn'), nav = app.querySelector('#nav');
    const close = () => { nav.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); btn.innerHTML = icon('menu'); };
    btn.addEventListener('click', () => { const open = nav.classList.toggle('is-open'); btn.setAttribute('aria-expanded', String(open)); btn.innerHTML = icon(open ? 'x' : 'menu'); });
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('is-open')) { close(); btn.focus(); } }, { once: true });
  }

  async function keepScroll(fn) {
    const y = scrollY; const focusSel = document.activeElement && document.activeElement.dataset ? Object.entries(document.activeElement.dataset).map(([k, v]) => `[data-${k}="${v}"]`)[0] : null;
    await fn();
    scrollTo({ top: y, behavior: 'instant' });
    if (focusSel) { const el = document.querySelector(`.seg button${focusSel}`); if (el) el.focus({ preventScroll: true }); }
  }

  initGlobalMotion();
  render().catch((err) => {
    document.getElementById('app').innerHTML = `<p style="padding:24px;font-family:sans-serif">Could not load the page content. If you opened this file directly, start a local server (see README). <br><small>${esc(err.message)}</small></p>`;
  });
})();
