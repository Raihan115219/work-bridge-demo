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

  /** Worker-facing job card. The whole card opens the job. */
  WB.cards.job = (job, o) => {
    o = o || {};
    const f = S.contractor(job.contractorId);
    const count = S.applicationsFor(job.id).length;
    const href = `#/w/jobs/${job.id}`;
    return `<article class="${c.card} ${o.preview ? '' : 'wb-lift cursor-pointer'} p-4 sm:p-5 flex flex-col min-w-0" ${o.preview ? '' : `data-href="${href}"`}>
      <div class="flex items-start gap-3">
        ${U.avatar(f, 'md')}
        <div class="min-w-0 flex-1">
          <h3 class="font-bold leading-snug">${o.preview ? esc(job.title) : `<a href="${href}" class="hover:text-brand-700">${esc(job.title)}</a>`}</h3>
          <div class="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500"><span class="truncate">${esc(f.company)}</span>${f.verification === 'Verified' ? U.verified(true, true) : ''}</div>
        </div>
        ${o.preview ? '' : saveButton(job)}
      </div>
      <div class="mt-4 text-lg font-bold">${U.payRange(job)}</div>
      <div class="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">${U.meta('map-pin', job.location.replace(', Texas', ''))}${U.meta('briefcase', job.jobType)}</div>
      ${o.compact ? '' : `<div class="mt-3">${U.tags(job.skills, 3)}</div>`}
      <div class="mt-auto pt-4 flex items-center justify-between gap-3">
        <span class="text-xs text-slate-500">${isNew(job) ? '<span class="font-semibold text-brand-700">New</span> · ' : ''}${U.ago(job.postedAt)} · ${count} applied</span>
        ${o.preview ? btn('Apply', { size: 'sm', variant: 'primary', disabled: true }) : applyButton(job, { size: 'sm' })}
      </div>
    </article>`;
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
    if (filters.q) out.push(['q', `Search: ${filters.q}`]);
    ['location', 'category', 'jobType', 'payType', 'experience'].forEach((k) => { if (filters[k]) out.push([k, filters[k]]); });
    if (filters.min !== '') out.push(['min', `Min $${filters.min}`]);
    if (filters.max !== '') out.push(['max', `Max $${filters.max}`]);
    if (filters.start) out.push(['start', START_LABEL[filters.start]]);
    if (filters.saved) out.push(['saved', 'Saved only']);
    return out;
  }
  WB.chipRow = (items, action, clearAction) => (items.length
    ? `<div class="flex flex-wrap items-center gap-2">${items.map(([k, label]) => `<button type="button" data-action="${action}" data-id="${k}" class="inline-flex items-center gap-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-800 pl-3 pr-2 py-1 text-xs font-semibold hover:bg-brand-100" aria-label="Remove filter ${esc(label)}">${esc(label)}${icon('x', 'w-3.5 h-3.5')}</button>`).join('')}<button type="button" data-action="${clearAction}" class="${c.link} !text-xs">Clear all</button></div>`
    : '');

  function paintResults() {
    const root = document.getElementById('job-results');
    if (!root) return;
    const list = results();
    const items = chips();
    root.innerHTML = `
      ${items.length ? `<div class="mb-3">${WB.chipRow(items, 'job-chip', 'job-clear')}</div>` : ''}
      <p class="text-sm text-slate-500 mb-3" role="status">${U.plural(list.length, 'job')}</p>
      ${list.length ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-4" data-stagger>${list.map((j) => WB.cards.job(j)).join('')}</div>` : U.emptyCard('search-x', 'No matching jobs', '', btn('Clear filters', { variant: 'primary', action: 'job-clear' }))}`;
    const count = document.getElementById('job-filter-count');
    const n = items.filter((i) => i[0] !== 'q').length;
    if (count) count.textContent = n ? ` (${n})` : '';
    U.icons();
  }

  WB.action('job-chip', (el) => { const k = el.dataset.id; filters[k] = k === 'saved' ? false : ''; WB.refresh(); });
  WB.action('job-clear', () => { const sort = filters.sort; filters = blank(); filters.sort = sort; WB.refresh(); });
  WB.action('job-filters', () => { panelOpen = !panelOpen; const p = document.getElementById('job-filter-panel'); p.classList.toggle('hidden', !panelOpen); document.querySelector('[data-action="job-filters"]').setAttribute('aria-expanded', String(panelOpen)); });

  WB.page('w/jobs', () => {
    const f = filters;
    const html = `
      ${U.pageHeader('Find Jobs')}
      <form id="job-search" role="search" class="${c.card} p-3 sm:p-4 flex flex-col md:flex-row gap-3">
        <div class="relative flex-1"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon('search')}</span>
          <input type="search" name="q" value="${esc(f.q)}" class="${c.input} !pl-9 !min-h-[44px]" placeholder="Search jobs, skills, or companies" aria-label="Search jobs, skills, or companies" autocomplete="off"></div>
        <div class="flex gap-2">
          <div class="flex-1 md:w-48">${U.select('sort', [['relevant', 'Most Relevant'], ['newest', 'Newest'], ['pay', 'Highest Pay'], ['near', 'Nearest Location']], f.sort, { label: 'Sort jobs', id: 'job-sort' })}</div>
          <button type="button" data-action="job-filters" aria-expanded="${panelOpen}" aria-controls="job-filter-panel" class="xl:hidden ${U.BTN.base} ${U.BTN.secondary} ${U.BTN.md} !min-h-[44px]">${icon('sliders-horizontal')}<span>Filters<span id="job-filter-count"></span></span></button>
        </div>
      </form>
      <div class="mt-4 grid grid-cols-1 xl:grid-cols-[260px_minmax(0,1fr)] gap-5 items-start">
        <form id="job-filter-panel" class="${panelOpen ? '' : 'hidden'} xl:block ${c.card} p-4" aria-label="Job filters">
          <div class="flex items-center justify-between mb-3"><h2 class="text-sm font-bold">Filters</h2><button type="button" data-action="job-clear" class="${c.link} !text-xs">Clear</button></div>
          <div class="grid sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-1 gap-3">
            ${U.field('location', 'Location', U.select('location', K.LOCATIONS, f.location, { placeholder: 'Any location' }))}
            ${U.field('category', 'Category', U.select('category', K.CATEGORIES, f.category, { placeholder: 'All categories' }))}
            ${U.field('jobType', 'Job type', U.select('jobType', K.JOB_TYPES, f.jobType, { placeholder: 'Any job type' }))}
            ${U.field('payType', 'Payment', U.select('payType', K.PAYMENT_TYPES, f.payType, { placeholder: 'Any payment type' }))}
            <fieldset><legend class="${c.label}">Rate (USD)</legend><div class="flex items-center gap-2">${U.input('min', f.min, { type: 'number', min: 0, placeholder: 'Min', cls: 'min-w-0' })}<span class="text-slate-400">–</span>${U.input('max', f.max, { type: 'number', min: 0, placeholder: 'Max', cls: 'min-w-0' })}</div></fieldset>
            ${U.field('experience', 'Experience', U.select('experience', K.EXPERIENCE, f.experience, { placeholder: 'Any level' }))}
            ${U.field('start', 'Start date', U.select('start', Object.entries(START_LABEL), f.start, { placeholder: 'Any start date' }))}
            <label class="flex items-center gap-2 text-sm font-medium text-slate-700 min-h-[40px]"><input type="checkbox" name="saved" class="w-4 h-4 accent-brand-600" ${f.saved ? 'checked' : ''}> Saved jobs only</label>
          </div>
        </form>
        <div id="job-results" class="min-w-0"></div>
      </div>`;
    return {
      title: 'Find Jobs', nav: 'jobs', html,
      mount(root) {
        const search = root.querySelector('#job-search');
        const panel = root.querySelector('#job-filter-panel');
        const read = () => {
          const a = U.formData(search); const b = U.formData(panel);
          filters = Object.assign(blank(), b, { q: a.q, sort: a.sort, saved: panel.elements.saved.checked });
          paintResults();
        };
        [search, panel].forEach((form) => { form.addEventListener('input', read); form.addEventListener('change', read); form.addEventListener('submit', (e) => { e.preventDefault(); read(); }); });
        paintResults();
      }
    };
  });

  /* ================= Job details (both roles) ================= */
  function jobBody(job) {
    const block = (title, body) => `<section><h2 class="text-base font-bold mb-2">${title}</h2>${body}</section>`;
    return `<div class="${c.card} p-5 sm:p-6 space-y-6">
      ${block('Job description', `<p class="text-sm leading-6 text-slate-700 whitespace-pre-line">${esc(job.description)}</p>`)}
      ${block('Responsibilities', U.bullets(job.responsibilities))}
      ${block('Requirements', U.bullets(job.requirements))}
      ${block('Required skills', U.tags(job.skills))}
      ${block('Work details', U.dl([['Work schedule', job.schedule], ['Work mode', job.workMode], ['Start date', U.date(job.startDate)], ['Estimated duration', job.duration], ['Experience level', job.experienceLevel], ['Workers needed', String(job.workersNeeded)], ['Category', job.category], ['Application deadline', U.date(job.deadline)]], 'grid-cols-2 md:grid-cols-4'))}
      ${job.benefits ? block('Additional benefits', `<p class="text-sm text-slate-700">${esc(job.benefits)}</p>`) : ''}
    </div>`;
  }
  WB.jobBody = jobBody;

  function jobHeading(job, extra) {
    return `<div class="${c.card} p-5 sm:p-6">
      <div class="flex items-start gap-4">${U.avatar(S.contractor(job.contractorId), 'lg')}<div class="min-w-0"><h1 class="text-xl sm:text-2xl font-bold tracking-tight">${esc(job.title)}</h1><p class="mt-1 text-sm text-slate-500">${esc(S.contractor(job.contractorId).company)} · ${U.ago(job.postedAt)}</p></div></div>
      <div class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2"><span class="text-lg font-bold">${U.payRange(job)}</span>${U.meta('map-pin', job.location)}${U.meta('briefcase', job.jobType)}${U.meta('clock', job.duration)}${U.meta('users', U.plural(S.applicationsFor(job.id).length, 'applicant'))}</div>
      ${extra || ''}
    </div>`;
  }

  WB.page('w/jobs/:id', ({ id }) => {
    const job = S.job(id);
    const me = S.me();
    const app = job && S.applicationOf(me.id, job.id);
    // Paused and closed jobs stay visible to applicants and via old links; drafts never do.
    if (!job || job.status === 'Draft') return WB.notFound('This job is not available.', '#/w/jobs', 'Back to Jobs');
    const f = S.contractor(job.contractorId);
    const invite = state.invitations.find((i) => i.workerId === me.id && i.jobId === job.id && i.status === 'Pending');
    const deadlinePassed = job.deadline && U.toDate(job.deadline) < U.toDate(U.todayStr());
    const html = `
      ${U.back('#/w/jobs', 'Back to Jobs')}
      <div class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div class="space-y-5 min-w-0">
          ${jobHeading(job, `
            ${job.status !== 'Active' ? `<div class="mt-4">${U.notice(`This job is ${job.status.toLowerCase()}.`, 'amber', 'pause-circle')}</div>` : ''}
            ${invite ? `<div class="mt-4">${U.notice('You are invited to apply.', 'indigo', 'mail')}</div>` : ''}
            ${app ? `<div class="mt-4 flex flex-wrap items-center gap-2 text-sm"><span>Your application:</span>${U.badge(app.status)}<a class="${c.link}" href="#/w/applications/${app.id}">View application</a></div>` : ''}
            <div class="mt-5 flex flex-col sm:flex-row sm:flex-wrap gap-2">
              ${applyButton(job, { text: 'Apply Now' })}
              ${saveButton(job, true)}
              ${btn('Message', { icon: 'message-circle', action: 'msg-contractor', id: f.id, data: { job: job.id } })}
            </div>`)}
          ${jobBody(job)}
        </div>
        <aside class="space-y-5" aria-label="Contractor summary">
          ${U.section('About the contractor', `
            <div class="flex items-center gap-3">${U.avatar(f, 'md')}<div class="min-w-0"><div class="font-bold">${esc(f.company)}</div><div class="text-xs text-slate-500">${esc(f.industry)}</div></div></div>
            <div class="mt-3 flex flex-wrap items-center gap-3">${U.stars(f.rating, f.reviewCount)}${U.badge(f.verification)}</div>
            <div class="mt-3">${U.dl([['Location', f.location], ['Completed jobs', String(f.completedJobs)]])}</div>
            <div class="mt-4">${btn('View Profile', { size: 'sm', href: `#/w/contractors/${f.id}`, cls: 'w-full' })}</div>`)}
          ${U.section('At a glance', U.dl([['Distance', `${S.distance(me.location, job.location)} miles`], ['Apply by', `${U.date(job.deadline)}${deadlinePassed ? ' (passed)' : ''}`]]))}
        </aside>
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
    if (job.status !== 'Active') return U.toast('This job is not accepting applications right now.', 'error');
    const f = S.contractor(job.contractorId);
    const data = {
      proposedRate: o.rate || Math.min(job.rateMax, Math.max(job.rateMin, job.paymentType === 'Hourly' ? me.hourlyRate : job.paymentType === 'Daily' ? me.dailyRate : job.rateMax)),
      availability: job.startDate >= U.todayStr() ? job.startDate : U.todayStr(1),
      coverMessage: '', experience: me.workHistory[0] ? `${me.experienceYears} years of experience. Most recently ${me.workHistory[0].role} at ${me.workHistory[0].company}.` : '', questions: ''
    };
    const unitLabel = { Hourly: 'per hour', Daily: 'per day', 'Fixed price': 'total' }[job.paymentType];
    const m = U.modal({ title: 'Apply for this job', size: 'lg', dismissible: false });

    function showForm() {
      m.set({
        title: 'Apply for this job', subtitle: `${job.title} · ${f.company}`,
        body: `<form id="apply-form" novalidate class="grid sm:grid-cols-2 gap-4">
          ${U.field('proposedRate', `Your rate (${unitLabel})`, U.input('proposedRate', data.proposedRate, { type: 'number', min: 1, step: 'any' }), { required: true, hint: `Budget ${U.payRange(job)}` })}
          ${U.field('availability', 'Earliest start', U.input('availability', data.availability, { type: 'date', min: U.todayStr() }), { required: true })}
          ${U.field('coverMessage', 'Cover message', U.textarea('coverMessage', data.coverMessage, { placeholder: 'Why are you a good fit?', rows: 3, maxlength: 800 }), { required: true, cls: 'sm:col-span-2' })}
          ${U.field('experience', 'Relevant experience', U.textarea('experience', data.experience, { rows: 2, maxlength: 800 }), { required: true, cls: 'sm:col-span-2' })}
          ${U.field('questions', 'Questions', U.textarea('questions', data.questions, { rows: 2, maxlength: 500 }), { optional: true, cls: 'sm:col-span-2' })}
          <button type="submit" class="hidden">Review</button>
        </form>`,
        footer: `${btn('Cancel', { data: { close: '1' } })}${btn('Review Application', { variant: 'primary', data: { next: '1' } })}`
      });
      const form = m.body.querySelector('form');
      const next = () => {
        const v = U.formData(form);
        const errors = {};
        if (!(Number(v.proposedRate) > 0)) errors.proposedRate = 'Enter a proposed rate greater than 0.';
        if (!v.availability) errors.availability = 'Choose the earliest date you can start.';
        else if (v.availability < U.todayStr()) errors.availability = 'The start date cannot be in the past.';
        if (v.coverMessage.length < 30) errors.coverMessage = `Write at least 30 characters (${v.coverMessage.length} so far).`;
        if (v.experience.length < 10) errors.experience = 'Describe your relevant experience.';
        Object.assign(data, v);
        if (U.showErrors(form, errors)) showReview();
      };
      form.addEventListener('submit', (e) => { e.preventDefault(); next(); });
      m.footer.querySelector('[data-next]').addEventListener('click', next);
    }

    function showReview() {
      m.set({
        title: 'Review application', subtitle: job.title,
        body: `<div class="space-y-4">
          <div class="rounded-xl bg-slate-50 border border-slate-200 p-4">${U.dl([['Job', job.title], ['Contractor', f.company], ['Proposed rate', U.rate(data.proposedRate, job.paymentType)], ['Available from', U.date(data.availability)]])}</div>
          ${[['Cover message', data.coverMessage], ['Relevant experience', data.experience], ['Questions', data.questions || 'None']].map(([k, v]) => `<div><h3 class="text-xs font-semibold text-slate-500">${k}</h3><p class="mt-1 text-sm whitespace-pre-line break-words">${esc(v)}</p></div>`).join('')}
        </div>`,
        footer: `${btn('Back', { data: { back: '1' } })}${btn('Submit Application', { variant: 'primary', icon: 'send', data: { submit: '1' } })}`
      });
      m.footer.querySelector('[data-back]').addEventListener('click', showForm);
      m.footer.querySelector('[data-submit]').addEventListener('click', (e) => {
        U.busy(e.currentTarget, () => {
          const res = A.apply(me.id, jobId, Object.assign({}, data, { availability: `Can start ${U.date(data.availability)}` }));
          m.close();
          if (!res.ok) return U.toast(res.error, 'error');
          WB.refresh();
          return U.toast('Application submitted');
        });
      });
    }
    showForm();
    return m;
  }
  WB.openApply = openApply;
  WB.action('apply', (el) => openApply(el.dataset.id));

  /* ================= My Applications ================= */
  const APP_TABS = ['All', 'Submitted', 'Under Review', 'Shortlisted', 'Discussion', 'Offer Received', 'Accepted', 'Declined'];

  function appActions(a) {
    const k = S.contractFor(a.workerId, a.jobId);
    return `${btn('View Job', { size: 'sm', href: `#/w/jobs/${a.jobId}` })}
      ${btn('Open Discussion', { size: 'sm', icon: 'message-circle', action: 'app-discuss', id: a.id })}
      ${k && k.status !== 'Draft' ? btn(k.status === 'Offer Sent' ? 'View Offer' : 'View Contract', { size: 'sm', variant: 'primary', href: `#/w/contracts/${k.id}` }) : ''}`;
  }

  WB.action('app-discuss', (el) => {
    const a = S.application(el.dataset.id);
    const conv = S.findConversation(a.workerId, a.contractorId, a.jobId) || A.openConversation({ workerId: a.workerId, contractorId: a.contractorId, jobId: a.jobId, applicationId: a.id });
    WB.nav(`#/${state.session.role === 'worker' ? 'w' : 'c'}/messages/${conv.id}`);
  });

  const APP_STEP = { Submitted: 1, 'Under Review': 2, Shortlisted: 3, Discussion: 3, 'Offer Received': 4, Accepted: 5, Declined: 0 };

  function applicationTile(a) {
    const job = S.job(a.jobId); const f = S.contractor(a.contractorId);
    const href = `#/w/applications/${a.id}`;
    const k = S.contractFor(a.workerId, a.jobId);
    const offer = k && k.status !== 'Draft';
    const main = offer
      ? btn(k.status === 'Offer Sent' ? 'View Offer' : 'View Contract', { size: 'sm', variant: k.status === 'Offer Sent' ? 'primary' : 'soft', href: `#/w/contracts/${k.id}`, cls: 'flex-1' })
      : btn('View Application', { size: 'sm', href, cls: 'flex-1' });
    const chat = btn('', { size: 'sm', icon: 'message-circle', action: 'app-discuss', id: a.id, label: `Open discussion with ${f.company}`, title: 'Open Discussion', cls: '!px-0 w-[34px]' });
    const more = U.menu(`my-${a.id}`, `More actions for ${job.title}`, [
      offer && { label: 'View Application', icon: 'file-text', href },
      { label: 'View Job', icon: 'briefcase', href: `#/w/jobs/${a.jobId}` }
    ]);
    return U.tile(`
      <div class="flex items-start justify-between gap-3">${U.avatar(f, 'lg')}${U.badge(a.status)}</div>
      <h2 class="mt-3 font-bold leading-snug wb-clamp-2 min-h-[2.75rem]"><a href="${href}" class="hover:text-brand-700">${esc(job.title)}</a></h2>
      <p class="mt-1 text-sm text-slate-500 truncate">${esc(f.company)}</p>
      <div class="mt-2 flex items-baseline justify-between gap-3"><span class="text-lg font-bold">${U.rate(a.proposedRate, a.rateType)}</span><span class="text-xs text-slate-500">Updated ${U.ago(a.updatedAt)}</span></div>
      <div class="mt-4">${U.steps(APP_STEP[a.status], 5, `Application progress: ${a.status}`)}<div class="mt-1.5 text-xs text-slate-500">Applied ${U.date(a.createdAt)}</div></div>
      ${U.tileFoot(`${main}${chat}${more}`)}`, { href, cls: 'cursor-pointer' });
  }

  WB.page('w/applications', (params, query) => {
    const me = S.me();
    const all = state.applications.filter((a) => a.workerId === me.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const active = APP_TABS.includes(query.tab) ? query.tab : 'All';
    const list = active === 'All' ? all : all.filter((a) => a.status === active);
    const html = `
      ${U.pageHeader('My Applications')}
      ${U.toolbar(U.tabs(APP_TABS.map((t) => ({ key: t, count: t === 'All' ? all.length : all.filter((a) => a.status === t).length })), active, '#/w/applications', true))}
      ${list.length ? U.grid(list.map(applicationTile)) : U.emptyCard('file-search', active === 'All' ? 'No applications yet' : 'Nothing here yet', '', btn('Find Jobs', { variant: 'primary', href: '#/w/jobs' }))}`;
    return { title: 'My Applications', nav: 'applications', html };
  });

  WB.page('w/applications/:id', ({ id }) => {
    const a = S.application(id);
    if (!a || a.workerId !== S.me().id) return WB.notFound('This application could not be found.', '#/w/applications', 'Back to My Applications');
    const j = S.job(a.jobId); const f = S.contractor(a.contractorId);
    const html = `
      ${U.back('#/w/applications', 'Back to My Applications')}
      <div class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div class="space-y-5 min-w-0">
          <div class="${c.card} p-5 sm:p-6">
            <div class="flex flex-wrap items-start justify-between gap-3"><div class="min-w-0"><h1 class="text-xl font-bold">${esc(j.title)}</h1><p class="text-sm text-slate-500">${esc(f.company)} · ${esc(j.location)}</p></div>${U.badge(a.status)}</div>
            <div class="mt-5">${U.dl([['Proposed rate', U.rate(a.proposedRate, a.rateType)], ['Job budget', U.payRange(j)], ['Applied', U.dateTime(a.createdAt)], ['Availability', a.availability]], 'grid-cols-2 md:grid-cols-4')}</div>
            <div class="mt-5 flex flex-col sm:flex-row gap-2">${appActions(a)}</div>
          </div>
          <div class="${c.card} p-5 sm:p-6 space-y-4">
            ${[['Cover message', a.coverMessage], ['Relevant experience', a.experience], ['Questions', a.questions]].filter((x) => x[1]).map(([k, v]) => `<section><h2 class="text-sm font-bold">${k}</h2><p class="mt-1 text-sm text-slate-700 whitespace-pre-line break-words">${esc(v)}</p></section>`).join('')}
          </div>
        </div>
        ${U.section('Timeline', `<ol class="space-y-4">${a.history.slice().reverse().map((h, i) => `<li class="flex gap-3"><span class="mt-1.5 w-2.5 h-2.5 rounded-full shrink-0 ${i === 0 ? 'bg-brand-600' : 'bg-slate-300'}"></span><div><div class="text-sm font-semibold">${esc(h.status)}</div><div class="text-xs text-slate-500">${U.dateTime(h.at)}</div></div></li>`).join('')}</ol>`)}
      </div>`;
    return { title: 'Application', nav: 'applications', html };
  });

  /* Worker → contractor messaging follows the discussion rules. */
  WB.action('msg-contractor', (el) => {
    const me = S.me();
    const f = S.contractor(el.dataset.id);
    const jobId = el.dataset.job;
    const existing = S.conversationsFor('worker', me.id).filter((v) => v.contractorId === f.id && (!jobId || v.jobId === jobId));
    if (existing.length === 1 || (jobId && existing.length)) return WB.nav(`#/w/messages/${existing[0].id}`);
    if (existing.length > 1) {
      return U.modal({ title: `Choose a conversation`, subtitle: f.company, body: `<div class="space-y-2">${existing.map((v) => `<a href="#/w/messages/${v.id}" class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 hover:border-brand-400"><span class="text-sm font-semibold">${esc(S.job(v.jobId).title)}</span>${U.badge(S.conversationStatus(v).label)}</a>`).join('')}</div>` });
    }
    const open = jobId ? [S.job(jobId)].filter((j) => j.status === 'Active') : S.activeJobsOf(f.id);
    return U.modal({
      title: 'Apply to start chatting', subtitle: f.company,
      body: `<div class="space-y-2">${open.length ? open.map((j) => `<div class="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-slate-200 p-3"><div class="flex-1 min-w-0"><a href="#/w/jobs/${j.id}" class="text-sm font-bold hover:text-brand-700">${esc(j.title)}</a><div class="text-xs text-slate-500">${U.payRange(j)} · ${esc(j.location)}</div></div>${S.applicationOf(me.id, j.id) ? btn('View application', { size: 'sm', href: `#/w/applications/${S.applicationOf(me.id, j.id).id}` }) : btn('Apply', { size: 'sm', variant: 'primary', data: { applyjob: j.id } })}</div>`).join('') : U.notice('No open jobs right now.', 'gray')}</div>`,
      onMount: (m) => m.body.addEventListener('click', (e) => { const b = e.target.closest('[data-applyjob]'); if (b) { m.close(); openApply(b.dataset.applyjob); } })
    });
  });
})();
