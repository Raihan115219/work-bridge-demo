/* Design system: formatting, components, forms, modals and toasts. */
(function () {
  const WB = window.WB;

  /* registries used by every page module */
  WB.pages = {};
  WB.actions = {};
  WB.cards = {};
  WB.page = (pattern, render) => { WB.pages[pattern] = render; };
  WB.action = (name, fn) => { WB.actions[name] = fn; };

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- formatting ---------- */
  const money = (n) => `$${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  /* Pay units are written in Hindi directly, so every card reads the same
     ("$34/घंटा") instead of whatever wording Google Translate picks each time. */
  const UNITS = { en: { Hourly: '/hr', Daily: '/day', 'Fixed price': ' fixed' }, hi: { Hourly: '/घंटा', Daily: '/दिन', 'Fixed price': ' कुल' } };
  const unitOf = (type) => (UNITS[WB.i18n && WB.i18n.current() === 'hi' ? 'hi' : 'en'][type] || '');
  const rate = (value, type) => `${money(value)}${unitOf(type)}`;
  const payRange = (job) => (Number(job.rateMin) === Number(job.rateMax) ? rate(job.rateMax, job.paymentType) : `${money(job.rateMin)}–${money(job.rateMax)}${unitOf(job.paymentType)}`);

  function toDate(v) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d); }
    return new Date(v);
  }
  const date = (v) => {
    if (!v) return 'Not set';
    const d = toDate(v);
    const opts = { month: 'short', day: 'numeric' };
    if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
    return d.toLocaleDateString('en-US', opts);
  };
  const time = (v) => new Date(v).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const dateTime = (v) => `${date(v)}, ${time(v)}`;
  function ago(v) {
    const s = Math.max(0, (Date.now() - new Date(v).getTime()) / 1000);
    if (s < 60) return 'Just now';
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
    return date(v);
  }
  const todayStr = (offset) => {
    const d = new Date(); d.setDate(d.getDate() + (offset || 0));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const plural = (n, word, many) => `${n} ${n === 1 ? word : many || `${word}s`}`;
  const lines = (text) => String(text || '').split('\n').map((s) => s.trim()).filter(Boolean);

  /* ---------- class recipes ---------- */
  const c = {
    card: 'bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(16,27,54,0.04)]',
    input: 'block w-full rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-sm text-ink placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 min-h-[40px] disabled:bg-slate-50 disabled:text-slate-500',
    label: 'block text-sm font-medium text-slate-700 mb-1.5',
    link: 'text-sm font-medium text-brand-700 hover:text-brand-900 hover:underline underline-offset-2',
    muted: 'text-sm text-slate-500'
  };

  const BTN = {
    base: 'inline-flex items-center justify-center gap-2 rounded-[10px] font-medium transition active:scale-[0.97] disabled:active:scale-100 disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap',
    primary: 'bg-brand-600 text-white hover:bg-brand-700 border border-brand-600',
    secondary: 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 hover:border-slate-400',
    ghost: 'text-slate-600 border border-transparent hover:bg-slate-100 hover:text-ink',
    soft: 'bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100 hover:border-brand-300',
    danger: 'bg-red-600 text-white border border-red-600 hover:bg-red-700',
    dangerOutline: 'bg-white text-red-700 border border-red-200 hover:bg-red-50',
    success: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    sm: 'text-[13px] px-3 min-h-[34px]',
    md: 'text-sm px-4 min-h-[40px]',
    lg: 'text-[15px] px-5 min-h-[46px]'
  };

  const icon = (name, cls) => `<i data-lucide="${name}" class="${cls || 'w-4 h-4'} shrink-0" aria-hidden="true"></i>`;

  function attrs(obj) {
    return Object.entries(obj || {}).filter(([, v]) => v !== undefined && v !== null && v !== false).map(([k, v]) => (v === true ? k : `${k}="${esc(v)}"`)).join(' ');
  }

  /** btn('Apply', { variant, size, icon, action, id, href, type, disabled, cls, label, data }) */
  function btn(label, o) {
    o = o || {};
    const cls = `${BTN.base} ${BTN[o.variant || 'secondary']} ${BTN[o.size || 'md']} ${o.cls || ''}`;
    const data = {};
    Object.entries(o.data || {}).forEach(([k, v]) => { data[`data-${k}`] = v; });
    const common = Object.assign({ 'data-action': o.action, 'data-id': o.id, 'aria-label': o.label, title: o.title }, data);
    const inner = `${o.icon ? icon(o.icon) : ''}${label ? `<span>${esc(label)}</span>` : ''}`;
    if (o.href) return `<a href="${esc(o.href)}" class="${cls}" ${attrs(common)}>${inner}</a>`;
    return `<button type="${o.type || 'button'}" class="${cls}" ${attrs(Object.assign(common, { disabled: o.disabled }))}>${inner}</button>`;
  }
  function iconBtn(name, label, o) {
    o = o || {};
    const data = {};
    Object.entries(o.data || {}).forEach(([k, v]) => { data[`data-${k}`] = v; });
    return `<button type="${o.type || 'button'}" class="relative inline-flex items-center justify-center w-10 h-10 rounded-[10px] text-slate-600 hover:bg-slate-100 hover:text-ink ${o.cls || ''}" ${attrs(Object.assign({ 'aria-label': label, title: label, 'data-action': o.action, 'data-id': o.id, 'aria-pressed': o.pressed }, data))}>${icon(name, o.iconCls || 'w-[18px] h-[18px]')}${o.badge ? `<span class="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-red-600 text-white text-[10px] font-semibold flex items-center justify-center">${o.badge > 9 ? '9+' : o.badge}</span>` : ''}</button>`;
  }

  /* ---------- identity ---------- */
  const COLORS = {
    indigo: 'bg-indigo-100 text-indigo-800', amber: 'bg-amber-100 text-amber-800', teal: 'bg-teal-100 text-teal-800', emerald: 'bg-emerald-100 text-emerald-800',
    orange: 'bg-orange-100 text-orange-800', rose: 'bg-rose-100 text-rose-800', sky: 'bg-sky-100 text-sky-800', slate: 'bg-slate-200 text-slate-700'
  };
  const SIZES = { xs: 'w-7 h-7 text-[10px]', sm: 'w-9 h-9 text-xs', md: 'w-11 h-11 text-sm', lg: 'w-14 h-14 text-base', xl: 'w-20 h-20 text-xl' };
  function initials(name) { return String(name || '?').split(/\s+/).filter((p) => /[a-z0-9]/i.test(p[0] || '')).slice(0, 2).map((p) => p[0].toUpperCase()).join(''); }
  function avatar(entity, size) {
    if (!entity) return '';
    const isCompany = !!entity.company;
    const shape = isCompany ? 'rounded-xl' : 'rounded-full';
    const s = SIZES[size || 'md'];
    if (entity.logo) return `<img src="${esc(entity.logo)}" alt="" class="${s} ${shape} object-cover border border-slate-200 shrink-0">`;
    return `<span class="${s} ${shape} ${COLORS[entity.color] || COLORS.indigo} notranslate inline-flex items-center justify-center font-semibold shrink-0" translate="no" aria-hidden="true">${esc(initials(entity.company || entity.name))}</span>`;
  }

  /* ---------- status badges: icon + text, never colour alone ---------- */
  const TONES = {
    blue: 'bg-blue-50 text-blue-800 border-blue-200', indigo: 'bg-brand-50 text-brand-800 border-brand-200', violet: 'bg-violet-50 text-violet-800 border-violet-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200', green: 'bg-emerald-50 text-emerald-800 border-emerald-200', red: 'bg-red-50 text-red-700 border-red-200', gray: 'bg-slate-100 text-slate-700 border-slate-200'
  };
  const STATUS = {
    Submitted: ['blue', 'send'], New: ['blue', 'sparkle'], 'Under Review': ['amber', 'eye'], Shortlisted: ['violet', 'star'], Discussion: ['indigo', 'message-circle'], 'In Discussion': ['indigo', 'message-circle'],
    'Offer Received': ['amber', 'file-text'], 'Offer Sent': ['amber', 'file-text'], Accepted: ['green', 'check-circle-2'], Hired: ['green', 'check-circle-2'], Declined: ['red', 'x-circle'], Withdrawn: ['gray', 'undo-2'],
    Pending: ['amber', 'clock'], Active: ['green', 'play-circle'], Draft: ['gray', 'pencil'], Paused: ['amber', 'pause-circle'], Closed: ['gray', 'lock'],
    'Changes Requested': ['violet', 'message-square-diff'], 'Work Submitted': ['blue', 'upload'], 'Revision Requested': ['amber', 'rotate-ccw'], Completed: ['green', 'badge-check'], Cancelled: ['red', 'ban'], Approved: ['green', 'check-circle-2'],
    'Available now': ['green', 'circle-check'], 'Available next week': ['blue', 'calendar'], 'Limited availability': ['amber', 'clock'], 'Not available': ['gray', 'circle-slash'],
    'Offer pending': ['amber', 'file-text'], 'Active contract': ['green', 'play-circle'], 'Contract completed': ['green', 'badge-check'], 'Changes requested': ['violet', 'message-square-diff'], 'Invitation pending': ['amber', 'mail'], 'Job inquiry': ['gray', 'help-circle'],
    Verified: ['blue', 'badge-check'], 'Pending review': ['amber', 'clock'], 'Not verified': ['gray', 'shield-alert']
  };
  /* Plain words for statuses. The stored status never changes; only what people read.
     [worker wording, contractor wording] where the two sides see it differently. */
  const SAY = {
    Submitted: ['Sent', 'To check'], 'Under Review': 'Seen', Discussion: 'Talking', 'In Discussion': 'Talking',
    'Offer Received': 'Offer', 'Offer Sent': ['New offer', 'Offer sent'], 'Changes Requested': 'Changes asked',
    'Work Submitted': ['Waiting approval', 'Check work'], 'Revision Requested': ['Needs fix', 'Fix asked'],
    Pending: 'Waiting', Paused: 'Paused', Closed: 'Closed', Active: 'Active',
    'Available now': 'Available', 'Available next week': 'Next week', 'Limited availability': 'Limited', 'Not available': 'Busy',
    'Pending review': 'Checking'
  };
  function say(status) {
    const v = SAY[status];
    if (!v) return status;
    if (!Array.isArray(v)) return v;
    return WB.store && WB.store.state.session.role === 'contractor' ? v[1] : v[0];
  }
  function badge(status, label) {
    const [tone, ic] = STATUS[status] || ['gray', 'circle'];
    return `<span class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[tone]}">${icon(ic, 'w-3.5 h-3.5')}${esc(label || say(status))}</span>`;
  }
  const verified = (isVerified, short) => (isVerified
    ? `<span class="inline-flex items-center gap-1 text-xs font-medium text-blue-700" title="Verified">${icon('badge-check', 'w-4 h-4')}${short ? '<span class="sr-only">Verified</span>' : 'Verified'}</span>`
    : `<span class="inline-flex items-center gap-1 text-xs font-medium text-slate-500" title="Not yet verified">${icon('shield-alert', 'w-4 h-4')}${short ? '<span class="sr-only">Not verified</span>' : 'Not verified'}</span>`);
  const stars = (r, count) => `<span class="inline-flex items-center gap-1 text-sm text-slate-700 whitespace-nowrap"><i data-lucide="star" class="w-4 h-4 text-amber-500 fill-amber-400" aria-hidden="true"></i><span class="font-medium">${Number(r).toFixed(1)}</span>${count != null ? `<span class="text-slate-500">(${count})</span>` : ''}<span class="sr-only">out of 5 rating</span></span>`;
  const tag = (t) => `<span class="inline-flex items-center rounded-md bg-slate-100 text-slate-700 px-2 py-1 text-xs font-medium">${esc(t)}</span>`;
  const tags = (list, max) => `<div class="flex flex-wrap gap-1.5">${list.slice(0, max || list.length).map(tag).join('')}${max && list.length > max ? `<span class="inline-flex items-center px-1 text-xs text-slate-500">+${list.length - max}</span>` : ''}</div>`;
  const meta = (ic, text) => `<span class="inline-flex items-center gap-1.5 text-sm text-slate-600">${icon(ic, 'w-4 h-4 text-slate-400')}<span>${esc(text)}</span></span>`;

  /* ---------- layout blocks ---------- */
  /* The app header already shows the page name, so the page heading is only
     visible when it carries something new (greeting, job or contract title). */
  const pageHeader = (title, sub, actions, o) => {
    const buttons = actions ? `<div class="flex flex-col sm:flex-row gap-2 shrink-0">${actions}</div>` : '';
    if (o && o.show) {
      return `<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div class="min-w-0"><h1 class="text-xl font-semibold tracking-tight">${esc(title)}</h1>${sub ? `<p class="mt-1 text-sm text-slate-500">${esc(sub)}</p>` : ''}</div>${buttons}</div>`;
    }
    return `<h1 class="sr-only">${esc(title)}</h1>${buttons ? `<div class="flex sm:justify-end mb-4 [&>div]:w-full sm:[&>div]:w-auto">${buttons}</div>` : ''}`;
  };

  const section = (title, body, o) => {
    o = o || {};
    return `<section class="${c.card} ${o.cls || ''}">
      ${title ? `<div class="flex items-center justify-between gap-3 px-4 sm:px-5 pt-4 pb-3"><h2 class="text-base font-semibold">${esc(title)}</h2>${o.action || ''}</div>` : ''}
      <div class="${o.bodyCls != null ? o.bodyCls : 'px-4 sm:px-5 pb-4 sm:pb-5'} ${title ? '' : 'pt-4 sm:pt-5'}">${body}</div>
    </section>`;
  };

  const stat = (label, value, ic, href) => `
    <a href="${href}" class="${c.card} wb-lift p-4 sm:p-5 block">
      <div class="flex items-center justify-between gap-2 min-h-[32px]"><span class="text-[13px] font-medium text-slate-500 leading-snug">${esc(label)}</span><span class="hidden sm:inline-flex w-8 h-8 rounded-lg bg-brand-50 text-brand-600 items-center justify-center shrink-0">${icon(ic)}</span></div>
      <div class="mt-1 text-2xl font-semibold tracking-tight tabular-nums" data-count>${esc(value)}</div>
    </a>`;

  const empty = (ic, title, text, action) => `
    <div class="flex flex-col items-center text-center px-6 py-8">
      <span class="w-11 h-11 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center">${icon(ic, 'w-5 h-5')}</span>
      <h3 class="mt-3 text-sm font-medium">${esc(title)}</h3>
      ${action ? `<div class="mt-4 flex flex-wrap justify-center gap-2">${action}</div>` : ''}
    </div>`;
  const emptyCard = (...args) => `<div class="${c.card}">${empty(...args)}</div>`;

  /** items: [{key, label, count}] rendered as links: base?tab=key.
      Empty tabs are left out (the first one and the open one always show). */
  const tabs = (items, active, base, flush) => `
    <div class="min-w-0 ${flush ? '' : 'mb-5'}"><nav class="inline-flex max-w-full gap-1 overflow-x-auto wb-noscrollbar rounded-xl border border-slate-200 bg-white p-1 align-top" aria-label="Status filter" data-tabs>
      ${items.filter((t, i) => i === 0 || t.count || t.key === active).map((t) => { const on = t.key === active; return `<a href="${base}?tab=${encodeURIComponent(t.key)}" ${on ? 'aria-current="page"' : ''} class="shrink-0 inline-flex items-center gap-2 rounded-lg px-3 min-h-[34px] text-[13px] font-medium transition-colors ${on ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-ink'}">${esc(t.label || t.key)}${t.count ? `<span class="rounded-md px-1.5 min-w-[20px] text-center text-[11px] ${on ? 'bg-white/20' : 'bg-slate-100 text-slate-500'}">${t.count}</span>` : ''}</a>`; }).join('')}
    </nav></div>`;

  /* ---------- card grids ---------- */
  /** Filters on the left, page actions on the right. */
  const toolbar = (left, right) => `<div class="flex flex-col lg:flex-row lg:items-center gap-3 mb-5"><div class="flex-1 min-w-0">${left}</div>${right ? `<div class="flex flex-col sm:flex-row gap-2 shrink-0">${right}</div>` : ''}</div>`;
  const grid = (cards) => `<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" data-stagger>${cards.join('')}</div>`;
  const tile = (body, o) => {
    o = o || {};
    return `<article class="${c.card} wb-card wb-lift p-5 flex flex-col min-w-0 ${o.cls || ''}" ${o.href ? `data-href="${o.href}"` : ''}>${body}</article>`;
  };
  const tileFoot = (content) => `<div class="mt-auto pt-4"><div class="flex items-center gap-2 border-t border-slate-100 pt-4">${content}</div></div>`;
  /** Up to three headline numbers: [[label, value], ...] */
  const figures = (list) => `<dl class="grid grid-cols-3 rounded-xl bg-slate-50 divide-x divide-slate-200/70">${list.map(([label, value]) => `<div class="flex flex-col-reverse items-center py-2.5 px-1 min-w-0"><dt class="text-[11px] text-slate-500 truncate">${esc(label)}</dt><dd class="text-base font-semibold tabular-nums">${esc(value)}</dd></div>`).join('')}</dl>`;
  const quote = (text) => `<div class="rounded-xl bg-slate-50 px-3.5 py-3"><p class="h-12 text-sm leading-6 text-slate-700 wb-clamp-2 break-words">${esc(text)}</p></div>`;
  /** Filled segments out of total. */
  const steps = (done, total, label) => `<div class="flex gap-1" role="img" aria-label="${esc(label)}">${Array.from({ length: total }, (_, i) => `<span class="h-1.5 flex-1 rounded-full overflow-hidden bg-slate-100">${i < done ? '<span class="wb-meter block h-full bg-brand-600"></span>' : ''}</span>`).join('')}</div>`;
  const CATEGORY_ICON = { Construction: 'hard-hat', 'Electrical Work': 'zap', Plumbing: 'wrench', Cleaning: 'sparkles', Painting: 'paint-roller', Landscaping: 'trees', Moving: 'truck', 'General Maintenance': 'hammer', Carpentry: 'ruler', HVAC: 'wind', 'Warehouse / Logistics': 'package' };
  const categoryIcon = (category) => CATEGORY_ICON[category] || 'briefcase';
  const jobIcon = (category) => `<span class="w-11 h-11 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0" title="${esc(category)}">${icon(CATEGORY_ICON[category] || 'briefcase', 'w-5 h-5')}</span>`;
  /** Overflow menu. items: [{label, icon, href | action, id, danger}] */
  function menu(key, label, items) {
    const list = items.filter(Boolean);
    if (!list.length) return '';
    const row = (x) => {
      const cls = `w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-left ${x.danger ? 'text-red-700 hover:bg-red-50' : 'text-slate-700 hover:bg-slate-100'}`;
      return x.href ? `<a href="${x.href}" class="${cls}">${icon(x.icon)}${esc(x.label)}</a>` : `<button type="button" data-action="${x.action}" data-id="${esc(x.id)}" class="${cls}">${icon(x.icon)}${esc(x.label)}</button>`;
    };
    return `<div class="relative shrink-0" data-menu-wrap>
      <button type="button" data-action="toggle-menu" data-menu="${key}" aria-haspopup="true" aria-expanded="false" aria-label="${esc(label)}" title="More" class="inline-flex items-center justify-center w-[34px] h-[34px] rounded-[10px] border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 hover:border-slate-400 transition">${icon('ellipsis')}</button>
      <div id="menu-${key}" data-menu class="hidden absolute right-0 bottom-[42px] w-52 ${c.card} !shadow-xl p-1.5 z-30">${list.map(row).join('')}</div>
    </div>`;
  }

  const dl = (pairs, cols) => `<dl class="grid ${cols || 'grid-cols-2'} gap-x-4 gap-y-3">${pairs.filter(Boolean).map(([k, v]) => `<div class="min-w-0"><dt class="text-xs font-medium text-slate-500">${esc(k)}</dt><dd class="mt-0.5 text-sm font-medium break-words">${esc(v)}</dd></div>`).join('')}</dl>`;
  const bullets = (list) => (list && list.length ? `<ul class="space-y-2">${list.map((t) => `<li class="flex gap-2 text-sm text-slate-700">${icon('check', 'w-4 h-4 mt-0.5 text-brand-600')}<span>${esc(t)}</span></li>`).join('')}</ul>` : '<p class="text-sm text-slate-500">Not specified.</p>');
  const notice = (text, tone, ic) => `<div class="flex gap-2.5 rounded-[10px] border px-3 py-2.5 text-sm ${TONES[tone || 'gray']}">${icon(ic || 'info', 'w-4 h-4 mt-0.5')}<div>${esc(text)}</div></div>`;
  const back = (href, label) => `<a href="${href}" class="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-ink mb-4">${icon('arrow-left')}${esc(label)}</a>`;
  const meter = (percent, label) => `<div class="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="${esc(label)}"><div class="wb-meter h-full bg-brand-600 rounded-full" style="width:${percent}%"></div></div>`;

  /** The one card used for jobs, people, companies, applications and hires.
      Only what people decide on: who or what, one line under it, the money, one button.
      o: { href, lead, title, titleExtra, sub, corner, price, note, extra, actions } — sub, note,
      corner, extra and actions are HTML the caller has already escaped. */
  const card = (o) => `<article class="${c.card} wb-lift p-4 flex flex-col gap-3 min-w-0 ${o.href ? 'cursor-pointer' : ''} ${o.cls || ''}" ${o.href ? `data-href="${o.href}"` : ''}>
      <div class="flex items-start gap-3 min-w-0">
        ${o.lead || ''}
        <div class="min-w-0 flex-1">
          <h3 class="flex items-center gap-1.5 text-[15px] font-semibold leading-snug text-ink min-w-0"><span class="wb-clamp-2">${o.href ? `<a href="${o.href}" class="hover:text-brand-700">${esc(o.title)}</a>` : esc(o.title)}</span>${o.titleExtra || ''}</h3>
          ${o.sub ? `<p class="mt-0.5 text-[13px] text-slate-500 truncate">${o.sub}</p>` : ''}
        </div>
        ${o.corner ? `<div class="shrink-0">${o.corner}</div>` : ''}
      </div>
      <div class="mt-auto flex items-center justify-between gap-3 min-w-0">
        ${o.price ? `<span class="text-base font-semibold text-ink whitespace-nowrap ${String(o.price).startsWith('$') ? 'notranslate" translate="no' : ''}">${o.price}</span>` : '<span></span>'}
        ${o.note ? `<span class="text-[13px] text-slate-500 truncate">${o.note}</span>` : ''}
      </div>
      ${o.extra || ''}
      ${o.actions ? `<div class="flex items-center gap-2">${o.actions}</div>` : ''}
    </article>`;

  /** Big section switch at the top of a page: [{label, href, icon, count, on}]. */
  const subnav = (items, extra) => `<div class="flex flex-col sm:flex-row sm:items-center gap-3 mb-5"><nav class="flex-1 min-w-0 flex gap-2 overflow-x-auto wb-noscrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1" aria-label="Sections">${items.map((t) => `<a href="${t.href}" ${t.on ? 'aria-current="page"' : ''} class="shrink-0 inline-flex items-center gap-2 rounded-full border px-4 min-h-[44px] text-sm font-medium transition-colors ${t.on ? 'bg-brand-600 border-brand-600 text-white' : 'bg-white border-slate-300 text-slate-700 hover:border-brand-500'}">${icon(t.icon, 'w-4 h-4')}${esc(t.label)}${t.count ? `<span class="min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold flex items-center justify-center ${t.on ? 'bg-white/25 text-white' : 'bg-brand-600 text-white'}">${t.count}</span>` : ''}</a>`).join('')}</nav>${extra ? `<div class="shrink-0 [&>*]:w-full sm:[&>*]:w-auto">${extra}</div>` : ''}</div>`;

  /** A grid of cards, with the finished or closed ones folded away underneath. */
  const cardList = (open, folded, foldTitle, emptyHtml) => `${open.length ? grid(open) : emptyHtml}${folded.length ? `<div class="mt-5">${more(`${foldTitle} (${folded.length})`, grid(folded), { cls: 'bg-white', icon: 'archive' })}</div>` : ''}`;

  /** Optional or secondary content, closed until asked for. */
  const more = (title, body, o) => {
    o = o || {};
    return `<details class="group rounded-xl border border-slate-200 ${o.cls || ''}" ${o.open ? 'open' : ''} ${o.id ? `id="${o.id}"` : ''}>
      <summary class="flex items-center justify-between gap-3 px-4 min-h-[48px] cursor-pointer list-none text-sm font-medium text-slate-700 hover:text-ink">${o.icon ? `<span class="flex items-center gap-2">${icon(o.icon, 'w-4 h-4 text-slate-400')}${esc(title)}</span>` : esc(title)}<span class="text-slate-400 transition-transform group-open:rotate-180">${icon('chevron-down')}</span></summary>
      <div class="px-4 pb-4 pt-1">${body}</div>
    </details>`;
  };

  /* ---------- form controls ---------- */
  function field(name, label, control, o) {
    o = o || {};
    return `<div class="${o.cls || ''}" data-field="${name}">
      <label class="${c.label}" for="${o.id || `f-${name}`}">${esc(label)}${o.required ? ' <span class="text-red-600" aria-hidden="true">*</span>' : o.optional ? ' <span class="font-normal text-slate-400">(optional)</span>' : ''}</label>
      ${control}
      ${o.hint ? `<p class="mt-1 text-xs text-slate-500">${esc(o.hint)}</p>` : ''}
      <p class="mt-1 text-xs font-medium text-red-600 hidden" data-error="${name}" id="e-${name}" role="alert"></p>
    </div>`;
  }
  const input = (name, value, o) => {
    o = o || {};
    return `<input id="${o.id || `f-${name}`}" name="${name}" type="${o.type || 'text'}" value="${esc(value == null ? '' : value)}" class="${c.input} ${o.cls || ''}" ${attrs({ placeholder: o.placeholder, min: o.min, max: o.max, step: o.step, maxlength: o.maxlength, 'aria-describedby': `e-${name}`, disabled: o.disabled, required: o.required, inputmode: o.type === 'number' ? 'decimal' : undefined, autocomplete: 'off' })}>`;
  };
  const textarea = (name, value, o) => {
    o = o || {};
    return `<textarea id="${o.id || `f-${name}`}" name="${name}" rows="${o.rows || 3}" class="${c.input}" ${attrs({ placeholder: o.placeholder, maxlength: o.maxlength || 2000, 'aria-describedby': `e-${name}` })}>${esc(value || '')}</textarea>`;
  };
  const select = (name, options, value, o) => {
    o = o || {};
    const opts = (o.placeholder != null ? [['', o.placeholder]] : []).concat(options.map((x) => (Array.isArray(x) ? x : [x, x])));
    return `<select id="${o.id || `f-${name}`}" name="${name}" class="${c.input} wb-select" ${attrs({ disabled: o.disabled, 'aria-describedby': `e-${name}`, 'aria-label': o.label })}>${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value == null ? '' : value) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  };

  /* Skill picker: selected chips + suggestions + custom entry */
  function tagPicker(name, selected, suggestions) {
    return `<div data-tagpicker="${name}" data-suggestions="${esc(JSON.stringify(suggestions || []))}">
      <div class="flex flex-wrap gap-1.5 mb-2" data-selected></div>
      <div class="flex gap-2">
        <input id="f-${name}" type="text" list="dl-${name}" class="${c.input}" placeholder="Type a skill and press Enter" aria-describedby="e-${name}" autocomplete="off">
        <button type="button" class="${BTN.base} ${BTN.secondary} ${BTN.md}" data-add>Add</button>
      </div>
      <datalist id="dl-${name}">${(suggestions || []).map((s) => `<option value="${esc(s)}"></option>`).join('')}</datalist>
      <input type="hidden" name="${name}" value="${esc(JSON.stringify(selected || []))}">
    </div>`;
  }
  function initTagPickers(root) {
    root.querySelectorAll('[data-tagpicker]').forEach((box) => {
      const store = box.querySelector('input[type=hidden]');
      const entry = box.querySelector('input[type=text]');
      const list = box.querySelector('[data-selected]');
      const suggestions = JSON.parse(box.dataset.suggestions || '[]');
      let value = JSON.parse(store.value || '[]');
      const paint = () => {
        store.value = JSON.stringify(value);
        list.innerHTML = value.length ? value.map((s, i) => `<span class="inline-flex items-center gap-1 rounded-md bg-brand-50 text-brand-800 border border-brand-100 pl-2 pr-1 py-1 text-xs font-medium">${esc(s)}<button type="button" data-remove="${i}" class="rounded p-0.5 hover:bg-brand-100" aria-label="Remove ${esc(s)}">${icon('x', 'w-3.5 h-3.5')}</button></span>`).join('') : '<span class="text-xs text-slate-500 py-1">No skills added yet.</span>';
        icons();
      };
      const add = () => {
        const raw = entry.value.trim();
        if (!raw) return;
        const match = suggestions.find((s) => s.toLowerCase() === raw.toLowerCase()) || raw.slice(0, 40);
        if (!value.some((v) => v.toLowerCase() === match.toLowerCase())) value.push(match);
        entry.value = '';
        paint();
        box.dispatchEvent(new Event('change', { bubbles: true }));
      };
      box.querySelector('[data-add]').addEventListener('click', add);
      entry.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } });
      entry.addEventListener('change', () => { if (suggestions.includes(entry.value)) add(); });
      list.addEventListener('click', (e) => { const b = e.target.closest('[data-remove]'); if (b) { value.splice(Number(b.dataset.remove), 1); paint(); box.dispatchEvent(new Event('change', { bubbles: true })); } });
      paint();
    });
  }

  function formData(form) {
    const out = {};
    new FormData(form).forEach((v, k) => { out[k] = typeof v === 'string' ? v.trim() : v; });
    form.querySelectorAll('[data-tagpicker]').forEach((box) => { out[box.dataset.tagpicker] = JSON.parse(box.querySelector('input[type=hidden]').value || '[]'); });
    return out;
  }
  /** errors: {fieldName: message}. Returns true when the form is valid. */
  function showErrors(form, errors) {
    form.querySelectorAll('[data-error]').forEach((p) => { p.textContent = ''; p.classList.add('hidden'); });
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
    const keys = Object.keys(errors);
    keys.forEach((key, i) => {
      const p = form.querySelector(`[data-error="${key}"]`);
      const control = form.querySelector(`#f-${CSS.escape(key)}`) || form.querySelector(`[name="${key}"]`);
      if (p) { p.textContent = errors[key]; p.classList.remove('hidden'); }
      const fold = (control || p) && (control || p).closest('details');
      if (fold) fold.open = true;
      if (control) control.setAttribute('aria-invalid', 'true');
      if (i === 0) { const target = control && control.type !== 'hidden' ? control : p; if (target) { target.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (target.focus) target.focus({ preventScroll: true }); } }
    });
    if (keys.length) toast(keys.length === 1 ? errors[keys[0]] : `Please fix ${keys.length} highlighted fields.`, 'error');
    return !keys.length;
  }

  /* ---------- icons ---------- */
  function icons() { if (window.lucide) window.lucide.createIcons(); }

  /* ---------- toasts ---------- */
  function toast(message, type) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const kind = { success: ['check-circle-2', 'text-emerald-400'], error: ['alert-circle', 'text-red-400'], info: ['info', 'text-brand-300'] }[type || 'success'];
    const el = document.createElement('div');
    el.className = 'pointer-events-auto wb-toast flex items-start gap-3 rounded-xl bg-slate-900 text-white px-4 py-3 shadow-lg';
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `<span class="${kind[1]} mt-0.5">${icon(kind[0], 'w-[18px] h-[18px]')}</span><p class="text-sm flex-1">${esc(message)}</p><button type="button" class="text-slate-400 hover:text-white -mr-1" aria-label="Dismiss notification">${icon('x')}</button>`;
    const dismiss = () => { el.classList.add('wb-leaving'); setTimeout(() => el.remove(), 180); };
    el.querySelector('button').addEventListener('click', dismiss);
    root.appendChild(el);
    while (root.children.length > 3) root.firstElementChild.remove();
    icons();
    setTimeout(dismiss, type === 'error' ? 5000 : 3000);
  }

  /* ---------- modals ---------- */
  const stack = [];
  const WIDTH = { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' };
  let modalSeq = 0;
  function modal(o) {
    const id = `m${++modalSeq}`;
    const opener = document.activeElement;
    const wrap = document.createElement('div');
    wrap.className = 'fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4';
    wrap.innerHTML = `
      <div class="absolute inset-0 bg-slate-900/45 wb-fade" data-backdrop></div>
      <div role="dialog" aria-modal="true" aria-labelledby="${id}-t" tabindex="-1" class="relative w-full ${WIDTH[o.size || 'md']} max-h-[94vh] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl wb-dialog">
        <div class="flex items-start justify-between gap-3 px-5 pt-4 pb-3 border-b border-slate-100">
          <div class="min-w-0"><h2 id="${id}-t" class="text-base font-semibold" data-title></h2><p class="text-sm text-slate-500" data-subtitle></p></div>
          ${iconBtn('x', 'Close dialog', { cls: '-mr-2 -mt-1', data: { close: '1' } })}
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto wb-scroll px-5 py-4" data-body></div>
        <div class="wb-modal-footer flex sm:justify-end gap-2 px-5 py-3 border-t border-slate-100" data-footer></div>
      </div>`;
    document.getElementById('modal-root').appendChild(wrap);
    document.body.style.overflow = 'hidden';
    const dialog = wrap.querySelector('[role=dialog]');
    const api = {
      el: dialog,
      body: wrap.querySelector('[data-body]'),
      footer: wrap.querySelector('[data-footer]'),
      set(content) {
        if (content.title != null) wrap.querySelector('[data-title]').textContent = content.title;
        if (content.subtitle != null) wrap.querySelector('[data-subtitle]').textContent = content.subtitle;
        if (content.body != null) { api.body.innerHTML = content.body; api.body.scrollTop = 0; initTagPickers(api.body); }
        if (content.footer != null) { api.footer.innerHTML = content.footer; api.footer.classList.toggle('hidden', !content.footer); }
        icons();
      },
      close() {
        const i = stack.indexOf(api);
        if (i < 0) return;
        stack.splice(i, 1);
        // Detach it from queries at once, then let the exit animation finish.
        dialog.removeAttribute('role');
        wrap.setAttribute('aria-hidden', 'true');
        wrap.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
        wrap.classList.add('wb-leaving');
        setTimeout(() => wrap.remove(), 170);
        if (!stack.length) document.body.style.overflow = '';
        if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
        if (o.onClose) o.onClose();
      }
    };
    wrap.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) return api.close();
      if (e.target.hasAttribute('data-backdrop') && o.dismissible !== false) api.close();
      return undefined;
    });
    stack.push(api);
    api.set({ title: o.title, subtitle: o.subtitle || '', body: o.body || '', footer: o.footer || '' });
    if (o.onMount) o.onMount(api);
    const first = api.body.querySelector('input:not([type=hidden]), select, textarea');
    (first && window.matchMedia('(min-width: 640px)').matches ? first : dialog).focus({ preventScroll: true });
    return api;
  }
  modal.closeAll = () => { stack.slice().reverse().forEach((m) => m.close()); };
  modal.isOpen = () => stack.length > 0;

  document.addEventListener('keydown', (e) => {
    const top = stack[stack.length - 1];
    if (!top) return;
    if (e.key === 'Escape') { e.preventDefault(); top.close(); return; }
    if (e.key !== 'Tab') return;
    const items = [...top.el.querySelectorAll('a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled])')].filter((x) => x.offsetParent !== null);
    if (!items.length) return;
    const first = items[0]; const last = items[items.length - 1];
    const inside = top.el.contains(document.activeElement);
    if (e.shiftKey && (document.activeElement === first || document.activeElement === top.el || !inside)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !inside)) { e.preventDefault(); first.focus(); }
  });

  /** Confirmation dialog. */
  function confirm(o) {
    const m = modal({
      title: o.title, size: 'sm',
      body: `<p class="text-sm text-slate-600">${esc(o.message)}</p>`,
      footer: `${btn(o.cancelLabel || 'Cancel', { data: { close: '1' } })}${btn(o.confirmLabel || 'Confirm', { variant: o.danger ? 'danger' : 'primary', data: { confirm: '1' } })}`
    });
    m.footer.querySelector('[data-confirm]').addEventListener('click', () => { m.close(); o.onConfirm(); });
    return m;
  }

  /** Short loading state for submit actions. */
  function busy(button, fn) {
    if (!button || button.disabled) return;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.innerHTML = '<span class="wb-spinner" aria-hidden="true"></span><span>Working…</span>';
    setTimeout(fn, 450);
  }

  const logo = (compact) => `<span class="notranslate inline-flex items-center gap-2.5" translate="no"><svg viewBox="0 0 32 32" class="w-8 h-8 shrink-0" aria-hidden="true"><rect width="32" height="32" rx="8" style="fill:rgb(var(--brand-600))"/><path d="M6 21c3-8 17-8 20 0M11 21v-5M16 21v-6M21 21v-5" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>${compact ? '<span class="sr-only">WorkBridge</span>' : '<span class="text-[17px] font-extrabold tracking-tight">WorkBridge</span>'}</span>`;

  WB.ui = {
    esc, money, rate, payRange, date, time, dateTime, ago, todayStr, plural, lines, toDate, c, BTN, icon, icons, btn, iconBtn, avatar, badge, verified, stars, tag, tags, meta,
    say, more, card, subnav, cardList, pageHeader, section, stat, empty, emptyCard, tabs, dl, bullets, notice, back, meter, field, input, textarea, select, tagPicker, initTagPickers, formData, showErrors, toast, modal, confirm, busy, logo, toolbar, grid, tile, tileFoot, figures, quote, steps, jobIcon, categoryIcon, menu
  };
})();
