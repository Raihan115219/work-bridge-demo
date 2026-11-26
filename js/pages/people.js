/* Worker and contractor discovery, public profiles and invitations. */
(function () {
  const WB = window.WB;
  const U = WB.ui;
  const K = WB.constants;
  const { state, get: S, do: A } = WB.store;
  const { esc, btn, icon, c } = U;

  const matches = (q, parts) => { const text = parts.join(' ').toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => text.includes(w)); };

  /* ================= Find Workers ================= */
  const blankW = () => ({ q: '', skill: '', location: '', rating: '', rateType: 'hourly', min: '', max: '', availability: '', experience: '', verified: false });
  let wf = blankW();
  let view = 'grid';
  try { view = localStorage.getItem('workbridge.workerView') || 'grid'; } catch (e) { /* ignore */ }
  let wPanel = false;
  WB.resetWorkerFilters = (q) => { wf = blankW(); wf.q = q || ''; };

  function workerResults() {
    const key = wf.rateType === 'daily' ? 'dailyRate' : 'hourlyRate';
    return state.workers.filter((w) => {
      if (wf.q && !matches(wf.q, [w.name, w.title, w.skills.join(' '), w.location])) return false;
      if (wf.skill && !w.skills.includes(wf.skill)) return false;
      if (wf.location && w.location !== wf.location) return false;
      if (wf.rating && w.rating < Number(wf.rating)) return false;
      if (wf.min !== '' && w[key] < Number(wf.min)) return false;
      if (wf.max !== '' && w[key] > Number(wf.max)) return false;
      if (wf.availability && w.availability !== wf.availability) return false;
      if (wf.experience && w.experienceLevel !== wf.experience) return false;
      if (wf.verified && !w.verified) return false;
      return true;
    }).sort((a, b) => (a.availability === 'Not available') - (b.availability === 'Not available') || b.rating - a.rating || b.completedJobs - a.completedJobs);
  }

  function workerCard(w, mode) {
    const href = `#/c/workers/${w.id}`;
    const daily = wf.rateType === 'daily';
    const rate = `<span class="text-base font-bold">${U.rate(daily ? w.dailyRate : w.hourlyRate, daily ? 'Daily' : 'Hourly')}</span>`;
    const actions = `${U.btn('', { size: 'sm', icon: 'message-circle', action: 'msg-worker', id: w.id, label: `Message ${w.name}`, title: 'Message', cls: '!px-3' })}${btn('Invite', { size: 'sm', variant: 'primary', icon: 'user-plus', action: 'invite', id: w.id, label: `Invite ${w.name} to a job`, cls: 'flex-1' })}`;
    const head = `<div class="flex items-start gap-3 min-w-0">${U.avatar(w, 'lg')}<div class="min-w-0"><div class="flex items-center gap-1.5"><h3 class="font-bold truncate"><a href="${href}" class="hover:text-brand-700">${esc(w.name)}</a></h3>${U.verified(w.verified, true)}</div><p class="text-sm text-slate-500 truncate">${esc(w.title)}</p><div class="mt-1">${U.meta('map-pin', w.location.replace(', Texas', ''))}</div></div></div>`;
    const facts = `<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">${U.stars(w.rating, w.reviewCount)}<span>${w.completedJobs} jobs</span><span>${U.plural(w.experienceYears, 'yr')}</span></div>`;
    if (mode === 'list') {
      return `<article class="${c.card} wb-lift p-4 sm:p-5 cursor-pointer flex flex-col lg:flex-row gap-4" data-href="${href}">
        <div class="flex-1 min-w-0 space-y-3">${head}${facts}${U.tags(w.skills, 4)}</div>
        <div class="lg:w-48 shrink-0 flex flex-col gap-2 lg:items-end"><div class="flex lg:flex-col items-baseline lg:items-end gap-x-2">${rate}</div>${U.badge(w.availability)}<div class="mt-auto flex gap-2 w-full lg:pt-2">${actions}</div></div>
      </article>`;
    }
    return `<article class="${c.card} wb-lift p-4 sm:p-5 cursor-pointer flex flex-col gap-3 min-w-0" data-href="${href}">
      ${head}${facts}${U.tags(w.skills, 3)}
      <div class="flex flex-wrap items-center justify-between gap-2"><div class="flex items-baseline gap-2">${rate}</div>${U.badge(w.availability)}</div>
      <div class="mt-auto pt-1 flex gap-2">${actions}</div>
    </article>`;
  }

  function wChips() {
    const out = [];
    if (wf.q) out.push(['q', `Search: ${wf.q}`]);
    ['skill', 'location', 'availability', 'experience'].forEach((k) => { if (wf[k]) out.push([k, wf[k]]); });
    if (wf.rating) out.push(['rating', `${wf.rating}+ rating`]);
    if (wf.min !== '') out.push(['min', `Min $${wf.min} ${wf.rateType}`]);
    if (wf.max !== '') out.push(['max', `Max $${wf.max} ${wf.rateType}`]);
    if (wf.verified) out.push(['verified', 'Verified only']);
    return out;
  }

  function paintWorkers() {
    const root = document.getElementById('worker-results');
    if (!root) return;
    const list = workerResults();
    const items = wChips();
    root.innerHTML = `
      ${items.length ? `<div class="mb-3">${WB.chipRow(items, 'worker-chip', 'worker-clear')}</div>` : ''}
      <div class="flex items-center justify-between mb-3 gap-3"><p class="text-sm text-slate-500" role="status">${U.plural(list.length, 'worker')}</p>
        <div class="inline-flex rounded-[10px] border border-slate-300 bg-white p-0.5" role="group" aria-label="Result layout">${['grid', 'list'].map((m) => `<button type="button" data-action="worker-view" data-id="${m}" aria-pressed="${view === m}" class="inline-flex items-center gap-1.5 rounded-lg px-3 min-h-[32px] text-xs font-semibold ${view === m ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'}">${icon(m === 'grid' ? 'layout-grid' : 'list', 'w-3.5 h-3.5')}${m === 'grid' ? 'Grid' : 'List'}</button>`).join('')}</div></div>
      ${list.length ? `<div class="${view === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4' : 'space-y-4'}" data-stagger>${list.map((w) => workerCard(w, view)).join('')}</div>` : U.emptyCard('user-search', 'No matching workers', '', btn('Clear filters', { variant: 'primary', action: 'worker-clear' }))}`;
    const n = items.filter((i) => i[0] !== 'q').length;
    const count = document.getElementById('worker-filter-count');
    if (count) count.textContent = n ? ` (${n})` : '';
    U.icons();
  }

  WB.action('worker-chip', (el) => { const k = el.dataset.id; wf[k] = k === 'verified' ? false : ''; WB.refresh(); });
  WB.action('worker-clear', () => { wf = blankW(); WB.refresh(); });
  WB.action('worker-view', (el) => { view = el.dataset.id; try { localStorage.setItem('workbridge.workerView', view); } catch (e) { /* ignore */ } paintWorkers(); });
  WB.action('worker-filters', () => { wPanel = !wPanel; document.getElementById('worker-filter-panel').classList.toggle('hidden', !wPanel); document.querySelector('[data-action="worker-filters"]').setAttribute('aria-expanded', String(wPanel)); });

  const filterToggle = (action, panel, open, countId) => `<button type="button" data-action="${action}" aria-expanded="${open}" aria-controls="${panel}" class="xl:hidden ${U.BTN.base} ${U.BTN.secondary} ${U.BTN.md} !min-h-[44px]">${icon('sliders-horizontal')}<span>Filters<span id="${countId}"></span></span></button>`;

  function wireDiscovery(root, ids, read, paint) {
    const forms = ids.map((id) => root.querySelector(id));
    const update = () => { read(forms); paint(); };
    forms.forEach((f) => { f.addEventListener('input', update); f.addEventListener('change', update); f.addEventListener('submit', (e) => { e.preventDefault(); update(); }); });
    paint();
  }

  WB.page('c/workers', () => {
    const f = wf;
    const html = `
      ${U.pageHeader('Find Workers')}
      <form id="worker-search" role="search" class="${c.card} p-3 sm:p-4 flex gap-3">
        <div class="relative flex-1"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon('search')}</span><input type="search" name="q" value="${esc(f.q)}" class="${c.input} !pl-9 !min-h-[44px]" placeholder="Search workers by name, skill, or location" aria-label="Search workers by name, skill, or location" autocomplete="off"></div>
        ${filterToggle('worker-filters', 'worker-filter-panel', wPanel, 'worker-filter-count')}
      </form>
      <div class="mt-4 grid grid-cols-1 xl:grid-cols-[260px_minmax(0,1fr)] gap-5 items-start">
        <form id="worker-filter-panel" class="${wPanel ? '' : 'hidden'} xl:block ${c.card} p-4" aria-label="Worker filters">
          <div class="flex items-center justify-between mb-3"><h2 class="text-sm font-bold">Filters</h2><button type="button" data-action="worker-clear" class="${c.link} !text-xs">Clear</button></div>
          <div class="grid sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-1 gap-3">
            ${U.field('skill', 'Skill', U.select('skill', [...new Set(state.workers.flatMap((w) => w.skills))].sort(), f.skill, { placeholder: 'Any skill' }))}
            ${U.field('location', 'Location', U.select('location', K.LOCATIONS, f.location, { placeholder: 'Any location' }))}
            ${U.field('rating', 'Rating', U.select('rating', [['4.5', '4.5 and up'], ['4.7', '4.7 and up'], ['4.8', '4.8 and up'], ['4.9', '4.9 and up']], f.rating, { placeholder: 'Any rating' }))}
            ${U.field('rateType', 'Rate type', U.select('rateType', [['hourly', 'Hourly rate'], ['daily', 'Daily rate']], f.rateType))}
            <fieldset><legend class="${c.label}">Rate (USD)</legend><div class="flex items-center gap-2">${U.input('min', f.min, { type: 'number', min: 0, placeholder: 'Min', cls: 'min-w-0' })}<span class="text-slate-400">–</span>${U.input('max', f.max, { type: 'number', min: 0, placeholder: 'Max', cls: 'min-w-0' })}</div></fieldset>
            ${U.field('availability', 'Availability', U.select('availability', K.AVAILABILITY, f.availability, { placeholder: 'Any availability' }))}
            ${U.field('experience', 'Experience', U.select('experience', K.EXPERIENCE, f.experience, { placeholder: 'Any level' }))}
            <label class="flex items-center gap-2 text-sm font-medium text-slate-700 min-h-[40px]"><input type="checkbox" name="verified" class="w-4 h-4 accent-brand-600" ${f.verified ? 'checked' : ''}> Verified only</label>
          </div>
        </form>
        <div id="worker-results" class="min-w-0"></div>
      </div>`;
    return {
      title: 'Find Workers', nav: 'workers', html,
      mount(root) {
        wireDiscovery(root, ['#worker-search', '#worker-filter-panel'], ([search, panel]) => {
          wf = Object.assign(blankW(), U.formData(panel), { q: U.formData(search).q, verified: panel.elements.verified.checked });
        }, paintWorkers);
      }
    };
  });

  /* ================= Profile building blocks ================= */
  const reviews = (list) => (list.length ? `<ul class="divide-y divide-slate-100">${list.map((r) => `<li class="py-3 first:pt-0 last:pb-0"><div class="flex items-center justify-between gap-2"><span class="text-sm font-bold">${esc(r.author)}</span>${U.stars(r.rating)}</div><p class="mt-1 text-sm text-slate-700">${esc(r.text)}</p><p class="mt-1 text-xs text-slate-400">${U.date(r.date)}</p></li>`).join('')}</ul>` : '<p class="text-sm text-slate-500">No reviews yet.</p>');

  function workerSections(w) {
    return `
      ${U.section('About', `<p class="text-sm leading-6 text-slate-700 whitespace-pre-line">${esc(w.bio || 'No bio added yet.')}</p><div class="mt-4">${U.tags(w.skills)}</div>`)}
      ${U.section('Work history', w.workHistory.length ? `<ul class="space-y-4">${w.workHistory.map((h) => `<li class="flex gap-3"><span class="text-slate-400 mt-0.5">${icon('briefcase')}</span><div><div class="text-sm font-bold">${esc(h.role)}</div><div class="text-xs text-slate-500">${esc(h.company)} · ${esc(h.period)}</div><p class="mt-1 text-sm text-slate-700">${esc(h.summary)}</p></div></li>`).join('')}</ul>` : '<p class="text-sm text-slate-500">No work history added.</p>')}
      ${U.section('Portfolio', w.portfolio.length ? `<div class="grid sm:grid-cols-2 gap-3">${w.portfolio.map((p) => `<div class="rounded-xl border border-slate-200 p-4"><div class="flex items-center gap-2 text-xs font-semibold text-brand-700">${icon('image', 'w-3.5 h-3.5')}${esc(p.category)}</div><div class="mt-2 text-sm font-bold">${esc(p.title)}</div><p class="mt-1 text-sm text-slate-600">${esc(p.description)}</p></div>`).join('')}</div>` : '<p class="text-sm text-slate-500">No portfolio projects yet.</p>')}
      ${U.section('Certifications', w.certifications.length ? `<ul class="space-y-2">${w.certifications.map((x) => `<li class="flex items-start gap-2 text-sm"><span class="text-emerald-600 mt-0.5">${icon('award')}</span><span><b>${esc(x.name)}</b><span class="text-slate-500"> · ${esc(x.issuer)} · ${esc(x.year)}</span></span></li>`).join('')}</ul>` : '<p class="text-sm text-slate-500">No certifications listed.</p>')}
      ${U.section('Reviews', reviews(w.reviews))}`;
  }
  WB.workerSections = workerSections;

  WB.page('c/workers/:id', ({ id }, query) => {
    const w = S.worker(id);
    if (!w) return WB.notFound('That worker profile was not found.', '#/c/workers', 'Back to Find Workers');
    const me = S.me();
    const apps = state.applications.filter((a) => a.workerId === w.id && a.contractorId === me.id);
    const app = apps.find((a) => a.id === query.app);
    if (app && app.status === 'Submitted') A.markReviewed(app.id);
    const invites = state.invitations.filter((i) => i.workerId === w.id && i.contractorId === me.id && i.status === 'Pending');
    const contracts = state.contracts.filter((k) => k.workerId === w.id && k.contractorId === me.id && k.status !== 'Cancelled');
    const banner = app ? (() => {
      const j = S.job(app.jobId);
      const canShortlist = ['Submitted', 'Under Review'].includes(app.status);
      return `<div class="mb-5 rounded-xl border border-brand-200 bg-brand-50 p-4">
        <div class="flex flex-wrap items-center gap-2 text-sm"><span>Application for <b>${esc(j.title)}</b> · proposed ${U.rate(app.proposedRate, app.rateType)}</span>${U.badge(app.status === 'Submitted' ? 'New' : app.status)}</div>
        <p class="mt-2 text-sm text-slate-700 wb-clamp-2">“${esc(app.coverMessage)}”</p>
        <div class="mt-3 grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          ${canShortlist ? btn('Shortlist', { size: 'sm', variant: 'primary', icon: 'star', action: 'shortlist', id: app.id }) : ''}
          ${btn('Message', { size: 'sm', icon: 'message-circle', action: 'app-discuss', id: app.id })}
          ${app.status !== 'Declined' ? WB.offerButton(w.id, j.id, { size: 'sm', variant: canShortlist ? 'secondary' : undefined }) : ''}
          ${['Accepted', 'Declined'].includes(app.status) ? '' : btn('Decline', { size: 'sm', variant: 'dangerOutline', action: 'decline-app', id: app.id })}
        </div>
      </div>`;
    })() : '';
    const html = `
      ${app ? U.back(`#/c/jobs/${app.jobId}/applicants`, 'Back to applicants') : U.back('#/c/workers', 'Back to Find Workers')}
      ${banner}
      <div class="${c.card} p-5 sm:p-6">
        <div class="flex flex-col sm:flex-row gap-4 sm:items-start">
          ${U.avatar(w, 'xl')}
          <div class="flex-1 min-w-0">
            <h1 class="text-xl sm:text-2xl font-bold tracking-tight">${esc(w.name)}</h1>
            <p class="text-sm text-slate-600">${esc(w.title)}</p>
            <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">${U.meta('map-pin', w.location)}${U.stars(w.rating, w.reviewCount)}${U.verified(w.verified)}${U.badge(w.availability)}</div>
          </div>
        </div>
        <div class="mt-5 flex flex-col sm:flex-row gap-2">
          ${btn('Invite to Job', { variant: 'primary', icon: 'user-plus', action: 'invite', id: w.id })}
          ${btn('Message Worker', { icon: 'message-circle', action: 'msg-worker', id: w.id })}
          ${btn('Send Offer', { icon: 'file-signature', action: 'offer', id: w.id, data: { job: app ? app.jobId : '' } })}
        </div>
      </div>
      <div class="mt-5 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div class="space-y-5 min-w-0">${workerSections(w)}</div>
        <aside class="space-y-5 order-first xl:order-none">
          ${U.section('Details', U.dl([['Hourly rate', U.rate(w.hourlyRate, 'Hourly')], ['Daily rate', U.rate(w.dailyRate, 'Daily')], ['Preferred payment', w.preferredPayment], ['Experience', `${U.plural(w.experienceYears, 'year')} · ${w.experienceLevel}`], ['Completed jobs', String(w.completedJobs)], ['Availability', w.availability]]))}
          ${apps.length || invites.length || contracts.length ? U.section('With your company', `<ul class="space-y-2">
            ${apps.map((a) => `<li><a class="flex items-center justify-between gap-2 text-sm hover:text-brand-700" href="#/c/jobs/${a.jobId}/applicants"><span class="truncate">Applied · ${esc(S.job(a.jobId).title)}</span>${U.badge(a.status)}</a></li>`).join('')}
            ${invites.map((i) => `<li><a class="flex items-center justify-between gap-2 text-sm hover:text-brand-700" href="#/c/invitations"><span class="truncate">Invited · ${esc(S.job(i.jobId).title)}</span>${U.badge(i.status)}</a></li>`).join('')}
            ${contracts.map((k) => `<li><a class="flex items-center justify-between gap-2 text-sm hover:text-brand-700" href="#/c/contracts/${k.id}"><span class="truncate">Contract · ${esc(k.title)}</span>${U.badge(k.status)}</a></li>`).join('')}
          </ul>`) : ''}
        </aside>
      </div>`;
    return { title: 'Worker Profile', nav: app ? 'applicants' : 'workers', html };
  });

  /* ================= Contractor → worker: invite & message ================= */
  const noJobs = (title) => U.modal({ title, body: U.notice('Publish a job first.', 'amber', 'briefcase'), footer: `${btn('Close', { data: { close: '1' } })}${btn('Post a New Job', { variant: 'primary', href: '#/c/post-job' })}` });

  WB.action('invite', (el) => {
    const w = S.worker(el.dataset.id);
    const me = S.me();
    const jobs = S.activeJobsOf(me.id);
    if (!jobs.length) return noJobs('Invite to Job');
    if (w.availability === 'Not available') return U.toast(`${w.name} is not available right now.`, 'error');
    const blocked = (j) => (S.applicationOf(w.id, j.id) ? 'Already applied' : state.invitations.some((i) => i.workerId === w.id && i.jobId === j.id && i.status === 'Pending') ? 'Invitation pending' : '');
    const first = jobs.find((j) => !blocked(j));
    if (!first) return U.toast(`${w.name} has already applied to or been invited to all your active jobs.`, 'info');
    const data = { jobId: first.id, rate: first.rateMax, message: `Hi ${w.name.split(' ')[0]}, your experience looks like a great fit for this job. Please review the details and apply if you are interested.` };
    const m = U.modal({ title: 'Invite to Job', size: 'lg', dismissible: false });

    function compose() {
      m.set({
        title: 'Invite to Job', subtitle: `${w.name} · ${w.title}`,
        body: `<form id="invite-form" novalidate class="space-y-4">
          <fieldset data-field="jobId"><legend class="${c.label}">Job</legend><div class="space-y-2">${jobs.map((j) => { const why = blocked(j); return `<label class="flex items-start gap-3 rounded-xl border p-3 ${why ? 'border-slate-200 bg-slate-50 opacity-70' : 'border-slate-300 cursor-pointer hover:border-brand-400 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50/50'}"><input type="radio" name="jobId" value="${j.id}" class="mt-1 accent-brand-600" ${j.id === data.jobId ? 'checked' : ''} ${why ? 'disabled' : ''}><span class="min-w-0"><span class="block text-sm font-bold">${esc(j.title)}</span><span class="block text-xs text-slate-500">${U.payRange(j)} · ${esc(j.location)}${why ? ` · ${why}` : ''}</span></span></label>`; }).join('')}</div><p class="mt-1 text-xs font-medium text-red-600 hidden" data-error="jobId" role="alert"></p></fieldset>
          ${U.field('rate', 'Rate (USD)', U.input('rate', data.rate, { type: 'number', min: 1, step: 'any' }), { required: true })}
          ${U.field('message', 'Message', U.textarea('message', data.message, { rows: 4, maxlength: 600 }), { required: true })}
          <button type="submit" class="hidden">Review</button>
        </form>`,
        footer: `${btn('Cancel', { data: { close: '1' } })}${btn('Review Invitation', { variant: 'primary', data: { next: '1' } })}`
      });
      const form = m.body.querySelector('form');
      form.addEventListener('change', (e) => { if (e.target.name === 'jobId') form.elements.rate.value = S.job(e.target.value).rateMax; });
      const next = () => {
        const v = U.formData(form);
        const errors = {};
        if (!v.jobId) errors.jobId = 'Select a job.';
        if (!(Number(v.rate) > 0)) errors.rate = 'Enter a rate greater than 0.';
        if (!v.message || v.message.length < 15) errors.message = 'Write a message of at least 15 characters.';
        Object.assign(data, v);
        if (U.showErrors(form, errors)) review();
      };
      form.addEventListener('submit', (e) => { e.preventDefault(); next(); });
      m.footer.querySelector('[data-next]').addEventListener('click', next);
    }
    function review() {
      const j = S.job(data.jobId);
      m.set({
        title: 'Review invitation', subtitle: w.name,
        body: `<div class="rounded-xl bg-slate-50 border border-slate-200 p-4">${U.dl([['Worker', w.name], ['Job', j.title], ['Proposed rate', U.rate(data.rate, j.paymentType)], ['Location', j.location]])}</div><h3 class="mt-4 text-xs font-semibold text-slate-500">Message</h3><p class="mt-1 text-sm whitespace-pre-line break-words">${esc(data.message)}</p>`,
        footer: `${btn('Back', { data: { back: '1' } })}${btn('Send Invitation', { variant: 'primary', icon: 'send', data: { send: '1' } })}`
      });
      m.footer.querySelector('[data-back]').addEventListener('click', compose);
      m.footer.querySelector('[data-send]').addEventListener('click', (e) => U.busy(e.currentTarget, () => {
        const r = A.sendInvitation(Object.assign({ contractorId: me.id, workerId: w.id }, data));
        m.close();
        if (!r.ok) return U.toast(r.error, 'error');
        WB.refresh();
        return U.toast('Invitation sent');
      }));
    }
    return compose();
  });

  WB.action('msg-worker', (el) => {
    const w = S.worker(el.dataset.id);
    const me = S.me();
    const existing = S.conversationsFor('contractor', me.id).filter((v) => v.workerId === w.id);
    const jobs = S.activeJobsOf(me.id).filter((j) => !existing.some((v) => v.jobId === j.id));
    if (existing.length === 1 && !jobs.length) return WB.nav(`#/c/messages/${existing[0].id}`);
    if (!existing.length) {
      if (!S.activeJobsOf(me.id).length) return noJobs('Message Worker');
      if (w.availability === 'Not available') return U.toast(`${w.name} is not available right now.`, 'error');
    }
    const canStart = jobs.length && w.availability !== 'Not available';
    return U.modal({
      title: `Message ${w.name}`,
      body: `${existing.length ? `<h3 class="${c.label}">Existing conversations</h3><div class="space-y-2 mb-5">${existing.map((v) => `<a href="#/c/messages/${v.id}" class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 hover:border-brand-400"><span class="text-sm font-semibold">${esc(S.job(v.jobId).title)}</span>${U.badge(S.conversationStatus(v).label)}</a>`).join('')}</div>` : ''}
        ${canStart ? `<form id="msg-form" novalidate class="space-y-3">${U.field('jobId', existing.length ? 'New conversation' : 'Job', U.select('jobId', jobs.map((j) => [j.id, j.title]), jobs[0].id), { required: true })}${U.field('text', 'Message', U.textarea('text', '', { rows: 3, maxlength: 600 }), { required: true })}<button type="submit" class="hidden">Send</button></form>` : ''}`,
      footer: canStart ? `${btn('Cancel', { data: { close: '1' } })}${btn('Send Message', { variant: 'primary', icon: 'send', data: { send: '1' } })}` : btn('Close', { data: { close: '1' } }),
      onMount(m) {
        const form = m.body.querySelector('#msg-form');
        if (!form) return;
        const send = () => {
          const v = U.formData(form);
          if (!U.showErrors(form, v.text ? {} : { text: 'Type a message before sending.' })) return;
          const app = S.applicationOf(w.id, v.jobId);
          const conv = A.openConversation({ workerId: w.id, contractorId: me.id, jobId: v.jobId, applicationId: app ? app.id : undefined });
          const r = A.sendMessage(conv.id, 'contractor', v.text);
          m.close();
          if (!r.ok) return void U.toast(r.error, 'error');
          WB.nav(`#/c/messages/${conv.id}`);
          
        };
        form.addEventListener('submit', (e) => { e.preventDefault(); send(); });
        m.footer.querySelector('[data-send]').addEventListener('click', send);
      }
    });
  });

  /* ================= Find Contractors ================= */
  const blankF = () => ({ q: '', location: '', industry: '', rating: '', jobs: '', verified: false });
  let ff = blankF();
  let fPanel = false;
  WB.resetFirmFilters = (q) => { ff = blankF(); ff.q = q || ''; };

  function firmCard(f) {
    const href = `#/w/contractors/${f.id}`;
    const open = S.activeJobsOf(f.id).length;
    return `<article class="${c.card} wb-lift p-4 sm:p-5 flex flex-col cursor-pointer min-w-0" data-href="${href}">
      <div class="flex items-start gap-3">${U.avatar(f, 'lg')}<div class="min-w-0 flex-1"><div class="flex items-center gap-1.5"><h3 class="font-bold leading-snug truncate"><a href="${href}" class="hover:text-brand-700">${esc(f.company)}</a></h3>${f.verification === 'Verified' ? U.verified(true, true) : ''}</div><p class="text-sm text-slate-500">${esc(f.industry)}</p><div class="mt-1">${U.meta('map-pin', f.location.replace(', Texas', ''))}</div></div></div>
      <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">${U.stars(f.rating, f.reviewCount)}<span class="text-sm text-slate-600">${f.completedJobs} jobs</span></div>
      <div class="mt-auto pt-4 flex items-center justify-between gap-3"><span class="text-sm font-semibold text-brand-700">${U.plural(open, 'open job')}</span>${btn('Message', { size: 'sm', icon: 'message-circle', action: 'msg-contractor', id: f.id })}</div>
    </article>`;
  }

  function paintFirms() {
    const root = document.getElementById('firm-results');
    if (!root) return;
    const list = state.contractors.filter((f) => {
      if (ff.q && !matches(ff.q, [f.company])) return false;
      if (ff.location && f.location !== ff.location) return false;
      if (ff.industry && f.industry !== ff.industry) return false;
      if (ff.rating && f.rating < Number(ff.rating)) return false;
      if (ff.jobs && f.completedJobs < Number(ff.jobs)) return false;
      if (ff.verified && f.verification !== 'Verified') return false;
      return true;
    }).sort((a, b) => b.rating - a.rating);
    const items = [];
    if (ff.q) items.push(['q', `Name: ${ff.q}`]);
    ['location', 'industry'].forEach((k) => { if (ff[k]) items.push([k, ff[k]]); });
    if (ff.rating) items.push(['rating', `${ff.rating}+ rating`]);
    if (ff.jobs) items.push(['jobs', `${ff.jobs}+ jobs`]);
    if (ff.verified) items.push(['verified', 'Verified only']);
    root.innerHTML = `${items.length ? `<div class="mb-3">${WB.chipRow(items, 'firm-chip', 'firm-clear')}</div>` : ''}
      <p class="text-sm text-slate-500 mb-3" role="status">${U.plural(list.length, 'contractor')}</p>
      ${list.length ? `<div class="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4" data-stagger>${list.map(firmCard).join('')}</div>` : U.emptyCard('building-2', 'No matching contractors', '', btn('Clear filters', { variant: 'primary', action: 'firm-clear' }))}`;
    const count = document.getElementById('firm-filter-count');
    const n = items.filter((i) => i[0] !== 'q').length;
    if (count) count.textContent = n ? ` (${n})` : '';
    U.icons();
  }
  WB.action('firm-chip', (el) => { const k = el.dataset.id; ff[k] = k === 'verified' ? false : ''; WB.refresh(); });
  WB.action('firm-clear', () => { ff = blankF(); WB.refresh(); });
  WB.action('firm-filters', () => { fPanel = !fPanel; document.getElementById('firm-filter-panel').classList.toggle('hidden', !fPanel); document.querySelector('[data-action="firm-filters"]').setAttribute('aria-expanded', String(fPanel)); });

  WB.page('w/contractors', () => {
    const f = ff;
    const html = `
      ${U.pageHeader('Find Contractors')}
      <form id="firm-search" role="search" class="${c.card} p-3 sm:p-4 flex gap-3">
        <div class="relative flex-1"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon('search')}</span><input type="search" name="q" value="${esc(f.q)}" class="${c.input} !pl-9 !min-h-[44px]" placeholder="Search by company name" aria-label="Search by company name" autocomplete="off"></div>
        ${filterToggle('firm-filters', 'firm-filter-panel', fPanel, 'firm-filter-count')}
      </form>
      <div class="mt-4 grid grid-cols-1 xl:grid-cols-[260px_minmax(0,1fr)] gap-5 items-start">
        <form id="firm-filter-panel" class="${fPanel ? '' : 'hidden'} xl:block ${c.card} p-4" aria-label="Contractor filters">
          <div class="flex items-center justify-between mb-3"><h2 class="text-sm font-bold">Filters</h2><button type="button" data-action="firm-clear" class="${c.link} !text-xs">Clear</button></div>
          <div class="grid sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-1 gap-3">
            ${U.field('location', 'Location', U.select('location', K.LOCATIONS, f.location, { placeholder: 'Any location' }))}
            ${U.field('industry', 'Industry', U.select('industry', [...new Set(state.contractors.map((x) => x.industry))].sort(), f.industry, { placeholder: 'All industries' }))}
            ${U.field('rating', 'Rating', U.select('rating', [['4.0', '4.0 and up'], ['4.5', '4.5 and up'], ['4.7', '4.7 and up']], f.rating, { placeholder: 'Any rating' }))}
            ${U.field('jobs', 'Completed jobs', U.select('jobs', [['50', '50 or more'], ['100', '100 or more'], ['200', '200 or more']], f.jobs, { placeholder: 'Any number' }))}
            <label class="flex items-center gap-2 text-sm font-medium text-slate-700 min-h-[40px]"><input type="checkbox" name="verified" class="w-4 h-4 accent-brand-600" ${f.verified ? 'checked' : ''}> Verified only</label>
          </div>
        </form>
        <div id="firm-results" class="min-w-0"></div>
      </div>`;
    return {
      title: 'Find Contractors', nav: 'contractors', html,
      mount(root) {
        wireDiscovery(root, ['#firm-search', '#firm-filter-panel'], ([search, panel]) => {
          ff = Object.assign(blankF(), U.formData(panel), { q: U.formData(search).q, verified: panel.elements.verified.checked });
        }, paintFirms);
      }
    };
  });

  function firmSections(f) {
    const jobs = S.activeJobsOf(f.id);
    return `
      ${U.section('About', `<p class="text-sm leading-6 text-slate-700 whitespace-pre-line">${esc(f.overview || f.description)}</p>`)}
      ${U.section('Open jobs', jobs.length ? `<ul class="divide-y divide-slate-100">${jobs.map((j) => `<li class="py-3 flex flex-col sm:flex-row sm:items-center gap-2"><div class="flex-1 min-w-0"><div class="text-sm font-bold">${esc(j.title)}</div><div class="text-xs text-slate-500">${U.payRange(j)} · ${esc(j.location)} · ${esc(j.jobType)}</div></div>${btn('View Job', { size: 'sm', href: `#/${state.session.role === 'worker' ? 'w' : 'c'}/jobs/${j.id}` })}</li>`).join('')}</ul>` : '<p class="text-sm text-slate-500">No open jobs right now.</p>')}
      ${U.section('Past projects', f.pastProjects.length ? `<div class="grid sm:grid-cols-2 gap-3">${f.pastProjects.map((p) => `<div class="rounded-xl border border-slate-200 p-4"><div class="text-xs font-semibold text-slate-500">${esc(p.year)}</div><div class="mt-1 text-sm font-bold">${esc(p.title)}</div><p class="mt-1 text-sm text-slate-600">${esc(p.summary)}</p></div>`).join('')}</div>` : '<p class="text-sm text-slate-500">No past projects listed.</p>')}
      ${U.section('Reviews', reviews(f.reviews))}`;
  }
  WB.firmSections = firmSections;

  WB.page('w/contractors/:id', ({ id }) => {
    const f = S.contractor(id);
    if (!f) return WB.notFound('That contractor was not found.', '#/w/contractors', 'Back to Find Contractors');
    const html = `
      ${U.back('#/w/contractors', 'Back to Find Contractors')}
      <div class="${c.card} p-5 sm:p-6">
        <div class="flex flex-col sm:flex-row gap-4">${U.avatar(f, 'xl')}<div class="min-w-0 flex-1"><h1 class="text-xl sm:text-2xl font-bold tracking-tight">${esc(f.company)}</h1><p class="text-sm text-slate-600">${esc(f.description)}</p><div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">${U.meta('map-pin', f.location)}${U.stars(f.rating, f.reviewCount)}${U.badge(f.verification)}</div></div></div>
        <div class="mt-5 flex flex-col sm:flex-row gap-2">${btn('Message', { variant: 'primary', icon: 'message-circle', action: 'msg-contractor', id: f.id })}${f.website ? `<a href="${esc(f.website)}" target="_blank" rel="noopener" class="${U.BTN.base} ${U.BTN.secondary} ${U.BTN.md}">${icon('external-link')}<span>Website</span></a>` : ''}</div>
      </div>
      <div class="mt-5 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div class="space-y-5 min-w-0">${firmSections(f)}</div>
        <aside class="order-first xl:order-none">${U.section('Company details', U.dl([['Industry', f.industry], ['Company size', f.size], ['Location', f.location], ['Contact', f.contactName], ['Completed jobs', String(f.completedJobs)], ['Rating', `${f.rating.toFixed(1)} of 5`]]))}</aside>
      </div>`;
    return { title: 'Contractor Profile', nav: 'contractors', html };
  });

  /* ================= Invitations ================= */
  const INV_TABS = ['All', 'Pending', 'Accepted', 'Declined', 'Withdrawn'];

  function invitationTile(i, w) {
    const j = S.job(i.jobId); const other = w ? S.contractor(i.contractorId) : S.worker(i.workerId);
    const app = S.applicationOf(i.workerId, i.jobId);
    const jobHref = `#/${w ? 'w' : 'c'}/jobs/${j.id}`;
    const appHref = app && (w ? `#/w/applications/${app.id}` : `#/c/jobs/${j.id}/applicants`);
    const open = i.status === 'Pending' || i.status === 'Accepted';
    const pending = i.status === 'Pending';
    let main;
    if (pending && w) main = `${btn('Decline', { size: 'sm', action: 'inv-decline', id: i.id, cls: 'flex-1' })}${btn('Accept', { size: 'sm', variant: 'primary', icon: 'check', action: 'inv-accept', id: i.id, cls: 'flex-1' })}`;
    else if (app && i.status === 'Accepted') main = btn('View Application', { size: 'sm', variant: 'soft', href: appHref, cls: 'flex-1' });
    else main = btn('View Job', { size: 'sm', href: jobHref, cls: 'flex-1' });
    const jobInMain = !(pending && w) && !(app && i.status === 'Accepted');
    const chat = open ? btn('', { size: 'sm', icon: 'message-circle', action: 'inv-message', id: i.id, label: `Message ${w ? other.company : other.name}`, title: 'Message', cls: '!px-0 w-[34px]' }) : '';
    const more = U.menu(`inv-${i.id}`, 'More actions', [
      !jobInMain && { label: 'View Job', icon: 'briefcase', href: jobHref },
      app && i.status !== 'Accepted' && { label: 'View Application', icon: 'file-text', href: appHref },
      !w && pending && { label: 'Withdraw', icon: 'undo-2', action: 'inv-withdraw', id: i.id, danger: true }
    ]);
    return U.tile(`
      <div class="flex items-start justify-between gap-3">${U.avatar(other, 'lg')}${U.badge(i.status)}</div>
      <h2 class="mt-3 font-bold truncate"><a class="hover:text-brand-700" href="#/${w ? `w/contractors/${other.id}` : `c/workers/${other.id}`}">${esc(w ? other.company : other.name)}</a></h2>
      <p class="text-xs text-slate-500">${U.ago(i.createdAt)}</p>
      <a href="${jobHref}" class="mt-3 block text-sm font-semibold leading-snug wb-clamp-2 min-h-[2.5rem] hover:text-brand-700">${esc(j.title)}</a>
      <div class="mt-2 flex items-center justify-between gap-3"><span class="text-lg font-bold">${U.rate(i.rate, j.paymentType)}</span>${U.meta('map-pin', j.location.replace(', Texas', ''))}</div>
      <div class="mt-3">${U.quote(i.message)}</div>
      ${U.tileFoot(`${main}${chat}${more}`)}`);
  }

  function invitationsPage(role, query) {
    const me = S.me();
    const w = role === 'worker';
    const all = state.invitations.filter((i) => (w ? i.workerId : i.contractorId) === me.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const tabKeys = w ? INV_TABS.slice(0, 4).concat(all.some((i) => i.status === 'Withdrawn') ? ['Withdrawn'] : []) : INV_TABS;
    const tab = tabKeys.includes(query.tab) ? query.tab : 'All';
    const list = tab === 'All' ? all : all.filter((i) => i.status === tab);
    const base = `#/${w ? 'w' : 'c'}/invitations`;
    return `
      ${U.pageHeader('Invitations')}
      ${U.toolbar(U.tabs(tabKeys.map((t) => ({ key: t, count: t === 'All' ? all.length : all.filter((i) => i.status === t).length })), tab, base, true), w ? '' : btn('Find Workers', { variant: 'primary', icon: 'search', href: '#/c/workers' }))}
      ${list.length ? U.grid(list.map((i) => invitationTile(i, w))) : U.emptyCard('mail', tab === 'All' ? 'No invitations yet' : 'Nothing here yet', '', btn(w ? 'Update Profile' : 'Find Workers', { variant: 'primary', href: w ? '#/w/profile' : '#/c/workers' }))}`;
  }
  WB.page('w/invitations', (p, query) => ({ title: 'Invitations', nav: 'invitations', html: invitationsPage('worker', query) }));
  WB.page('c/invitations', (p, query) => ({ title: 'Invitations', nav: 'invitations', html: invitationsPage('contractor', query) }));

  WB.action('inv-accept', (el) => {
    const i = S.invitation(el.dataset.id);
    const j = S.job(i.jobId);
    if (S.applicationOf(i.workerId, i.jobId)) { A.acceptExistingInvitation(i.id); WB.refresh(); return U.toast('Invitation accepted'); }
    if (j.status !== 'Active') return U.toast(`This job is ${j.status.toLowerCase()}, so you cannot apply right now.`, 'error');
    return WB.openApply(j.id, { rate: i.rate });
  });
  WB.action('inv-decline', (el) => {
    const i = S.invitation(el.dataset.id);
    U.confirm({ title: 'Decline this invitation?', message: S.job(i.jobId).title, confirmLabel: 'Decline Invitation', danger: true, onConfirm: () => { const r = A.declineInvitation(i.id); WB.refresh(); U.toast(r.ok ? 'Invitation declined' : r.error, r.ok ? 'info' : 'error'); } });
  });
  WB.action('inv-withdraw', (el) => {
    const i = S.invitation(el.dataset.id);
    U.confirm({ title: 'Withdraw this invitation?', message: `${S.worker(i.workerId).name} will no longer be able to accept.`, confirmLabel: 'Withdraw', danger: true, onConfirm: () => { const r = A.withdrawInvitation(i.id); WB.refresh(); U.toast(r.ok ? 'Invitation withdrawn' : r.error, r.ok ? 'info' : 'error'); } });
  });
  WB.action('inv-message', (el) => {
    const i = S.invitation(el.dataset.id);
    const conv = S.findConversation(i.workerId, i.contractorId, i.jobId) || A.openConversation({ workerId: i.workerId, contractorId: i.contractorId, jobId: i.jobId, invitationId: i.id });
    WB.nav(`#/${state.session.role === 'worker' ? 'w' : 'c'}/messages/${conv.id}`);
  });
})();
