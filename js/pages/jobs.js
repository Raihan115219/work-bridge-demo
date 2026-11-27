/* Job discovery, job details, applying and the worker's applications. */
(function () {
  const WB = window.WB;
  const U = WB.ui;
  const K = WB.constants;
  const { state, get: S, do: A } = WB.store;
  const { esc, btn, icon, c } = U;

  const isNew = (j) => Date.now() - new Date(j.postedAt).getTime() < 86400000;

  function saveButton(job, withLabel) {
    const saved = S.isSaved(state.session.userId, job.id);
    if (withLabel) return btn(saved ? 'Saved' : 'Save Job', { icon: saved ? 'bookmark-check' : 'bookmark', action: 'toggle-save', id: job.id, cls: saved ? '!text-brand-700 !border-brand-300' : '' });
    return U.iconBtn(saved ? 'bookmark-check' : 'bookmark', saved ? 'Remove from saved jobs' : 'Save job', { action: 'toggle-save', id: job.id, pressed: String(saved), cls: saved ? '!text-brand-700 bg-brand-50' : '' });
  }

  function applyButton(job, o) {
    const app = S.applicationOf(state.session.userId, job.id);
    if (app) return btn('Applied', Object.assign({ variant: 'success', icon: 'check', disabled: true }, o));
    if (job.status !== 'Active') return btn(job.status === 'Paused' ? 'Paused' : 'Closed', Object.assign({ disabled: true }, o));
    return btn((o && o.text) || 'Apply', Object.assign({ variant: 'primary', action: 'apply', id: job.id }, o));
  }

  const city = (loc) => esc(String(loc || '').replace(', Texas', ''));
  WB.cityNote = (loc, before) => `<span class="inline-flex items-center gap-1">${before || ''}${icon('map-pin', 'w-3.5 h-3.5 text-slate-400')}${city(loc)}</span>`;

  /** Worker-facing job card: job, company, pay, city, one button. The whole card opens the job. */
  WB.cards.job = (job, o) => {
    o = o || {};
    const f = S.contractor(job.contractorId);
    const fresh = isNew(job) ? '<span class="font-medium text-brand-700">New</span><span class="mx-1">·</span>' : '';
    return U.card({
      href: o.preview ? '' : `#/worker/jobs/${job.id}`,
      lead: U.avatar(f, 'md'),
      title: job.title,
      sub: `${esc(f.company)}${f.verification === 'Verified' ? ` ${U.verified(true, true)}` : ''}`,
      corner: o.preview ? '' : saveButton(job),
      price: U.payRange(job),
      note: WB.cityNote(job.location, fresh),
      actions: o.preview ? btn('Apply', { variant: 'soft', disabled: true, cls: 'flex-1' }) : applyButton(job, { variant: 'soft', cls: 'flex-1' })
    });
  };

  /* ================= Find Jobs ================= */
  const blank = () => ({ q: '', location: '', category: '', jobType: '', payType: '', min: '', max: '', experience: '', start: '', saved: false, sort: 'relevant' });
  let filters = blank();
  let panelOpen = false;
  WB.resetJobFilters = (q) => { filters = blank(); filters.q = q || ''; };

  /* Rates are compared in the unit that matches the chosen payment type. */
  function comparable(job, value) {
    if (filters.payType) return value;
    if (job.paymentType === 'Daily') return value / 8;
    if (job.paymentType === 'Fixed price') return value / (job.estHours || 40);
    return value;
  }
  const hourlyEq = (job) => (job.paymentType === 'Daily' ? job.rateMax / 8 : job.paymentType === 'Fixed price' ? job.rateMax / (job.estHours || 40) : job.rateMax);

  const terms = (q) => q.toLowerCase().split(/\s+/).filter(Boolean);
  function haystack(j) { return [j.title, j.description, j.skills.join(' '), S.contractor(j.contractorId).company, j.location, j.category].join(' ').toLowerCase(); }

  function results() {
    const me = S.me();
    const words = terms(filters.q);
    const list = S.publicJobs().filter((j) => {
      if (words.length && !words.every((w) => haystack(j).includes(w))) return false;
      if (filters.location && j.location !== filters.location) return false;
      if (filters.category && j.category !== filters.category) return false;
      if (filters.jobType && j.jobType !== filters.jobType) return false;
      if (filters.payType && j.paymentType !== filters.payType) return false;
      if (filters.min !== '' && comparable(j, j.rateMax) < Number(filters.min)) return false;
      if (filters.max !== '' && comparable(j, j.rateMin) > Number(filters.max)) return false;
      if (filters.experience && j.experienceLevel !== filters.experience) return false;
      if (filters.start) {
        const days = Math.ceil((U.toDate(j.startDate) - new Date()) / 86400000);
        if (filters.start === 'week' && days > 7) return false;
        if (filters.start === 'month' && days > 30) return false;
        if (filters.start === 'later' && days <= 30) return false;
      }
      if (filters.saved && !S.isSaved(me.id, j.id)) return false;
      return true;
    });
    const score = (j) => {
      const title = j.title.toLowerCase();
      return j.skills.filter((s) => me.skills.includes(s)).length * 30 + words.filter((w) => title.includes(w)).length * 60
        - S.distance(me.location, j.location) * 0.5 - (Date.now() - new Date(j.postedAt)) / 86400000
        - (S.applicationOf(me.id, j.id) ? 100 : 0);
    };
    const sorters = {
      relevant: (a, b) => score(b) - score(a),
      newest: (a, b) => b.postedAt.localeCompare(a.postedAt),
      pay: (a, b) => hourlyEq(b) - hourlyEq(a),
      near: (a, b) => S.distance(me.location, a.location) - S.distance(me.location, b.location) || b.postedAt.localeCompare(a.postedAt)
    };
    return list.sort(sorters[filters.sort]);
  }

  const START_LABEL = { week: 'Starts within 7 days', month: 'Starts within 30 days', later: 'Starts after 30 days' };
  function chips() {
    const out = [];
    ['jobType', 'payType', 'experience'].forEach((k) => { if (filters[k]) out.push([k, filters[k]]); });
    if (filters.min !== '') out.push(['min', `Min ₹${filters.min}`]);
    if (filters.max !== '') out.push(['max', `Max ₹${filters.max}`]);
    if (filters.start) out.push(['start', START_LABEL[filters.start]]);
    if (filters.saved) out.push(['saved', 'Saved only']);
    return out;
  }
  WB.chipRow = (items, action, clearAction) => (items.length
    ? `<div class="flex flex-wrap items-center gap-2">${items.map(([k, label]) => `<button type="button" data-action="${action}" data-id="${k}" class="inline-flex items-center gap-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-800 pl-3 pr-2 py-1 text-xs font-medium hover:bg-brand-100" aria-label="Remove filter ${esc(label)}">${esc(label)}${icon('x', 'w-3.5 h-3.5')}</button>`).join('')}<button type="button" data-action="${clearAction}" class="${c.link} !text-xs">Clear all</button></div>`
    : '');

  function paintResults() {
    const root = document.getElementById('job-results');
    if (!root) return;
    const list = results();
    const items = chips();
    root.innerHTML = `
      ${items.length ? `<div class="mb-3">${WB.chipRow(items, 'job-chip', 'job-clear')}</div>` : ''}
      <p class="text-sm text-slate-500 mb-3" role="status">${U.plural(list.length, 'job')}</p>
      ${list.length ? `<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" data-stagger>${list.map((j) => WB.cards.job(j)).join('')}</div>` : U.emptyCard('search-x', 'No matching jobs', '', btn('Clear filters', { variant: 'primary', action: 'job-clear' }))}`;
    U.icons();
  }

  WB.action('job-chip', (el) => { const k = el.dataset.id; filters[k] = k === 'saved' ? false : ''; WB.refresh(); });
  WB.action('job-clear', () => { const sort = filters.sort; filters = blank(); filters.sort = sort; WB.refresh(); });
  WB.action('job-filters', () => { panelOpen = !panelOpen; const p = document.getElementById('job-filter-panel'); p.classList.toggle('hidden', !panelOpen); document.querySelector('[data-action="job-filters"]').setAttribute('aria-expanded', String(panelOpen)); });
  WB.action('job-trade', (el) => { filters.category = filters.category === el.dataset.id ? '' : el.dataset.id; WB.refresh(); });

  /* Big trade buttons: the quickest way in for most people. */
  function tradeRow() {
    const used = new Set(S.publicJobs().map((j) => j.category));
    const trades = K.CATEGORIES.filter((t) => used.has(t));
    const b = (key, label, ic) => {
      const on = filters.category === key;
      return `<button type="button" data-action="job-trade" data-id="${esc(key)}" aria-pressed="${on}" class="shrink-0 inline-flex items-center gap-2 rounded-full border px-4 min-h-[44px] text-sm font-medium transition-colors ${on ? 'bg-brand-600 border-brand-600 text-white' : 'bg-white border-slate-300 text-slate-700 hover:border-brand-500'}">${icon(ic, 'w-4 h-4')}${esc(label)}</button>`;
    };
    return `<div class="mt-4 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto wb-noscrollbar pb-1" role="group" aria-label="Choose a trade">${b('', 'All jobs', 'layout-grid')}${trades.map((t) => b(t, t.replace('Warehouse / Logistics', 'Warehouse'), U.categoryIcon(t))).join('')}</div>`;
  }

  WB.page('worker/jobs', () => {
    const f = filters;
    const extra = ['jobType', 'payType', 'min', 'max', 'experience', 'start'].filter((k) => f[k] !== '').length + (f.saved ? 1 : 0);
    const html = `
      ${U.pageHeader('Find Jobs')}
      <form id="job-search" role="search" class="${c.card} p-3 sm:p-4 grid grid-cols-2 md:flex gap-2 sm:gap-3">
        <div class="relative col-span-2 md:flex-1"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon('search')}</span>
          <input type="search" name="q" value="${esc(f.q)}" class="${c.input} !pl-9 !min-h-[44px]" placeholder="Search jobs" aria-label="Search jobs" autocomplete="off"></div>
        <div class="md:w-48">${U.select('location', K.LOCATIONS, f.location, { placeholder: 'Any city', label: 'City', id: 'job-location' })}</div>
        <div class="md:w-44">${U.select('sort', [['relevant', 'Best match'], ['near', 'Nearest'], ['pay', 'Highest pay'], ['newest', 'Newest']], f.sort, { label: 'Sort jobs', id: 'job-sort' })}</div>
        <button type="button" data-action="job-filters" aria-expanded="${panelOpen}" aria-controls="job-filter-panel" class="col-span-2 md:col-span-1 ${U.BTN.base} ${U.BTN.secondary} ${U.BTN.md} !min-h-[44px]">${icon('sliders-horizontal')}<span>More filters${extra ? ` (${extra})` : ''}</span></button>
      </form>
      ${tradeRow()}
      <form id="job-filter-panel" class="${panelOpen ? '' : 'hidden'} mt-3 ${c.card} p-4" aria-label="More filters">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${U.field('payType', 'Paid by', U.select('payType', K.PAYMENT_TYPES, f.payType, { placeholder: 'Any' }))}
          <fieldset><legend class="${c.label}">Pay (₹)</legend><div class="flex items-center gap-2">${U.input('min', f.min, { type: 'number', min: 0, placeholder: 'Min', cls: 'min-w-0' })}<span class="text-slate-400">–</span>${U.input('max', f.max, { type: 'number', min: 0, placeholder: 'Max', cls: 'min-w-0' })}</div></fieldset>
          ${U.field('start', 'Starts', U.select('start', Object.entries(START_LABEL), f.start, { placeholder: 'Any time' }))}
          ${U.field('jobType', 'Job type', U.select('jobType', K.JOB_TYPES, f.jobType, { placeholder: 'Any' }))}
          ${U.field('experience', 'Experience', U.select('experience', K.EXPERIENCE, f.experience, { placeholder: 'Any' }))}
          <label class="flex items-center gap-2 text-sm font-medium text-slate-700 min-h-[40px] sm:mt-6"><input type="checkbox" name="saved" class="w-5 h-5 accent-brand-600" ${f.saved ? 'checked' : ''}> Saved jobs only</label>
        </div>
      </form>
      <div id="job-results" class="mt-4 min-w-0"></div>`;
    return {
      title: 'Find Jobs', nav: 'jobs', html,
      mount(root) {
        const search = root.querySelector('#job-search');
        const panel = root.querySelector('#job-filter-panel');
        const read = () => {
          const a = U.formData(search); const b = U.formData(panel);
          filters = Object.assign(blank(), b, { q: a.q, sort: a.sort, location: a.location, category: filters.category, saved: panel.elements.saved.checked });
          paintResults();
        };
        [search, panel].forEach((form) => { form.addEventListener('input', read); form.addEventListener('change', read); form.addEventListener('submit', (e) => { e.preventDefault(); read(); }); });
        paintResults();
      }
    };
  });

  /* ================= Job details (both roles) ================= */
  function jobBody(job) {
    const block = (title, body) => `<section><h2 class="text-base font-semibold mb-2">${title}</h2>${body}</section>`;
    const has = (list) => list && list.length;
    return `<div class="${c.card} p-5 sm:p-6 space-y-6">
      ${block('About the job', `<p class="text-sm leading-6 text-slate-700 whitespace-pre-line">${esc(job.description)}</p>`)}
      ${has(job.responsibilities) ? block('What you will do', U.bullets(job.responsibilities)) : ''}
      ${has(job.requirements) || has(job.skills) ? block('What you need', `${has(job.requirements) ? U.bullets(job.requirements) : ''}${has(job.skills) ? `<div class="${has(job.requirements) ? 'mt-3' : ''}">${U.tags(job.skills)}</div>` : ''}`) : ''}
      ${job.benefits ? block('Extras', `<p class="text-sm text-slate-700">${esc(job.benefits)}</p>`) : ''}
    </div>`;
  }
  /* The facts people decide on, as large tiles. */
  function facts(job, me) {
    const tile = (ic, label, value, keep) => (value ? `<div class="rounded-xl bg-slate-50 p-3 min-w-0"><div class="flex items-center gap-1.5 text-xs font-medium text-slate-500">${icon(ic, 'w-3.5 h-3.5')}${label}</div><div class="mt-1 font-semibold leading-snug break-words ${keep ? 'notranslate' : ''}" ${keep ? 'translate="no"' : ''}>${esc(value)}</div></div>` : '');
    const city = job.location.replace(', Texas', '');
    return `<div class="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-2">
      ${tile('wallet', 'Pay', U.payRange(job), true)}
      ${tile('map-pin', 'Where', me && me.location ? `${city} · ${S.distance(me.location, job.location)} mi` : city)}
      ${tile('calendar', 'Starts', U.date(job.startDate))}
      ${tile('clock', job.schedule ? 'Hours' : 'How long', job.schedule || job.duration || job.jobType)}
    </div>`;
  }
  WB.jobFacts = facts;
  WB.jobBody = jobBody;

  function jobHeading(job, extra) {
    const f = S.contractor(job.contractorId);
    return `<div class="${c.card} p-5 sm:p-6">
      <div class="flex items-start gap-4">${U.avatar(f, 'lg')}<div class="min-w-0"><h1 class="text-xl font-semibold tracking-tight">${esc(job.title)}</h1><p class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500"><a href="#/worker/contractors/${f.id}" class="font-medium text-slate-700 hover:text-brand-700">${esc(f.company)}</a>${f.verification === 'Verified' ? U.verified(true, true) : ''}${U.stars(f.rating)}<span>· ${U.ago(job.postedAt)}</span></p></div></div>
      ${facts(job, S.me())}
      ${extra || ''}
    </div>`;
  }

  WB.page('worker/jobs/:id', ({ id }) => {
    const job = S.job(id);
    const me = S.me();
    const app = job && S.applicationOf(me.id, job.id);
    // Paused and closed jobs stay visible to applicants and via old links; drafts never do.
    if (!job || job.status === 'Draft') return WB.notFound('This job is not available.', '#/worker/jobs', 'Back to Jobs');
    const f = S.contractor(job.contractorId);
    const invite = state.invitations.find((i) => i.workerId === me.id && i.jobId === job.id && i.status === 'Pending');
    const deadlinePassed = job.deadline && U.toDate(job.deadline) < U.toDate(U.todayStr());
    const html = `
      ${U.back('#/worker/jobs', 'Back to Jobs')}
      <div class="max-w-4xl space-y-5">
        ${jobHeading(job, `
          ${job.status !== 'Active' ? `<div class="mt-4">${U.notice(`This job is ${job.status.toLowerCase()}.`, 'amber', 'pause-circle')}</div>` : ''}
          ${invite ? `<div class="mt-4">${U.notice(`${f.company} invited you to apply.`, 'indigo', 'mail')}</div>` : ''}
          ${deadlinePassed && !app ? `<div class="mt-4">${U.notice('The apply-by date has passed.', 'amber', 'clock')}</div>` : ''}
          ${app ? `<div class="mt-4 flex flex-wrap items-center gap-2 text-sm"><span>You applied:</span>${U.badge(app.status)}<a class="${c.link}" href="#/worker/applications/${app.id}">See application</a></div>` : ''}
          <div class="mt-5 grid grid-cols-2 sm:flex gap-2">
            ${applyButton(job, { text: 'Apply Now', size: 'lg', cls: 'col-span-2 sm:min-w-[180px]' })}
            ${saveButton(job, true)}
            ${btn('Message', { icon: 'message-circle', action: 'msg-contractor', id: f.id, data: { job: job.id } })}
          </div>`)}
        ${jobBody(job)}
      </div>`;
    return { title: 'Job Details', nav: 'jobs', html };
  });

  WB.action('toggle-save', (el) => {
    const id = el.dataset.id;
    const saved = A.toggleSave(id);
    WB.refresh();
    if (saved) document.querySelectorAll(`[data-action="toggle-save"][data-id="${id}"]`).forEach((b) => b.classList.add('wb-bump'));
  });
  WB.action('noop', (el, e) => { e.preventDefault(); });

  /* ================= Apply flow ================= */
  function openApply(jobId, options) {
    const o = options || {};
    const job = S.job(jobId);
    const me = S.me();
    if (!job) return U.toast('That job no longer exists.', 'error');
    if (S.applicationOf(me.id, jobId)) return U.toast('You have already applied to this job.', 'info');
    if (job.status !== 'Active') return U.toast('This job is not taking applications right now.', 'error');
    const f = S.contractor(job.contractorId);
    const rate = o.rate || Math.min(job.rateMax, Math.max(job.rateMin, job.paymentType === 'Hourly' ? me.hourlyRate : job.paymentType === 'Daily' ? me.dailyRate : job.rateMax));
    const start = job.startDate >= U.todayStr() ? job.startDate : U.todayStr(1);
    const unitLabel = { Hourly: 'per hour', Daily: 'per day', 'Fixed price': 'total' }[job.paymentType];
    const trade = me.skills.slice(0, 2).join(' and ').toLowerCase();
    const hello = `Hi, I am interested in this job. I have ${U.plural(me.experienceYears, 'year')} of experience${trade ? ` in ${trade}` : ''} and can start on the date above.`;
    const experience = me.workHistory[0] ? `${me.experienceYears} years of experience. Most recently ${me.workHistory[0].role} at ${me.workHistory[0].company}.` : `${me.experienceYears} years of experience.`;
    const m = U.modal({
      title: 'Apply for this job', subtitle: `${job.title} · ${f.company}`, dismissible: false,
      body: `<form id="apply-form" novalidate class="space-y-4">
        <div class="rounded-xl bg-slate-50 px-4 py-3 flex items-center justify-between gap-3"><span class="text-sm text-slate-500">They pay</span><span class="font-semibold">${U.payRange(job)}</span></div>
        <div class="grid grid-cols-2 gap-3">
          ${U.field('proposedRate', `Your price (₹ ${unitLabel})`, U.input('proposedRate', rate, { type: 'number', min: 1, step: 'any' }), { required: true })}
          ${U.field('availability', 'I can start', U.input('availability', start, { type: 'date', min: U.todayStr() }), { required: true })}
        </div>
        ${U.field('coverMessage', 'Message', U.textarea('coverMessage', hello, { rows: 3, maxlength: 800 }), { hint: 'Your profile is sent with your application.' })}
        <button type="submit" class="hidden">Send</button>
      </form>`,
      footer: `${btn('Cancel', { data: { close: '1' } })}${btn('Send Application', { variant: 'primary', icon: 'send', data: { send: '1' } })}`
    });
    const form = m.body.querySelector('form');
    const send = (button) => {
      const v = U.formData(form);
      const errors = {};
      if (!(Number(v.proposedRate) > 0)) errors.proposedRate = 'Enter your price.';
      if (!v.availability) errors.availability = 'Choose a start date.';
      else if (v.availability < U.todayStr()) errors.availability = 'Choose today or a later date.';
      if (!U.showErrors(form, errors)) return;
      U.busy(button, () => {
        const res = A.apply(me.id, jobId, { proposedRate: v.proposedRate, availability: `Can start ${U.date(v.availability)}`, coverMessage: v.coverMessage, experience, questions: '' });
        m.close();
        if (!res.ok) return U.toast(res.error, 'error');
        WB.refresh();
        return U.toast('Application sent');
      });
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); send(m.footer.querySelector('[data-send]')); });
    m.footer.querySelector('[data-send]').addEventListener('click', (e) => send(e.currentTarget));
    return m;
  }
  WB.openApply = openApply;
  WB.action('apply', (el) => openApply(el.dataset.id));

  /* ================= Applied (part of My Jobs) ================= */
  function appActions(a) {
    const k = S.contractFor(a.workerId, a.jobId);
    return `${btn('View Job', { size: 'sm', href: `#/worker/jobs/${a.jobId}` })}
      ${btn('Message', { size: 'sm', icon: 'message-circle', action: 'app-discuss', id: a.id })}
      ${k && k.status !== 'Draft' ? btn(k.status === 'Offer Sent' ? 'View Offer' : 'View Work', { size: 'sm', variant: 'primary', href: `#/worker/contracts/${k.id}` }) : ''}`;
  }

  WB.action('app-discuss', (el) => {
    const a = S.application(el.dataset.id);
    const conv = S.findConversation(a.workerId, a.contractorId, a.jobId) || A.openConversation({ workerId: a.workerId, contractorId: a.contractorId, jobId: a.jobId, applicationId: a.id });
    WB.nav(`#/${state.session.role === 'worker' ? 'worker' : 'contractor'}/messages/${conv.id}`);
  });

  function applicationTile(a) {
    const job = S.job(a.jobId); const f = S.contractor(a.contractorId);
    const href = `#/worker/applications/${a.id}`;
    const k = S.contractFor(a.workerId, a.jobId);
    const offer = k && k.status !== 'Draft';
    return U.card({
      href, lead: U.avatar(f, 'md'), title: job.title, sub: esc(f.company),
      corner: U.badge(a.status),
      price: U.rate(a.proposedRate, a.rateType), note: '<span>Your price</span>',
      actions: offer
        ? btn(k.status === 'Offer Sent' ? 'View Offer' : 'View Work', { variant: 'soft', href: `#/worker/contracts/${k.id}`, cls: 'flex-1' })
        : btn('Message', { variant: 'soft', icon: 'message-circle', action: 'app-discuss', id: a.id, cls: 'flex-1' })
    });
  }

  WB.page('worker/applications', () => {
    const me = S.me();
    const all = state.applications.filter((a) => a.workerId === me.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const live = all.filter((a) => a.status !== 'Declined');
    const html = `
      ${U.pageHeader('My Jobs')}
      ${WB.hub('worker', 'applied')}
      ${U.cardList(live.map(applicationTile), all.filter((a) => a.status === 'Declined').map(applicationTile), 'Not selected', U.emptyCard('file-search', 'No applications yet', '', btn('Find Jobs', { variant: 'primary', href: '#/worker/jobs' })))}`;
    return { title: 'My Jobs', nav: 'contracts', html };
  });

  WB.page('worker/applications/:id', ({ id }) => {
    const a = S.application(id);
    if (!a || a.workerId !== S.me().id) return WB.notFound('This application could not be found.', '#/worker/applications', 'Back to My Jobs');
    const j = S.job(a.jobId); const f = S.contractor(a.contractorId);
    const html = `
      ${U.back('#/worker/applications', 'Back to My Jobs')}
      <div class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div class="space-y-5 min-w-0">
          <div class="${c.card} p-5 sm:p-6">
            <div class="flex flex-wrap items-start justify-between gap-3"><div class="min-w-0"><h1 class="text-xl font-semibold">${esc(j.title)}</h1><p class="text-sm text-slate-500">${esc(f.company)} · ${esc(j.location)}</p></div>${U.badge(a.status)}</div>
            <div class="mt-5">${U.dl([['Your price', U.rate(a.proposedRate, a.rateType)], ['They pay', U.payRange(j)], ['Sent', U.dateTime(a.createdAt)], ['Start', a.availability]], 'grid-cols-2 md:grid-cols-4')}</div>
            <div class="mt-5 flex flex-col sm:flex-row gap-2">${appActions(a)}</div>
          </div>
          <div class="${c.card} p-5 sm:p-6 space-y-4">
            ${[['Your message', a.coverMessage], ['Experience', a.experience], ['Questions', a.questions]].filter((x) => x[1]).map(([k, v]) => `<section><h2 class="text-sm font-semibold">${k}</h2><p class="mt-1 text-sm text-slate-700 whitespace-pre-line break-words">${esc(v)}</p></section>`).join('')}
          </div>
        </div>
        ${U.section('Progress', `<ol class="space-y-4">${a.history.slice().reverse().map((h, i) => `<li class="flex gap-3"><span class="mt-1.5 w-2.5 h-2.5 rounded-full shrink-0 ${i === 0 ? 'bg-brand-600' : 'bg-slate-300'}"></span><div><div class="text-sm font-medium">${esc(U.say(h.status))}</div><div class="text-xs text-slate-500">${U.dateTime(h.at)}</div></div></li>`).join('')}</ol>`)}
      </div>`;
    return { title: 'My Jobs', nav: 'contracts', html };
  });

  /* Worker → contractor messaging follows the discussion rules. */
  WB.action('msg-contractor', (el) => {
    const me = S.me();
    const f = S.contractor(el.dataset.id);
    const jobId = el.dataset.job;
    const existing = S.conversationsFor('worker', me.id).filter((v) => v.contractorId === f.id && (!jobId || v.jobId === jobId));
    if (existing.length === 1 || (jobId && existing.length)) return WB.nav(`#/worker/messages/${existing[0].id}`);
    if (existing.length > 1) {
      return U.modal({ title: `Choose a conversation`, subtitle: f.company, body: `<div class="space-y-2">${existing.map((v) => `<a href="#/worker/messages/${v.id}" class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 hover:border-brand-400"><span class="text-sm font-medium">${esc(S.job(v.jobId).title)}</span>${U.badge(S.conversationStatus(v).label)}</a>`).join('')}</div>` });
    }
    const open = jobId ? [S.job(jobId)].filter((j) => j.status === 'Active') : S.activeJobsOf(f.id);
    return U.modal({
      title: 'Apply to start chatting', subtitle: f.company,
      body: `<div class="space-y-2">${open.length ? open.map((j) => `<div class="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-slate-200 p-3"><div class="flex-1 min-w-0"><a href="#/worker/jobs/${j.id}" class="text-sm font-semibold hover:text-brand-700">${esc(j.title)}</a><div class="text-xs text-slate-500">${U.payRange(j)} · ${esc(j.location)}</div></div>${S.applicationOf(me.id, j.id) ? btn('View application', { size: 'sm', href: `#/worker/applications/${S.applicationOf(me.id, j.id).id}` }) : btn('Apply', { size: 'sm', variant: 'primary', data: { applyjob: j.id } })}</div>`).join('') : U.notice('No open jobs right now.', 'gray')}</div>`,
      onMount: (m) => m.body.addEventListener('click', (e) => { const b = e.target.closest('[data-applyjob]'); if (b) { m.close(); openApply(b.dataset.applyjob); } })
    });
  });
})();
