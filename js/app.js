/* Router, application shell and global event handling. */
(function () {
  const WB = window.WB;
  const U = WB.ui;
  const { state, get: S, do: A, DATA_KEY, LIVE_CONTRACT } = WB.store;
  const { esc, btn, icon, c } = U;

  const NAV_KEY = 'workbridge.sidebar';
  let lastPath = null;
  let lastHash = null;
  let current = null;
  let railExpanded = false; // sidebar choice while on full-width screens

  /* ---------- navigation model ---------- */
  function navItems(role) {
    const id = state.session.userId;
    const unread = S.unreadMessages(role, id);
    if (role === 'worker') {
      const mine = S.contractsFor('worker', id);
      const waiting = S.pendingInvitations(id) + mine.filter((k) => k.status === 'Offer Sent' || (LIVE_CONTRACT.includes(k.status) && k.milestones.some((m) => m.status === 'Revision Requested'))).length;
      return [
        ['dashboard', 'Home', 'house'], ['jobs', 'Find Jobs', 'search'], ['contractors', 'Companies', 'building-2'],
        ['contracts', 'My Jobs', 'hard-hat', waiting], ['messages', 'Messages', 'message-circle', unread], ['profile', 'My Profile', 'user']
      ];
    }
    const contracts = S.contractsFor('contractor', id);
    const review = contracts.filter((k) => (LIVE_CONTRACT.includes(k.status) && k.milestones.some((m) => m.status === 'Submitted')) || k.status === 'Changes Requested' || k.amendment).length;
    return [
      ['dashboard', 'Home', 'house'], ['workers', 'Find Workers', 'user-search'],
      ['jobs', 'My Jobs', 'briefcase', state.applications.filter((a) => a.contractorId === id && a.status === 'Submitted').length],
      ['contracts', 'My Workers', 'hard-hat', review], ['messages', 'Messages', 'message-circle', unread], ['profile', 'Company Profile', 'building-2']
    ];
  }
  const prefix = () => (state.session.role === 'contractor' ? 'contractor' : 'worker');
  const isActive = (key) => current && current.nav === key;

  function sidebarCollapsed() {
    let v = null;
    try { v = localStorage.getItem(NAV_KEY); } catch (e) { /* ignore */ }
    return v ? v === 'collapsed' : window.innerWidth < 1280;
  }

  function navList(items, compact) {
    return `<ul class="space-y-0.5">${items.map(([key, label, ic, count]) => {
      const on = isActive(key);
      return `<li><a href="#/${prefix()}/${key}" ${on ? 'aria-current="page"' : ''} ${compact ? `title="${label}"` : ''} class="group relative flex items-center gap-3 rounded-[10px] px-3 min-h-[40px] text-sm font-medium transition-colors ${compact ? 'justify-center' : ''} ${on ? 'bg-side-on text-side-ontext' : 'text-side-text hover:bg-side-hover hover:text-side-strong'}">
        ${on ? '<span class="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-brand-500" aria-hidden="true"></span>' : ''}
        <span class="inline-flex transition-transform ${on ? '' : 'group-hover:translate-x-0.5'}">${icon(ic, 'w-[18px] h-[18px]')}</span><span class="${compact ? 'sr-only' : 'flex-1 truncate'}">${label}</span>
        ${count ? `<span class="${compact ? 'absolute top-0.5 right-1' : ''} min-w-[19px] h-[19px] px-1.5 rounded-full bg-brand-600 text-white text-[10px] font-semibold flex items-center justify-center">${count}<span class="sr-only"> pending</span></span>` : ''}
      </a></li>`;
    }).join('')}</ul>`;
  }

  const sideBtn = 'inline-flex items-center justify-center rounded-[10px] text-side-text hover:bg-side-hover hover:text-side-strong transition-colors';

  function roleSwitch(compact) {
    const other = state.session.role === 'worker' ? 'Contractor' : 'Worker';
    if (compact) return `<button type="button" data-action="switch-role" class="w-full min-h-[40px] ${sideBtn}" title="Switch to ${other}" aria-label="Switch to ${other}">${icon('repeat', 'w-[18px] h-[18px]')}</button>`;
    return `<button type="button" data-action="switch-role" class="w-full !justify-start gap-3 px-3 min-h-[40px] text-sm font-medium ${sideBtn}">${icon('repeat', 'w-[18px] h-[18px]')}<span>Switch to ${other}</span></button>`;
  }

  function sidebar(compact, drawer) {
    const toggle = compact ? 'Expand sidebar' : 'Collapse sidebar';
    return `
      <div class="flex items-center h-16 shrink-0 border-b border-side-line text-side-strong ${compact ? 'justify-center px-2' : 'justify-between pl-4 pr-2'}">
        <a href="#/" aria-label="WorkBridge home">${U.logo(compact)}</a>
        ${drawer ? `<button type="button" data-action="drawer-close" aria-label="Close menu" class="w-10 h-10 ${sideBtn}">${icon('x', 'w-5 h-5')}</button>` : compact ? '' : `<button type="button" data-action="toggle-sidebar" aria-label="${toggle}" title="${toggle}" class="w-9 h-9 ${sideBtn}">${icon('panel-left-close', 'w-[18px] h-[18px]')}</button>`}
      </div>
      <nav class="flex-1 overflow-y-auto wb-noscrollbar p-3" aria-label="${state.session.role === 'worker' ? 'Worker' : 'Contractor'} navigation">
        ${state.session.role === 'contractor' ? `<a href="#/contractor/post-job" ${compact ? 'title="Post a Job" aria-label="Post a Job"' : ''} class="mb-3 flex items-center justify-center gap-2 rounded-[10px] bg-brand-600 hover:bg-brand-500 text-white font-medium text-sm min-h-[44px] transition-colors">${icon('plus', 'w-[18px] h-[18px]')}${compact ? '' : '<span>Post a Job</span>'}</a>` : ''}
        ${navList(navItems(state.session.role), compact)}
      </nav>
      <div class="p-3 border-t border-side-line space-y-1">
        ${compact && !drawer ? `<button type="button" data-action="toggle-sidebar" aria-label="${toggle}" title="${toggle}" class="w-full min-h-[40px] ${sideBtn}">${icon('panel-left-open', 'w-[18px] h-[18px]')}</button>` : ''}
        ${roleSwitch(compact)}
      </div>`;
  }

  function header(title) {
    const role = state.session.role; const me = S.me(); const p = prefix(); const w = role === 'worker';
    const unread = S.unreadNotifications(role, me.id);
    const notes = S.notificationsFor(role, me.id).slice(0, 5);
    const item = (href, ic, label) => `<a href="${href}" class="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">${icon(ic)}${label}</a>`;
    const action = (name, ic, label) => `<button type="button" data-action="${name}" class="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 text-left">${icon(ic)}${label}</button>`;
    return `<header class="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 flex items-center gap-2 sm:gap-3 px-3 sm:px-6">
      ${U.iconBtn('menu', 'Open menu', { action: 'drawer-open', cls: 'lg:hidden' })}
      <div class="min-w-0 flex-1 text-base font-semibold truncate">${esc(title)}</div>
      <div class="ml-auto flex items-center gap-1 sm:gap-2">
        ${WB.i18n.switcher()}
        <div class="sm:relative" data-menu-wrap>
          ${U.iconBtn('bell', `Notifications${unread ? `, ${unread} unread` : ''}`, { action: 'toggle-menu', badge: unread, data: { menu: 'notes' } })}
          <div id="menu-notes" data-menu class="hidden absolute left-2 right-2 top-[60px] sm:left-auto sm:right-0 sm:top-12 sm:w-[360px] ${c.card} !shadow-xl overflow-hidden z-40">
            <div class="flex items-center justify-between px-4 py-3 border-b border-slate-100"><span class="text-sm font-semibold">Notifications</span>${unread ? `<button type="button" data-action="read-all" class="${c.link} !text-xs">Mark all as read</button>` : ''}</div>
            ${notes.length ? `<ul class="divide-y divide-slate-100 max-h-[60vh] overflow-y-auto wb-scroll">${notes.map((n) => WB.noteRow(n, true)).join('')}</ul>` : '<p class="px-4 py-8 text-center text-sm text-slate-500">No notifications</p>'}
            <a href="#/${p}/notifications" class="block text-center py-3 border-t border-slate-100 ${c.link}">View all</a>
          </div>
        </div>
        <div class="relative" data-menu-wrap>
          <button type="button" data-action="toggle-menu" data-menu="profile" aria-label="Profile menu" aria-haspopup="true" aria-expanded="false" class="flex items-center gap-2 rounded-[10px] p-1 sm:pr-2 hover:bg-slate-100">${U.avatar(me, 'sm')}<span class="hidden sm:flex items-center gap-1 text-sm font-medium"><span class="hidden lg:inline">${esc((w ? me.name : me.contactName).split(' ')[0])}</span>${icon('chevron-down', 'w-4 h-4 text-slate-400')}</span></button>
          <div id="menu-profile" data-menu class="hidden absolute right-0 top-12 w-60 ${c.card} !shadow-xl p-2 z-40">
            <div class="px-3 py-2 border-b border-slate-100 mb-1"><div class="text-sm font-semibold truncate">${esc(w ? me.name : me.contactName)}</div><div class="text-xs text-slate-500 truncate">${w ? 'Worker' : esc(me.company)}</div></div>
            ${item(`#/${p}/profile`, 'user', 'Profile')}
            ${item(`#/${p}/settings`, 'settings', 'Settings')}
            ${item(`#/${p}/help`, 'life-buoy', 'Help')}
            ${action('switch-role', 'repeat', `Switch to ${w ? 'Contractor' : 'Worker'}`)}
            <div class="border-t border-slate-100 my-1"></div>
            ${action('sign-out', 'log-out', 'Sign Out')}
          </div>
        </div>
      </div>
    </header>`;
  }

  function bottomNav() {
    const items = navItems(state.session.role);
    const keys = state.session.role === 'worker' ? [['dashboard', 'Home'], ['jobs', 'Jobs'], ['contracts', 'My Jobs'], ['messages', 'Messages']] : [['dashboard', 'Home'], ['workers', 'Workers'], ['jobs', 'My Jobs'], ['messages', 'Messages']];
    return `<nav class="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white border-t border-slate-200 grid grid-cols-5" aria-label="Quick navigation">
      ${keys.map(([key, label]) => { const it = items.find((i) => i[0] === key); const on = isActive(key); return `<a href="#/${prefix()}/${key}" ${on ? 'aria-current="page"' : ''} class="relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${on ? 'text-brand-700' : 'text-slate-500'}">${on ? '<span class="absolute top-0 w-8 h-[3px] rounded-b-full bg-brand-600" aria-hidden="true"></span>' : ''}${icon(it[2], 'w-5 h-5')}${label}${it[3] ? `<span class="absolute top-1.5 left-1/2 ml-1.5 min-w-[16px] h-4 px-1 rounded-full bg-brand-600 text-white text-[10px] flex items-center justify-center">${it[3]}</span>` : ''}</a>`; }).join('')}
      <button type="button" data-action="drawer-open" class="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500">${icon('menu', 'w-5 h-5')}More</button>
    </nav>`;
  }

  /* ---------- motion ---------- */
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let motionTimer = null;
  function animate(host, className) {
    host.classList.add(className);
    clearTimeout(motionTimer);
    motionTimer = setTimeout(() => host.classList.remove('wb-enter', 'wb-swap'), 1100);
  }
  /* Dashboard figures count up once. The real value is restored by a timer even
     if animation frames never run (for example in a background tab). */
  function countUp(host) {
    if (calm()) return;
    host.querySelectorAll('[data-count]').forEach((el) => {
      const final = el.textContent;
      const target = Number(final.replace(/[^0-9.]/g, ''));
      if (!target) return;
      const money = final.startsWith('₹');
      const format = (n) => `${money ? '₹' : ''}${Math.round(n).toLocaleString('en-IN')}`;
      const start = performance.now();
      const done = () => { el.textContent = final; };
      const step = (now) => {
        const t = Math.min(1, (now - start) / 700);
        if (t >= 1 || !el.isConnected) return done();
        el.textContent = format(target * (1 - Math.pow(1 - t, 3)));
        return requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      setTimeout(done, 900);
    });
  }

  /* ---------- routing ---------- */
  /* Workers live under #/worker/…, contractors under #/contractor/…
     Old short links (#/w/…, #/c/…) are moved to the new address. */
  const LEGACY = { w: 'worker', c: 'contractor' };
  function upgradeLegacyHash() {
    const m = location.hash.match(/^#\/(w|c)(\/.*|$)/);
    if (!m) return false;
    location.replace(`#/${LEGACY[m[1]]}${m[2] || '/dashboard'}`);
    return true;
  }

  function parse() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [path, qs] = raw.split('?');
    const query = {};
    new URLSearchParams(qs || '').forEach((v, k) => { query[k] = v; });
    return { path: path.replace(/\/+$/, ''), query };
  }

  function match(path) {
    if (WB.pages[path]) return { render: WB.pages[path], params: {} };
    const parts = path.split('/');
    for (const pattern of Object.keys(WB.pages)) {
      const p = pattern.split('/');
      if (p.length !== parts.length) continue;
      const params = {};
      if (p.every((seg, i) => { if (seg.startsWith(':')) { params[seg.slice(1)] = decodeURIComponent(parts[i]); return true; } return seg === parts[i]; })) return { render: WB.pages[pattern], params };
    }
    return null;
  }

  WB.notFound = (message, href, label) => ({
    title: 'Not found', nav: '',
    html: U.emptyCard('compass', message, '', btn(label, { variant: 'primary', href }))
  });

  function render() {
    if (upgradeLegacyHash()) return;
    const { path, query } = parse();
    const samePath = path === lastPath;
    const scrollY = window.scrollY;
    const root = path.split('/')[0];
    const app = document.getElementById('app');

    if (root === 'worker' || root === 'contractor') {
      if (state.session.role !== root) A.setRole(root);
      if (!path.includes('/')) { location.replace(`#/${root}/dashboard`); return; }
    }
    if (!samePath && !path.startsWith('contractor/post-job')) WB.resetWizard();

    const found = match(path);
    if (!found) {
      if (!state.session.role) { location.replace('#/'); return; }
      current = WB.notFound('Page not found', `#/${prefix()}/dashboard`, 'Go to Dashboard');
    } else current = found.render(found.params, query);

    lastPath = path;
    // Animate arrivals only; re-rendering after an action must not replay them.
    const arriving = location.hash !== lastHash;
    lastHash = location.hash;
    document.documentElement.dataset.theme = current.bare ? 'neutral' : state.session.role || 'neutral';
    document.title = current.bare ? 'WorkBridge' : `${current.title} · WorkBridge`;

    if (current.bare) {
      app.innerHTML = current.html;
      if (current.mount) current.mount(app);
    } else {
      const compact = current.fullBleed ? !railExpanded : sidebarCollapsed();
      app.innerHTML = `
        <div class="min-h-screen lg:flex">
          <aside class="hidden lg:flex sticky top-0 h-screen shrink-0 flex-col bg-side border-r border-side-line transition-[width] duration-200 ${compact ? 'w-[76px]' : 'w-[248px]'}">${sidebar(compact)}</aside>
          <div class="flex-1 min-w-0">
            ${header(current.title)}
            <main id="main" tabindex="-1" class="focus:outline-none ${current.fullBleed ? 'pb-16 md:pb-0' : 'px-4 py-5 sm:px-6 sm:py-6 lg:px-8 pb-24 md:pb-10'}"><div class="${current.fullBleed ? '' : 'max-w-[1320px] mx-auto'}" id="page"></div></main>
          </div>
        </div>
        <div id="drawer" class="hidden fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div class="absolute inset-0 bg-slate-900/45 wb-fade" data-action="drawer-close"></div>
          <aside class="wb-drawer relative h-full w-[280px] max-w-[85vw] bg-side flex flex-col shadow-2xl">${sidebar(false, true)}</aside>
        </div>
        ${bottomNav()}`;
      // A fresh host per render means page listeners never pile up.
      const host = document.getElementById('page');
      host.innerHTML = current.html;
      const finder = document.getElementById('global-search');
      if (finder) finder.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = e.target.elements.q.value.trim();
        if (!q) return U.toast('Type something to search for.', 'info');
        return WB.nav(`#/${prefix()}/search?q=${encodeURIComponent(q)}`);
      });
      if (arriving && !current.fullBleed) animate(host, samePath ? 'wb-swap' : 'wb-enter');
      if (current.mount) current.mount(host);
      if (arriving && !samePath) countUp(host);
    }
    U.icons();

    const tab = app.querySelector('[data-tabs] [aria-current="page"]');
    if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - tab.parentElement.offsetLeft - 16;
    window.scrollTo({ top: samePath ? scrollY : 0, behavior: 'instant' });
  }

  WB.refresh = render;
  WB.nav = (hash) => {
    U.modal.closeAll();
    if (location.hash === hash) render(); else location.hash = hash;
  };

  /* ---------- global interactions ---------- */
  function closeMenus(except) {
    document.querySelectorAll('[data-menu][id]').forEach((m) => { if (m !== except) m.classList.add('hidden'); });
    document.querySelectorAll('button[data-menu]').forEach((b) => { if (!except || `menu-${b.dataset.menu}` !== except.id) b.setAttribute('aria-expanded', 'false'); });
  }
  function drawer(open) {
    const d = document.getElementById('drawer');
    if (!d) return;
    if (open) {
      d.classList.remove('hidden', 'wb-leaving');
      document.body.style.overflow = 'hidden';
      d.querySelector('[aria-label="Close menu"]').focus();
    } else if (!d.classList.contains('hidden')) {
      d.classList.add('wb-leaving');
      document.body.style.overflow = '';
      setTimeout(() => { if (d.classList.contains('wb-leaving')) d.classList.add('hidden'); }, 180);
    }
  }

  WB.action('skip', (el, e) => { e.preventDefault(); const m = document.getElementById('main'); if (m) m.focus(); });
  WB.action('drawer-open', () => drawer(true));
  WB.action('drawer-close', () => drawer(false));
  WB.action('toggle-sidebar', () => {
    if (current.fullBleed) { railExpanded = !railExpanded; return render(); }
    const next = sidebarCollapsed() ? 'expanded' : 'collapsed';
    try { localStorage.setItem(NAV_KEY, next); } catch (e) { /* ignore */ }
    return render();
  });
  WB.action('toggle-menu', (el) => {
    const menu = document.getElementById(`menu-${el.dataset.menu}`);
    const open = menu.classList.contains('hidden');
    closeMenus(menu);
    menu.classList.toggle('hidden', !open);
    el.setAttribute('aria-expanded', String(open));
  });
  WB.action('open-search', () => WB.nav(`#/${prefix()}/search`));
  WB.action('switch-role', () => {
    const next = state.session.role === 'worker' ? 'contractor' : 'worker';
    drawer(false);
    A.setRole(next);
    WB.nav(next === 'worker' ? '#/worker/dashboard' : '#/contractor/dashboard');
  });
  WB.action('sign-out', () => { A.setRole(null); WB.nav('#/'); });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-menu-wrap]')) closeMenus();
    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      const fn = WB.actions[actionEl.dataset.action];
      if (fn && !actionEl.disabled) {
        if (actionEl.tagName === 'A' || actionEl.closest('a')) e.preventDefault();
        // Choosing a menu item closes the menu and returns focus to its button.
        const inside = actionEl.dataset.action !== 'toggle-menu' && actionEl.closest('div[data-menu]');
        if (inside) { const opener = inside.closest('[data-menu-wrap]').querySelector('button[data-menu]'); closeMenus(); opener.focus({ preventScroll: true }); }
        fn(actionEl, e);
      }
      return;
    }
    const link = e.target.closest('a[href^="#/"]');
    if (link) {
      // Re-selecting the current page still closes overlays.
      if (link.getAttribute('href') === location.hash) { e.preventDefault(); U.modal.closeAll(); drawer(false); closeMenus(); }
      return;
    }
    const card = e.target.closest('[data-href]');
    if (card && !e.target.closest('a, button, input, select, textarea, label, [data-menu-wrap]') && !String(window.getSelection())) WB.nav(card.dataset.href);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || U.modal.isOpen()) return;
    const open = document.querySelector('[data-menu][id]:not(.hidden)');
    if (open) { const b = document.querySelector(`button[data-menu="${open.id.replace('menu-', '')}"]`); closeMenus(); if (b) b.focus(); }
    drawer(false);
  });

  window.addEventListener('hashchange', () => { U.modal.closeAll(); document.body.style.overflow = ''; render(); });
  window.addEventListener('resize', () => { if (window.innerWidth >= 1024) { const d = document.getElementById('drawer'); if (d && !d.classList.contains('hidden')) drawer(false); } });

  // Keep two open tabs (e.g. one per role) in step.
  window.addEventListener('storage', (e) => {
    if (e.key !== DATA_KEY) return;
    A.reload();
    if (!U.modal.isOpen() && !(current && current.keepForm)) render();
  });

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  WB.store.save();
  render();
})();
