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

  /** Contractor-facing worker card. The whole card opens the profile. */
  function workerCard(w, o) {
    const small = o && o.compact;
    const daily = wf.rateType === 'daily';
    return U.card({
      href: `#/contractor/workers/${w.id}`,
      lead: U.avatar(w, small ? 'md' : 'lg'),
      title: w.name, titleExtra: w.verified ? U.verified(true, true) : '',
      sub: esc(w.title),
      corner: small ? '' : U.badge(w.availability),
      price: U.rate(daily ? w.dailyRate : w.hourlyRate, daily ? 'Daily' : 'Hourly'),
      note: small ? U.stars(w.rating) : WB.cityNote(w.location, `${U.stars(w.rating)}<span class="mx-1">·</span>`),
      actions: btn(small ? 'Invite' : 'Invite to Job', { variant: 'soft', icon: 'user-plus', action: 'invite', id: w.id, label: `Invite ${w.name} to a job`, cls: 'flex-1' })
    });
  }
  WB.cards.worker = workerCard;

  function wChips() {
    const out = [];
    if (wf.q) out.push(['q', `Search: ${wf.q}`]);
    ['skill', 'location', 'availability', 'experience'].forEach((k) => { if (wf[k]) out.push([k, wf[k]]); });
    if (wf.rating) out.push(['rating', `${wf.rating}+ rating`]);
    if (wf.min !== '') out.push(['min', `Min ₹${wf.min} ${wf.rateType}`]);
    if (wf.max !== '') out.push(['max', `Max ₹${wf.max} ${wf.rateType}`]);
    if (wf.verified) out.push(['verified', 'Verified only']);
    return out;
  }

  function paintWorkers() {
    const root = document.getElementById('worker-results');
    if (!root) return;
    const list = workerResults();
    const items = wChips().filter(([k]) => !['q', 'skill', 'location'].includes(k));
    root.innerHTML = `
      ${items.length ? `<div class="mb-3">${WB.chipRow(items, 'worker-chip', 'worker-clear')}</div>` : ''}
      <p class="text-sm text-slate-500 mb-3" role="status">${U.plural(list.length, 'worker')}</p>
      ${list.length ? `<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" data-stagger>${list.map((w) => workerCard(w)).join('')}</div>` : U.emptyCard('user-search', 'No matching workers', '', btn('Clear filters', { variant: 'primary', action: 'worker-clear' }))}`;
    U.icons();
  }

  WB.action('worker-chip', (el) => { const k = el.dataset.id; wf[k] = k === 'verified' ? false : ''; WB.refresh(); });
  WB.action('worker-clear', () => { wf = blankW(); WB.refresh(); });
  WB.action('worker-filters', () => { wPanel = !wPanel; document.getElementById('worker-filter-panel').classList.toggle('hidden', !wPanel); document.querySelector('[data-action="worker-filters"]').setAttribute('aria-expanded', String(wPanel)); });

  const filterToggle = (action, panel, open, n) => `<button type="button" data-action="${action}" aria-expanded="${open}" aria-controls="${panel}" class="col-span-2 md:col-span-1 ${U.BTN.base} ${U.BTN.secondary} ${U.BTN.md} !min-h-[44px]">${icon('sliders-horizontal')}<span>More filters${n ? ` (${n})` : ''}</span></button>`;

  function wireDiscovery(root, ids, read, paint) {
    const forms = ids.map((id) => root.querySelector(id));
    const update = () => { read(forms); paint(); };
    forms.forEach((f) => { f.addEventListener('input', update); f.addEventListener('change', update); f.addEventListener('submit', (e) => { e.preventDefault(); update(); }); });
    paint();
  }

  WB.page('contractor/workers', () => {
    const f = wf;
    const extra = ['rating', 'min', 'max', 'availability', 'experience'].filter((k) => f[k] !== '').length + (f.verified ? 1 : 0);
    const html = `
      ${U.pageHeader('Find Workers')}
      <form id="worker-search" role="search" class="${c.card} p-3 sm:p-4 grid grid-cols-2 md:flex gap-2 sm:gap-3">
        <div class="relative col-span-2 md:flex-1"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon('search')}</span><input type="search" name="q" value="${esc(f.q)}" class="${c.input} !pl-9 !min-h-[44px]" placeholder="Search by name or skill" aria-label="Search workers by name or skill" autocomplete="off"></div>
        <div class="md:w-48">${U.select('skill', [...new Set(state.workers.flatMap((w) => w.skills))].sort(), f.skill, { placeholder: 'Any skill', label: 'Skill', id: 'worker-skill' })}</div>
        <div class="md:w-44">${U.select('location', K.LOCATIONS, f.location, { placeholder: 'Any city', label: 'City', id: 'worker-location' })}</div>
        ${filterToggle('worker-filters', 'worker-filter-panel', wPanel, extra)}
      </form>
      <form id="worker-filter-panel" class="${wPanel ? '' : 'hidden'} mt-3 ${c.card} p-4" aria-label="More filters">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${U.field('availability', 'Free to work', U.select('availability', K.AVAILABILITY, f.availability, { placeholder: 'Any' }))}
          ${U.field('rating', 'Rating', U.select('rating', [['4.5', '4.5 and up'], ['4.7', '4.7 and up'], ['4.8', '4.8 and up'], ['4.9', '4.9 and up']], f.rating, { placeholder: 'Any rating' }))}
          ${U.field('experience', 'Experience', U.select('experience', K.EXPERIENCE, f.experience, { placeholder: 'Any' }))}
          ${U.field('rateType', 'Show pay', U.select('rateType', [['hourly', 'Per hour'], ['daily', 'Per day']], f.rateType))}
          <fieldset><legend class="${c.label}">Pay (₹)</legend><div class="flex items-center gap-2">${U.input('min', f.min, { type: 'number', min: 0, placeholder: 'Min', cls: 'min-w-0' })}<span class="text-slate-400">–</span>${U.input('max', f.max, { type: 'number', min: 0, placeholder: 'Max', cls: 'min-w-0' })}</div></fieldset>
          <label class="flex items-center gap-2 text-sm font-medium text-slate-700 min-h-[40px] sm:mt-6"><input type="checkbox" name="verified" class="w-5 h-5 accent-brand-600" ${f.verified ? 'checked' : ''}> Verified only</label>
        </div>
      </form>
      <div id="worker-results" class="mt-4 min-w-0"></div>`;
    return {
      title: 'Find Workers', nav: 'workers', html,
      mount(root) {
        wireDiscovery(root, ['#worker-search', '#worker-filter-panel'], ([search, panel]) => {
          const a = U.formData(search);
          wf = Object.assign(blankW(), U.formData(panel), { q: a.q, skill: a.skill, location: a.location, verified: panel.elements.verified.checked });
        }, paintWorkers);
      }
    };
  });

  /* ================= Profile building blocks ================= */
  const reviews = (list) => (list.length ? `<ul class="divide-y divide-slate-100">${list.map((r) => `<li class="py-3 first:pt-0 last:pb-0"><div class="flex items-center justify-between gap-2"><span class="text-sm font-semibold">${esc(r.author)}</span>${U.stars(r.rating)}</div><p class="mt-1 text-sm text-slate-700">${esc(r.text)}</p><p class="mt-1 text-xs text-slate-400">${U.date(r.date)}</p></li>`).join('')}</ul>` : '<p class="text-sm text-slate-500">No reviews yet.</p>');

  function workerSections(w) {
    const has = (list) => list && list.length;
    return `
      ${U.section('About', `${w.bio ? `<p class="text-sm leading-6 text-slate-700 whitespace-pre-line mb-4">${esc(w.bio)}</p>` : ''}${U.tags(w.skills)}`)}
      ${has(w.reviews) ? U.section(`Reviews (${w.reviews.length})`, reviews(w.reviews)) : ''}
      ${has(w.workHistory) ? U.section('Past work', `<ul class="space-y-4">${w.workHistory.map((h) => `<li class="flex gap-3"><span class="text-slate-400 mt-0.5">${icon('briefcase')}</span><div><div class="text-sm font-semibold">${esc(h.role)}</div><div class="text-xs text-slate-500">${esc(h.company)} · ${esc(h.period)}</div>${h.summary ? `<p class="mt-1 text-sm text-slate-700">${esc(h.summary)}</p>` : ''}</div></li>`).join('')}</ul>`) : ''}
      ${has(w.certifications) ? U.section('Licenses & certificates', `<ul class="space-y-2">${w.certifications.map((x) => `<li class="flex items-start gap-2 text-sm"><span class="text-emerald-600 mt-0.5">${icon('award')}</span><span><b>${esc(x.name)}</b><span class="text-slate-500"> · ${esc(x.issuer)}${x.year ? ` · ${esc(x.year)}` : ''}</span></span></li>`).join('')}</ul>`) : ''}
      ${has(w.portfolio) ? U.section('Projects', `<div class="grid sm:grid-cols-2 gap-3">${w.portfolio.map((pr) => `<div class="rounded-xl border border-slate-200 p-4"><div class="flex items-center gap-2 text-xs font-medium text-brand-700">${icon('image', 'w-3.5 h-3.5')}${esc(pr.category)}</div><div class="mt-2 text-sm font-semibold">${esc(pr.title)}</div>${pr.description ? `<p class="mt-1 text-sm text-slate-600">${esc(pr.description)}</p>` : ''}</div>`).join('')}</div>`) : ''}`;
  }
  WB.workerSections = workerSections;

  WB.page('contractor/workers/:id', ({ id }, query) => {
    const w = S.worker(id);
    if (!w) return WB.notFound('That worker profile was not found.', '#/contractor/workers', 'Back to Find Workers');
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
        <div class="flex flex-wrap items-center gap-2 text-sm"><span>Applied for <b>${esc(j.title)}</b> · asks ${U.rate(app.proposedRate, app.rateType)}</span>${U.badge(app.status === 'Submitted' ? 'New' : app.status)}</div>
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
      ${app ? U.back(`#/contractor/jobs/${app.jobId}/applicants`, 'Back to applicants') : U.back('#/contractor/workers', 'Back to Find Workers')}
      ${banner}
      <div class="${c.card} p-5 sm:p-6">
        <div class="flex flex-col sm:flex-row gap-4 sm:items-start">
          ${U.avatar(w, 'xl')}
          <div class="flex-1 min-w-0">
            <h1 class="text-xl font-semibold tracking-tight">${esc(w.name)}</h1>
            <p class="text-sm text-slate-600">${esc(w.title)}</p>
            <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">${U.meta('map-pin', w.location)}${U.stars(w.rating, w.reviewCount)}${U.verified(w.verified)}${U.badge(w.availability)}</div>
          </div>
        </div>
        <div class="mt-5 flex flex-col sm:flex-row gap-2">
          ${app ? '' : btn('Invite to Job', { variant: 'primary', size: 'lg', icon: 'user-plus', action: 'invite', id: w.id })}
          ${btn('Message', { size: app ? 'md' : 'lg', icon: 'message-circle', action: 'msg-worker', id: w.id })}
        </div>
      </div>
      <div class="mt-5 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div class="space-y-5 min-w-0">${workerSections(w)}</div>
        <aside class="space-y-5 order-first xl:order-none">
          ${U.section('Pay & experience', U.dl([['Per hour', U.rate(w.hourlyRate, 'Hourly')], ['Per day', U.rate(w.dailyRate, 'Daily')], ['Experience', U.plural(w.experienceYears, 'year')], ['Jobs done', String(w.completedJobs)]]))}
          ${apps.length || invites.length || contracts.length ? U.section('With your company', `<ul class="space-y-2">
            ${apps.map((a) => `<li><a class="flex items-center justify-between gap-2 text-sm hover:text-brand-700" href="#/contractor/jobs/${a.jobId}/applicants"><span class="truncate">Applied · ${esc(S.job(a.jobId).title)}</span>${U.badge(a.status)}</a></li>`).join('')}
            ${invites.map((i) => `<li><a class="flex items-center justify-between gap-2 text-sm hover:text-brand-700" href="#/contractor/invitations"><span class="truncate">Invited · ${esc(S.job(i.jobId).title)}</span>${U.badge(i.status)}</a></li>`).join('')}
            ${contracts.map((k) => `<li><a class="flex items-center justify-between gap-2 text-sm hover:text-brand-700" href="#/contractor/contracts/${k.id}"><span class="truncate">Hired · ${esc(k.title)}</span>${U.badge(k.status)}</a></li>`).join('')}
          </ul>`) : ''}
        </aside>
      </div>`;
    return { title: 'Worker', nav: app ? 'jobs' : 'workers', html };
  });

  /* ================= Contractor → worker: invite & message ================= */
  const noJobs = (title) => U.modal({ title, body: U.notice('Publish a job first.', 'amber', 'briefcase'), footer: `${btn('Close', { data: { close: '1' } })}${btn('Post a New Job', { variant: 'primary', href: '#/contractor/post-job' })}` });

  WB.action('invite', (el) => {
    const w = S.worker(el.dataset.id);
    const me = S.me();
    const jobs = S.activeJobsOf(me.id);
    if (!jobs.length) return noJobs('Invite to Job');
    if (w.availability === 'Not available') return U.toast(`${w.name} is not available right now.`, 'error');
    const blocked = (j) => (S.applicationOf(w.id, j.id) ? 'Already applied' : state.invitations.some((i) => i.workerId === w.id && i.jobId === j.id && i.status === 'Pending') ? 'Invitation pending' : '');
    const first = jobs.find((j) => !blocked(j));
    if (!first) return U.toast(`${w.name} has already applied to or been invited to all your active jobs.`, 'info');
    const data = { jobId: first.id, rate: first.rateMax, message: `Hi ${w.name.split(' ')[0]}, your experience looks like a good fit for this job. Please take a look and apply if you are interested.` };
    const open = jobs.filter((j) => !blocked(j));
    const pick = open.length > 1
      ? `<fieldset data-field="jobId"><legend class="${c.label}">Which job?</legend><div class="space-y-2">${open.map((j) => `<label class="flex items-start gap-3 rounded-xl border border-slate-300 p-3 cursor-pointer hover:border-brand-400 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50/50"><input type="radio" name="jobId" value="${j.id}" class="mt-1 w-4 h-4 accent-brand-600" ${j.id === data.jobId ? 'checked' : ''}><span class="min-w-0"><span class="block text-sm font-semibold">${esc(j.title)}</span><span class="block text-xs text-slate-500">${U.payRange(j)} · ${esc(j.location.replace(', Texas', ''))}</span></span></label>`).join('')}</div><p class="mt-1 text-xs font-medium text-red-600 hidden" data-error="jobId" role="alert"></p></fieldset>`
      : `<input type="hidden" name="jobId" value="${first.id}"><div class="rounded-xl bg-slate-50 px-4 py-3"><div class="text-xs font-medium text-slate-500">Job</div><div class="font-semibold">${esc(first.title)}</div><div class="text-sm text-slate-500">${U.payRange(first)}</div></div>`;
    const m = U.modal({
      title: `Invite ${w.name.split(' ')[0]} to a job`, subtitle: w.title, size: 'lg', dismissible: false,
      body: `<form id="invite-form" novalidate class="space-y-4">
          ${pick}
          ${U.field('rate', 'Pay you offer (₹)', U.input('rate', data.rate, { type: 'number', min: 1, step: 'any' }), { required: true })}
          ${U.field('message', 'Message', U.textarea('message', data.message, { rows: 3, maxlength: 600 }), { required: true })}
          <button type="submit" class="hidden">Send</button>
        </form>`,
      footer: `${btn('Cancel', { data: { close: '1' } })}${btn('Send Invitation', { variant: 'primary', icon: 'send', data: { send: '1' } })}`
    });
    const form = m.body.querySelector('form');
    form.addEventListener('change', (e) => { if (e.target.name === 'jobId') form.elements.rate.value = S.job(e.target.value).rateMax; });
    const send = (button) => {
      const v = U.formData(form);
      const errors = {};
      if (!v.jobId) errors.jobId = 'Choose a job.';
      if (!(Number(v.rate) > 0)) errors.rate = 'Enter the pay.';
      if (!v.message) errors.message = 'Write a short message.';
      if (!U.showErrors(form, errors)) return;
      U.busy(button, () => {
        const r = A.sendInvitation(Object.assign({ contractorId: me.id, workerId: w.id }, v));
        m.close();
        if (!r.ok) return U.toast(r.error, 'error');
        WB.refresh();
        return U.toast('Invitation sent');
      });
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); send(m.footer.querySelector('[data-send]')); });
    m.footer.querySelector('[data-send]').addEventListener('click', (e) => send(e.currentTarget));
    return m;
  });

  WB.action('msg-worker', (el) => {
    const w = S.worker(el.dataset.id);
    const me = S.me();
    const existing = S.conversationsFor('contractor', me.id).filter((v) => v.workerId === w.id);
    const jobs = S.activeJobsOf(me.id).filter((j) => !existing.some((v) => v.jobId === j.id));
    if (existing.length === 1 && !jobs.length) return WB.nav(`#/contractor/messages/${existing[0].id}`);
    if (!existing.length) {
      if (!S.activeJobsOf(me.id).length) return noJobs('Message Worker');
      if (w.availability === 'Not available') return U.toast(`${w.name} is not available right now.`, 'error');
    }
    const canStart = jobs.length && w.availability !== 'Not available';
    return U.modal({
      title: `Message ${w.name}`,
      body: `${existing.length ? `<h3 class="${c.label}">Existing conversations</h3><div class="space-y-2 mb-5">${existing.map((v) => `<a href="#/contractor/messages/${v.id}" class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 hover:border-brand-400"><span class="text-sm font-medium">${esc(S.job(v.jobId).title)}</span>${U.badge(S.conversationStatus(v).label)}</a>`).join('')}</div>` : ''}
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
          WB.nav(`#/contractor/messages/${conv.id}`);
          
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

  /** Worker-facing company card. The whole card opens the company. */
  function firmCard(f) {
    const href = `#/worker/contractors/${f.id}`;
    const open = S.activeJobsOf(f.id).length;
    return U.card({
      href, lead: U.avatar(f, 'lg'),
      title: f.company, titleExtra: f.verification === 'Verified' ? U.verified(true, true) : '',
      sub: esc(f.industry),
      price: `<span class="${open ? 'text-brand-700' : 'text-slate-400'}">${U.plural(open, 'open job')}</span>`,
      note: WB.cityNote(f.location, `${U.stars(f.rating)}<span class="mx-1">·</span>`),
      actions: btn(open ? 'See Jobs' : 'View Company', { variant: open ? 'soft' : 'secondary', href, cls: 'flex-1' })
    });
  }
  WB.cards.firm = firmCard;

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
    ['industry'].forEach((k) => { if (ff[k]) items.push([k, ff[k]]); });
    if (ff.rating) items.push(['rating', `${ff.rating}+ rating`]);
    if (ff.jobs) items.push(['jobs', `${ff.jobs}+ jobs`]);
    if (ff.verified) items.push(['verified', 'Verified only']);
    root.innerHTML = `${items.length ? `<div class="mb-3">${WB.chipRow(items, 'firm-chip', 'firm-clear')}</div>` : ''}
      <p class="text-sm text-slate-500 mb-3" role="status">${U.plural(list.length, 'company', 'companies')}</p>
      ${list.length ? `<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" data-stagger>${list.map(firmCard).join('')}</div>` : U.emptyCard('building-2', 'No matching contractors', '', btn('Clear filters', { variant: 'primary', action: 'firm-clear' }))}`;
    U.icons();
  }
  WB.action('firm-chip', (el) => { const k = el.dataset.id; ff[k] = k === 'verified' ? false : ''; WB.refresh(); });
  WB.action('firm-clear', () => { ff = blankF(); WB.refresh(); });
  WB.action('firm-filters', () => { fPanel = !fPanel; document.getElementById('firm-filter-panel').classList.toggle('hidden', !fPanel); document.querySelector('[data-action="firm-filters"]').setAttribute('aria-expanded', String(fPanel)); });

  WB.page('worker/contractors', () => {
    const f = ff;
    const extra = ['industry', 'rating', 'jobs'].filter((k) => f[k] !== '').length + (f.verified ? 1 : 0);
    const html = `
      ${U.pageHeader('Companies')}
      <form id="firm-search" role="search" class="${c.card} p-3 sm:p-4 grid grid-cols-2 md:flex gap-2 sm:gap-3">
        <div class="relative col-span-2 md:flex-1"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon('search')}</span><input type="search" name="q" value="${esc(f.q)}" class="${c.input} !pl-9 !min-h-[44px]" placeholder="Search by company name" aria-label="Search by company name" autocomplete="off"></div>
        <div class="md:w-48">${U.select('location', K.LOCATIONS, f.location, { placeholder: 'Any city', label: 'City', id: 'firm-location' })}</div>
        ${filterToggle('firm-filters', 'firm-filter-panel', fPanel, extra)}
      </form>
      <form id="firm-filter-panel" class="${fPanel ? '' : 'hidden'} mt-3 ${c.card} p-4" aria-label="More filters">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          ${U.field('industry', 'Trade', U.select('industry', [...new Set(state.contractors.map((x) => x.industry))].sort(), f.industry, { placeholder: 'Any trade' }))}
          ${U.field('rating', 'Rating', U.select('rating', [['4.0', '4.0 and up'], ['4.5', '4.5 and up'], ['4.7', '4.7 and up']], f.rating, { placeholder: 'Any rating' }))}
          ${U.field('jobs', 'Jobs done', U.select('jobs', [['50', '50 or more'], ['100', '100 or more'], ['200', '200 or more']], f.jobs, { placeholder: 'Any number' }))}
          <label class="flex items-center gap-2 text-sm font-medium text-slate-700 min-h-[40px] sm:mt-6"><input type="checkbox" name="verified" class="w-5 h-5 accent-brand-600" ${f.verified ? 'checked' : ''}> Verified only</label>
        </div>
      </form>
      <div id="firm-results" class="mt-4 min-w-0"></div>`;
    return {
      title: 'Companies', nav: 'contractors', html,
      mount(root) {
        wireDiscovery(root, ['#firm-search', '#firm-filter-panel'], ([search, panel]) => {
          const a = U.formData(search);
          ff = Object.assign(blankF(), U.formData(panel), { q: a.q, location: a.location, verified: panel.elements.verified.checked });
        }, paintFirms);
      }
    };
  });

  function firmSections(f) {
    const jobs = S.activeJobsOf(f.id);
    const role = state.session.role === 'worker' ? 'worker' : 'contractor';
    return `
      ${U.section(`Open jobs (${jobs.length})`, jobs.length ? `<ul class="divide-y divide-slate-100">${jobs.map((j) => `<li><a href="#/${role}/jobs/${j.id}" class="py-3 flex items-center gap-3 group">${U.jobIcon(j.category)}<div class="flex-1 min-w-0"><div class="text-sm font-semibold group-hover:text-brand-700">${esc(j.title)}</div><div class="text-xs text-slate-500">${U.payRange(j)} · ${esc(j.location.replace(', Texas', ''))}</div></div>${icon('chevron-right', 'w-4 h-4 text-slate-300')}</a></li>`).join('')}</ul>` : '<p class="text-sm text-slate-500">No open jobs right now.</p>', { bodyCls: 'px-4 sm:px-5 pb-2' })}
      ${f.overview || f.description ? U.section('About', `<p class="text-sm leading-6 text-slate-700 whitespace-pre-line">${esc(f.overview || f.description)}</p>`) : ''}
      ${f.reviews && f.reviews.length ? U.section(`Reviews (${f.reviews.length})`, reviews(f.reviews)) : ''}
      ${f.pastProjects && f.pastProjects.length ? U.section('Past projects', `<div class="grid sm:grid-cols-2 gap-3">${f.pastProjects.map((pr) => `<div class="rounded-xl border border-slate-200 p-4"><div class="text-xs font-medium text-slate-500">${esc(pr.year)}</div><div class="mt-1 text-sm font-semibold">${esc(pr.title)}</div><p class="mt-1 text-sm text-slate-600">${esc(pr.summary)}</p></div>`).join('')}</div>`) : ''}`;
  }
  WB.firmSections = firmSections;

  WB.page('worker/contractors/:id', ({ id }) => {
    const f = S.contractor(id);
    if (!f) return WB.notFound('That company was not found.', '#/worker/contractors', 'Back to Companies');
    const html = `
      ${U.back('#/worker/contractors', 'Back to Companies')}
      <div class="${c.card} p-5 sm:p-6">
        <div class="flex flex-col sm:flex-row gap-4">${U.avatar(f, 'xl')}<div class="min-w-0 flex-1"><h1 class="text-xl font-semibold tracking-tight">${esc(f.company)}</h1><p class="text-sm text-slate-600">${esc(f.description)}</p><div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">${U.meta('map-pin', f.location)}${U.stars(f.rating, f.reviewCount)}${U.badge(f.verification)}</div></div></div>
        <div class="mt-5 flex flex-col sm:flex-row gap-2">${btn('Message', { variant: 'primary', icon: 'message-circle', action: 'msg-contractor', id: f.id })}${f.website ? `<a href="${esc(f.website)}" target="_blank" rel="noopener" class="${U.BTN.base} ${U.BTN.secondary} ${U.BTN.md}">${icon('external-link')}<span>Website</span></a>` : ''}</div>
      </div>
      <div class="mt-5 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div class="space-y-5 min-w-0">${firmSections(f)}</div>
        <aside class="order-first xl:order-none">${U.section('Details', U.dl([['Trade', f.industry], ['City', f.location.replace(', Texas', '')], ['Contact', f.contactName], ['Jobs done', String(f.completedJobs)]]))}</aside>
      </div>`;
    return { title: 'Company', nav: 'contractors', html };
  });

  /* ================= Invitations ================= */
  function invitationTile(i, w) {
    const j = S.job(i.jobId); const other = w ? S.contractor(i.contractorId) : S.worker(i.workerId);
    const app = S.applicationOf(i.workerId, i.jobId);
    const jobHref = `#/${w ? 'worker' : 'contractor'}/jobs/${j.id}`;
    const pending = i.status === 'Pending';
    let actions;
    if (pending && w) actions = `${btn('No Thanks', { action: 'inv-decline', id: i.id, cls: 'flex-1' })}${btn('Apply', { variant: 'soft', icon: 'check', action: 'inv-accept', id: i.id, cls: 'flex-1' })}`;
    else if (pending) actions = `${btn('Message', { variant: 'soft', icon: 'message-circle', action: 'inv-message', id: i.id, cls: 'flex-1' })}${btn('Cancel', { variant: 'ghost', action: 'inv-withdraw', id: i.id })}`;
    else if (app) actions = btn(w ? 'View Application' : 'See Applicant', { variant: 'soft', href: w ? `#/worker/applications/${app.id}` : `#/contractor/workers/${i.workerId}?app=${app.id}`, cls: 'flex-1' });
    else actions = btn('View Job', { href: jobHref, cls: 'flex-1' });
    return U.card({
      href: w ? jobHref : `#/contractor/workers/${other.id}`,
      lead: U.avatar(other, 'md'),
      title: w ? j.title : other.name,
      sub: esc(w ? other.company : j.title),
      corner: U.badge(i.status),
      price: U.rate(i.rate, j.paymentType),
      note: WB.cityNote(j.location),
      actions
    });
  }

  function invitationsPage(role) {
    const me = S.me();
    const w = role === 'worker';
    const all = state.invitations.filter((i) => (w ? i.workerId : i.contractorId) === me.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const tile = (i) => invitationTile(i, w);
    return `
      ${U.pageHeader(w ? 'My Jobs' : 'My Workers')}
      ${WB.hub(w ? 'worker' : 'hired', 'invited')}
      ${U.cardList(all.filter((i) => i.status === 'Pending').map(tile), all.filter((i) => i.status !== 'Pending').map(tile), 'Older invitations', U.emptyCard('mail', w ? 'No new invitations' : 'No invitations waiting', '', btn(w ? 'Find Jobs' : 'Find Workers', { variant: 'primary', href: w ? '#/worker/jobs' : '#/contractor/workers' })))}`;
  }
  WB.page('worker/invitations', () => ({ title: 'My Jobs', nav: 'contracts', html: invitationsPage('worker') }));
  WB.page('contractor/invitations', () => ({ title: 'My Workers', nav: 'contracts', html: invitationsPage('contractor') }));

  WB.action('inv-accept', (el) => {
    const i = S.invitation(el.dataset.id);
    const j = S.job(i.jobId);
    if (S.applicationOf(i.workerId, i.jobId)) { A.acceptExistingInvitation(i.id); WB.refresh(); return U.toast('Invitation accepted'); }
    if (j.status !== 'Active') return U.toast(`This job is ${j.status.toLowerCase()}, so you cannot apply right now.`, 'error');
    return WB.openApply(j.id, { rate: i.rate });
  });
  WB.action('inv-decline', (el) => {
    const i = S.invitation(el.dataset.id);
    U.confirm({ title: 'Not interested?', message: S.job(i.jobId).title, confirmLabel: 'No Thanks', cancelLabel: 'Keep', danger: true, onConfirm: () => { const r = A.declineInvitation(i.id); WB.refresh(); U.toast(r.ok ? 'Invitation declined' : r.error, r.ok ? 'info' : 'error'); } });
  });
  WB.action('inv-withdraw', (el) => {
    const i = S.invitation(el.dataset.id);
    U.confirm({ title: 'Withdraw this invitation?', message: `${S.worker(i.workerId).name} will no longer be able to accept.`, confirmLabel: 'Withdraw', danger: true, onConfirm: () => { const r = A.withdrawInvitation(i.id); WB.refresh(); U.toast(r.ok ? 'Invitation withdrawn' : r.error, r.ok ? 'info' : 'error'); } });
  });
  WB.action('inv-message', (el) => {
    const i = S.invitation(el.dataset.id);
    const conv = S.findConversation(i.workerId, i.contractorId, i.jobId) || A.openConversation({ workerId: i.workerId, contractorId: i.contractorId, jobId: i.jobId, invitationId: i.id });
    WB.nav(`#/${state.session.role === 'worker' ? 'worker' : 'contractor'}/messages/${conv.id}`);
  });
})();
