/* Contractor side: posting jobs, managing posts and reviewing applicants. */
(function () {
  const WB = window.WB;
  const U = WB.ui;
  const K = WB.constants;
  const { state, get: S, do: A } = WB.store;
  const { esc, btn, icon, c } = U;

  /* ================= Post a Job (3 short steps, then a check) ================= */
  const STEPS = ['The work', 'When & where', 'Pay', 'Check'];
  let wizard = null;
  WB.resetWizard = () => { wizard = null; };

  const emptyJob = () => ({
    title: '', category: '', description: '', skills: [], experienceLevel: 'Intermediate', responsibilities: [], requirements: [],
    location: S.me().location, workMode: 'On-site', jobType: 'Contract', workersNeeded: 1, startDate: U.todayStr(14), duration: '', schedule: '', deadline: '',
    paymentType: 'Hourly', rateMin: '', rateMax: '', currency: 'INR', benefits: ''
  });

  function validate(step, d, publishing) {
    const e = {};
    if (step === 0) {
      if (d.title.length < 3) e.title = 'Write a job title.';
      if (!d.category) e.category = 'Choose a trade.';
      if (d.description.length < 15) e.description = 'Say a little more about the work (one or two lines).';
    }
    if (step === 1) {
      if (!d.location) e.location = 'Choose a city.';
      if (!(Number(d.workersNeeded) >= 1 && Number.isInteger(Number(d.workersNeeded)))) e.workersNeeded = 'Enter 1 or more.';
      if (!d.startDate) e.startDate = 'Choose a start date.';
      else if (publishing && d.startDate < U.todayStr()) e.startDate = 'Choose today or a later date.';
      if (d.deadline && d.startDate && d.deadline > d.startDate) e.deadline = 'Apply-by should be on or before the start date.';
      else if (d.deadline && publishing && d.deadline < U.todayStr()) e.deadline = 'The apply-by date has passed.';
    }
    if (step === 2) {
      if (!d.paymentType) e.paymentType = 'Choose how you pay.';
      if (!(Number(d.rateMin) > 0)) e.rateMin = 'Enter the pay.';
      else if (d.rateMax !== '' && d.rateMax != null && Number(d.rateMax) < Number(d.rateMin)) e.rateMax = 'Must be the same or more than the first amount.';
    }
    return e;
  }

  /* Pull the visible step's values into the wizard data. */
  function collect() {
    const form = document.getElementById('job-form');
    if (!form) return;
    const v = U.formData(form);
    if ('responsibilities' in v) v.responsibilities = U.lines(v.responsibilities);
    if ('requirements' in v) v.requirements = U.lines(v.requirements);
    Object.assign(wizard.data, v);
  }

  function asJob() {
    const d = wizard.data;
    return Object.assign({}, d, {
      id: wizard.jobId || 'preview', contractorId: S.me().id, postedAt: new Date().toISOString(), status: 'Active',
      title: d.title || 'Untitled job', rateMin: Number(d.rateMin) || 0, rateMax: Number(d.rateMax) || Number(d.rateMin) || 0, workersNeeded: Number(d.workersNeeded) || 1,
      jobType: d.jobType || 'Contract', deadline: d.deadline || defaultDeadline(d.startDate)
    });
  }
  function defaultDeadline(start) {
    if (!start) return '';
    const d = U.toDate(start); d.setDate(d.getDate() - 3);
    const s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return s < U.todayStr() ? start : s;
  }

  function stepBody(step) {
    const d = wizard.data;
    const grid = (body) => `<div class="grid sm:grid-cols-2 gap-4">${body}</div>`;
    if (step === 0) {
      return `${grid(`
        ${U.field('title', 'Job title', U.input('title', d.title, { placeholder: 'e.g. Electrician for office lights', maxlength: 90 }), { required: true, cls: 'sm:col-span-2' })}
        ${U.field('category', 'Trade', U.select('category', K.CATEGORIES, d.category, { placeholder: 'Choose a trade' }), { required: true })}
        ${U.field('skills', 'Skills needed', U.tagPicker('skills', d.skills, K.SKILLS), { optional: true })}
        ${U.field('description', 'What needs to be done?', U.textarea('description', d.description, { rows: 3, placeholder: 'e.g. Replace 40 ceiling lights in a two-floor office.' }), { required: true, cls: 'sm:col-span-2' })}`)}
        ${U.more('More details (optional)', grid(`
          ${U.field('responsibilities', 'Tasks', U.textarea('responsibilities', d.responsibilities.join('\n'), { rows: 3, placeholder: 'One per line' }), { optional: true })}
          ${U.field('requirements', 'Must have', U.textarea('requirements', d.requirements.join('\n'), { rows: 3, placeholder: 'One per line, e.g. Own tools' }), { optional: true })}
          ${U.field('experienceLevel', 'Experience', U.select('experienceLevel', K.EXPERIENCE, d.experienceLevel), {})}`), { cls: 'mt-4', icon: 'list' })}`;
    }
    if (step === 1) {
      return `${grid(`
        ${U.field('location', 'City', U.select('location', K.LOCATIONS, d.location, { placeholder: 'Choose a city' }), { required: true })}
        ${U.field('startDate', 'Start date', U.input('startDate', d.startDate, { type: 'date' }), { required: true })}
        ${U.field('workersNeeded', 'How many workers?', U.input('workersNeeded', d.workersNeeded, { type: 'number', min: 1, step: 1 }), { required: true })}
        ${U.field('duration', 'How long?', U.input('duration', d.duration, { placeholder: 'e.g. 2 weeks' }), { optional: true })}
        ${U.field('schedule', 'Working hours', U.input('schedule', d.schedule, { placeholder: 'e.g. Mon–Fri, 7 AM – 3 PM' }), { optional: true, cls: 'sm:col-span-2' })}`)}
        ${U.more('More details (optional)', grid(`
          ${U.field('jobType', 'Job type', U.select('jobType', K.JOB_TYPES, d.jobType), {})}
          ${U.field('workMode', 'Work place', U.select('workMode', K.WORK_MODES, d.workMode), {})}
          ${U.field('deadline', 'Apply by', U.input('deadline', d.deadline, { type: 'date' }), { optional: true })}`), { cls: 'mt-4', icon: 'list' })}`;
    }
    if (step === 2) {
      const per = { Hourly: 'per hour', Daily: 'per day', 'Fixed price': 'total' }[d.paymentType];
      return grid(`
        ${U.field('paymentType', 'How do you pay?', U.select('paymentType', [['Hourly', 'By the hour'], ['Daily', 'By the day'], ['Fixed price', 'One price for the whole job']], d.paymentType), { required: true, cls: 'sm:col-span-2' })}
        ${U.field('rateMin', `Pay from (₹ ${per})`, U.input('rateMin', d.rateMin, { type: 'number', min: 1, step: 'any' }), { required: true })}
        ${U.field('rateMax', `Up to (₹ ${per})`, U.input('rateMax', d.rateMax, { type: 'number', min: 1, step: 'any' }), { optional: true })}
        ${U.field('benefits', 'Extras', U.textarea('benefits', d.benefits, { rows: 2, placeholder: 'e.g. Parking, tools supplied, weekly pay' }), { optional: true, cls: 'sm:col-span-2' })}`);
    }
    const j = asJob();
    const edit = (n, label) => `<button type="button" class="${c.link}" data-step="${n}">Edit<span class="sr-only"> ${label}</span></button>`;
    const group = (n, title, body) => `<section class="rounded-xl border border-slate-200 p-4"><div class="flex items-center justify-between mb-3"><h3 class="font-semibold">${title}</h3>${edit(n, title)}</div>${body}</section>`;
    return `<div class="space-y-4">
      ${group(0, 'The work', `${U.dl([['Job title', j.title], ['Trade', j.category]], 'grid-cols-1 sm:grid-cols-2')}<p class="mt-3 text-sm text-slate-700 whitespace-pre-line">${esc(j.description)}</p>${j.skills.length ? `<div class="mt-3">${U.tags(j.skills)}</div>` : ''}`)}
      ${group(1, 'When & where', U.dl([['City', j.location], ['Start', U.date(j.startDate)], ['Workers', String(j.workersNeeded)], j.duration && ['How long', j.duration], j.schedule && ['Hours', j.schedule]], 'grid-cols-2 sm:grid-cols-3'))}
      ${group(2, 'Pay', U.dl([['Pay', U.payRange(j)], j.benefits && ['Extras', j.benefits]], 'grid-cols-1 sm:grid-cols-2'))}
    </div>`;
  }

  function paintWizard(focusHeading) {
    const root = document.getElementById('wizard');
    if (!root) return;
    const step = wizard.step;
    const existing = wizard.jobId && S.job(wizard.jobId);
    const live = existing && existing.status !== 'Draft';
    root.innerHTML = `
      <ol class="flex items-center gap-2 mb-5" aria-label="Progress">${STEPS.map((s, i) => `<li class="flex-1 min-w-0" ${i === step ? 'aria-current="step"' : ''}><button type="button" data-step="${i}" class="w-full text-left" ${i > wizard.reached ? 'disabled' : ''}><span class="block h-1.5 rounded-full ${i <= step ? 'bg-brand-600' : 'bg-slate-200'}"></span><span class="mt-2 flex items-center gap-1.5 text-xs font-medium ${i === step ? 'text-brand-700' : 'text-slate-500'}">${i < step ? icon('check', 'w-3.5 h-3.5') : `<span>${i + 1}.</span>`}<span class="truncate ${i === step ? '' : 'hidden sm:inline'}">${s}</span></span></button></li>`).join('')}</ol>
      <div class="${c.card} p-4 sm:p-6" ${focusHeading ? 'data-step-panel' : ''}>
        <h2 class="sr-only" tabindex="-1" id="wizard-heading">Step ${step + 1}: ${STEPS[step]}</h2>
        <form id="job-form" novalidate>${stepBody(step)}<button type="submit" class="hidden">Continue</button></form>
      </div>
      <div class="mt-4 flex flex-col-reverse sm:flex-row gap-2">
        ${step > 0 ? btn('Back', { icon: 'arrow-left', data: { nav: 'back' } }) : btn('Cancel', { variant: 'ghost', href: '#/contractor/jobs' })}
        <span class="flex-1"></span>
        ${live ? '' : btn('Save as Draft', { icon: 'save', data: { nav: 'draft' } })}
        ${step < 3 ? btn('Next', { variant: 'primary', icon: 'arrow-right', data: { nav: 'next' } }) : btn(live ? 'Save Changes' : 'Post Job', { variant: 'primary', icon: live ? 'check' : 'rocket', data: { nav: 'publish' } })}
      </div>`;
    const form = root.querySelector('#job-form');
    U.initTagPickers(form);
    form.addEventListener('submit', (e) => { e.preventDefault(); go('next'); });
    const sync = (e) => { if (e.target.name === 'paymentType') { collect(); paintWizard(); document.getElementById('f-paymentType').focus(); } else collect(); };
    form.addEventListener('change', sync);
    form.addEventListener('input', collect);
    U.icons();
    const panel = root.querySelector('[data-step-panel]');
    if (panel) panel.classList.add('wb-bubble');
    if (focusHeading) { window.scrollTo({ top: 0, behavior: 'smooth' }); root.querySelector('#wizard-heading').focus({ preventScroll: true }); }
  }

  function toStep(n) { wizard.step = n; wizard.reached = Math.max(wizard.reached, n); paintWizard(true); }

  /* First invalid step before `limit`; jumps there and shows its errors. */
  function firstInvalid(limit, publishing) {
    for (let i = 0; i < limit; i++) {
      const e = validate(i, wizard.data, publishing);
      if (Object.keys(e).length) {
        if (wizard.step !== i) toStep(i);
        U.showErrors(document.getElementById('job-form'), e);
        return true;
      }
    }
    return false;
  }

  function finalize(publish) {
    const d = asJob();
    const data = Object.assign({}, d, { id: wizard.jobId || undefined });
    ['postedAt', 'status', 'contractorId'].forEach((k) => delete data[k]);
    if (data.paymentType === 'Fixed price') data.estHours = 40;
    if (!publish && !wizard.data.jobType) data.jobType = 'Contract';
    return A.saveJob(S.me().id, data, publish);
  }

  function go(dir, button) {
    collect();
    if (dir === 'back') return toStep(wizard.step - 1);
    if (dir === 'next') {
      if (wizard.step < 3) {
        const e = validate(wizard.step, wizard.data, false);
        if (U.showErrors(document.getElementById('job-form'), e)) toStep(wizard.step + 1);
      }
      return undefined;
    }
    if (dir === 'preview') {
      const j = asJob();
      return U.modal({ title: 'Preview', size: 'lg', body: `<div class="space-y-4">${WB.cards.job(j, { preview: true })}${WB.jobBody(j)}</div>`, footer: btn('Close preview', { variant: 'primary', data: { close: '1' } }) });
    }
    if (dir === 'draft') {
      if (wizard.data.title.length < 3) {
        if (wizard.step !== 0) toStep(0);
        return U.showErrors(document.getElementById('job-form'), { title: 'Add a job title before saving a draft.' });
      }
      const res = finalize(false);
      wizard = null;
      U.toast('Draft saved');
      return WB.nav(`#/contractor/jobs?tab=Drafts&saved=${res.job.id}`);
    }
    if (dir === 'publish') {
      const existing = wizard.jobId && S.job(wizard.jobId);
      const live = existing && existing.status !== 'Draft';
      if (firstInvalid(3, !live)) return undefined;
      return U.busy(button, () => {
        const res = finalize(!live);
        wizard = null;
        U.toast(live ? 'Changes saved' : 'Job posted');
        WB.nav(`#/contractor/jobs/${res.job.id}`);
      });
    }
    return undefined;
  }

  function renderWizard(id) {
    let job = null;
    if (id) {
      job = S.job(id);
      if (!job || job.contractorId !== S.me().id) return WB.notFound('That job post was not found.', '#/contractor/jobs', 'Back to My Jobs');
      if (job.status === 'Closed') return WB.notFound('Closed jobs can no longer be edited.', '#/contractor/jobs?tab=Closed', 'Back to My Jobs');
    }
    if (!wizard || wizard.jobId !== (id || null)) {
      const data = emptyJob();
      if (job) Object.keys(data).forEach((k) => { if (job[k] !== undefined) data[k] = Array.isArray(job[k]) ? job[k].slice() : job[k]; });
      wizard = { jobId: id || null, step: 0, reached: job ? 3 : 0, data };
    }
    const title = job ? 'Edit Job' : 'Post a Job';
    return {
      title, nav: job ? 'jobs' : 'post', keepForm: true,
      html: `<div class="max-w-3xl mx-auto">${U.pageHeader(title)}<div id="wizard"></div></div>`,
      mount(root) {
        root.querySelector('#wizard').addEventListener('click', (e) => {
          const nav = e.target.closest('[data-nav]');
          const step = e.target.closest('[data-step]');
          if (nav) go(nav.dataset.nav, nav);
          else if (step && !step.disabled) {
            collect();
            const n = Number(step.dataset.step);
            if (n <= wizard.step || !firstInvalid(n, false)) toStep(n);
          }
        });
        paintWizard();
      }
    };
  }
  WB.page('contractor/post-job', () => renderWizard(null));
  WB.page('contractor/post-job/:id', ({ id }) => renderWizard(id));

  /* ================= My Jobs (job posts) ================= */

  function jobCounts(job) {
    const apps = S.applicationsFor(job.id);
    return { applicants: apps.length, shortlisted: apps.filter((a) => a.shortlisted && a.status !== 'Declined').length, hired: S.hiredFor(job.id) };
  }

  function jobActions(job, withView) {
    const a = [];
    if (withView) a.push(btn('View Job', { size: 'sm', href: `#/contractor/jobs/${job.id}` }));
    if (job.status !== 'Draft') a.push(btn('View Applicants', { size: 'sm', variant: 'soft', icon: 'users', href: `#/contractor/jobs/${job.id}/applicants` }));
    if (job.status !== 'Closed') a.push(btn('Edit Job', { size: 'sm', icon: 'pencil', href: `#/contractor/post-job/${job.id}` }));
    if (job.status === 'Draft') a.push(btn('Publish', { size: 'sm', variant: 'primary', icon: 'rocket', action: 'job-publish', id: job.id }), btn('Delete Draft', { size: 'sm', variant: 'dangerOutline', icon: 'trash-2', action: 'job-delete', id: job.id }));
    if (job.status === 'Active') a.push(btn('Pause Job', { size: 'sm', icon: 'pause', action: 'job-pause', id: job.id }));
    if (job.status === 'Paused') a.push(btn('Resume Job', { size: 'sm', variant: 'primary', icon: 'play', action: 'job-resume', id: job.id }));
    if (['Active', 'Paused'].includes(job.status)) a.push(btn('Close Job', { size: 'sm', variant: 'dangerOutline', icon: 'lock', action: 'job-close', id: job.id }));
    return a.join('');
  }

  const change = (id, status, message) => { const r = A.setJobStatus(id, status); WB.refresh(); U.toast(r.ok ? message : r.error, r.ok ? 'success' : 'error'); };
  WB.action('job-pause', (el) => change(el.dataset.id, 'Paused', 'Job paused'));
  WB.action('job-resume', (el) => change(el.dataset.id, 'Active', 'Job resumed'));
  WB.action('job-publish', (el) => {
    const job = S.job(el.dataset.id);
    const data = Object.assign(emptyJob(), job);
    for (let i = 0; i < 3; i++) {
      const errors = validate(i, data, true);
      if (Object.keys(errors).length) {
        U.toast(`Before publishing: ${Object.values(errors)[0]}`, 'error');
        return WB.nav(`#/contractor/post-job/${job.id}`);
      }
    }
    return change(job.id, 'Active', 'Job published');
  });
  WB.action('job-close', (el) => {
    const job = S.job(el.dataset.id);
    U.confirm({ title: 'Close this job?', message: 'It will stop accepting applications and cannot be reopened.', confirmLabel: 'Close Job', danger: true, onConfirm: () => change(job.id, 'Closed', 'Job closed') });
  });
  WB.action('job-delete', (el) => {
    const job = S.job(el.dataset.id);
    U.confirm({
      title: 'Delete this draft?', message: `“${job.title}” will be permanently removed.`, confirmLabel: 'Delete Draft', danger: true,
      onConfirm: () => { const r = A.deleteDraft(job.id); if (location.hash.startsWith(`#/contractor/jobs/${job.id}`)) WB.nav('#/contractor/jobs?tab=Drafts'); else WB.refresh(); U.toast(r.ok ? 'Draft deleted.' : r.error, r.ok ? 'success' : 'error'); }
    });
  });

  const STATUS_ORDER = { Active: 0, Draft: 1, Paused: 2, Closed: 3 };

  function jobTile(j, highlight) {
    const n = jobCounts(j);
    const fresh = S.applicationsFor(j.id).filter((a) => a.status === 'Submitted').length;
    const applicants = (variant) => btn('See Applicants', { variant, href: `#/contractor/jobs/${j.id}/applicants`, cls: 'flex-1' });
    const main = {
      Draft: () => btn('Post It', { variant: 'soft', icon: 'rocket', action: 'job-publish', id: j.id, cls: 'flex-1' }),
      Active: () => applicants('soft'),
      Paused: () => btn('Resume', { variant: 'soft', icon: 'play', action: 'job-resume', id: j.id, cls: 'flex-1' }),
      Closed: () => applicants('secondary')
    }[j.status]();
    const more = U.menu(`job-${j.id}`, `More actions for ${j.title}`, [
      { label: 'View Job', icon: 'eye', href: `#/contractor/jobs/${j.id}` },
      j.status !== 'Closed' && { label: 'Edit', icon: 'pencil', href: `#/contractor/post-job/${j.id}` },
      j.status === 'Paused' && { label: 'See Applicants', icon: 'users', href: `#/contractor/jobs/${j.id}/applicants` },
      j.status === 'Active' && { label: 'Pause Job', icon: 'pause', action: 'job-pause', id: j.id },
      ['Active', 'Paused'].includes(j.status) && { label: 'Close Job', icon: 'lock', action: 'job-close', id: j.id, danger: true },
      j.status === 'Draft' && { label: 'Delete Draft', icon: 'trash-2', action: 'job-delete', id: j.id, danger: true }
    ]);
    return U.card({
      href: `#/contractor/jobs/${j.id}`, lead: U.jobIcon(j.category), title: j.title,
      sub: WB.cityNote(j.location), corner: U.badge(j.status),
      price: j.rateMax ? U.payRange(j) : 'Pay not set',
      note: j.status === 'Draft' ? '' : fresh ? `<b class="text-brand-700">${fresh} new</b> · ${n.applicants} applied` : `${n.applicants} applied`,
      actions: `${main}${more}`,
      cls: highlight ? 'ring-2 ring-brand-200' : ''
    });
  }

  WB.page('contractor/jobs', (params, query) => {
    const mine = S.jobsOf(S.me().id).sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.postedAt.localeCompare(a.postedAt));
    const tile = (j) => jobTile(j, query.saved === j.id);
    const html = `
      ${U.pageHeader('My Jobs')}
      ${WB.hub('posts', 'jobs', btn('Post a Job', { variant: 'primary', icon: 'plus', href: '#/contractor/post-job' }))}
      ${U.cardList(mine.filter((j) => j.status !== 'Closed').map(tile), mine.filter((j) => j.status === 'Closed').map(tile), 'Closed jobs', U.emptyCard('briefcase', 'No jobs posted yet', '', btn('Post a Job', { variant: 'primary', href: '#/contractor/post-job' })))}`;
    return { title: 'My Jobs', nav: 'jobs', html };
  });

  WB.page('contractor/jobs/:id', ({ id }) => {
    const job = S.job(id);
    if (!job || job.contractorId !== S.me().id) return WB.notFound('That job post was not found.', '#/contractor/jobs', 'Back to My Jobs');
    const n = jobCounts(job);
    const apps = S.applicationsFor(job.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4);
    const html = `
      ${U.back('#/contractor/jobs', 'Back to My Jobs')}
      <div class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div class="space-y-5 min-w-0">
          <div class="${c.card} p-5 sm:p-6">
            <div class="flex flex-wrap items-start justify-between gap-3"><div class="min-w-0"><h1 class="text-xl font-semibold tracking-tight">${esc(job.title)}</h1><p class="mt-1 text-sm text-slate-500">${job.status === 'Draft' ? 'Saved' : 'Posted'} ${U.ago(job.postedAt)}</p></div>${U.badge(job.status)}</div>
            ${job.rateMax ? WB.jobFacts(job) : `<p class="mt-4 text-sm font-medium text-amber-700">Pay not set yet</p>`}
            <div class="mt-5 grid grid-cols-2 sm:flex sm:flex-wrap gap-2">${jobActions(job, false)}</div>
          </div>
          ${WB.jobBody(job)}
        </div>
        <aside class="space-y-5">
          ${U.section('Hiring', `${U.dl([['Applied', String(n.applicants)], ['Hired', `${n.hired} of ${job.workersNeeded}`]])}<div class="mt-4">${U.meter(Math.min(100, Math.round((n.hired / (job.workersNeeded || 1)) * 100)), 'Positions filled')}</div>`)}
          ${job.status === 'Draft' ? '' : U.section('Latest applicants', apps.length ? `<ul class="divide-y divide-slate-100">${apps.map((a) => { const w = S.worker(a.workerId); return `<li class="py-3 flex items-center gap-3">${U.avatar(w, 'sm')}<div class="flex-1 min-w-0"><a href="#/contractor/workers/${w.id}?app=${a.id}" class="block text-sm font-semibold truncate hover:text-brand-700">${esc(w.name)}</a><div class="text-xs text-slate-500">${U.rate(a.proposedRate, a.rateType)}</div></div>${U.badge(a.status === 'Submitted' ? 'New' : a.status)}</li>`; }).join('')}</ul>` : U.empty('users', 'No applicants yet', '', btn('Find Workers', { size: 'sm', variant: 'soft', href: '#/contractor/workers' })), { bodyCls: 'px-4 sm:px-5 pb-2' })}
        </aside>
      </div>`;
    return { title: 'My Jobs', nav: 'jobs', html };
  });

  /* ================= Applicants ================= */
  const STAGE = { Submitted: 0, 'Under Review': 0, Shortlisted: 1, Discussion: 1, 'Offer Received': 2, Accepted: 3, Declined: 4 };
  const contractorStatus = (s) => ({ Submitted: 'New', Discussion: 'In Discussion', 'Offer Received': 'Offer Sent', Accepted: 'Hired' }[s] || s);
  const contractorLabel = (s) => ({ 'Offer Received': 'Offer sent', Accepted: 'Hired' }[s] || '');

  WB.offerButton = (workerId, jobId, o) => {
    const k = S.contractFor(workerId, jobId);
    if (!k) return btn('Send Offer', Object.assign({ variant: 'primary', icon: 'file-signature', action: 'offer', id: workerId, data: { job: jobId } }, o));
    if (k.status === 'Draft') return btn('Continue Draft', Object.assign({ variant: 'primary', icon: 'file-pen', action: 'offer-edit', id: k.id }, o));
    return btn(['Offer Sent', 'Changes Requested'].includes(k.status) ? 'View Offer' : 'View Work', Object.assign({ variant: 'soft', icon: 'file-text', href: `#/contractor/contracts/${k.id}` }, o));
  };

  function applicantCard(a, showJob) {
    const w = S.worker(a.workerId); const j = S.job(a.jobId);
    const done = ['Accepted', 'Declined'].includes(a.status);
    const canShortlist = ['Submitted', 'Under Review'].includes(a.status);
    const profile = `#/contractor/workers/${w.id}?app=${a.id}`;
    const main = a.status === 'Declined'
      ? btn('View Profile', { href: profile, cls: 'flex-1' })
      : `${canShortlist ? btn('Shortlist', { variant: 'secondary', icon: 'star', action: 'shortlist', id: a.id, cls: 'flex-1' }) : ''}${WB.offerButton(w.id, j.id, { variant: 'soft', icon: '', cls: 'flex-1' })}`;
    const more = U.menu(`app-${a.id}`, `More actions for ${w.name}`, [
      { label: 'View Profile', icon: 'user', href: profile },
      { label: 'Message', icon: 'message-circle', action: 'app-discuss', id: a.id },
      showJob && { label: 'View Job', icon: 'briefcase', href: `#/contractor/jobs/${j.id}` },
      !done && { label: 'Decline', icon: 'x', action: 'decline-app', id: a.id, danger: true }
    ]);
    return U.card({
      href: profile, lead: U.avatar(w, 'lg'),
      title: w.name, titleExtra: w.verified ? U.verified(true, true) : '',
      sub: esc(showJob ? j.title : w.title),
      corner: U.badge(contractorStatus(a.status), contractorLabel(a.status)),
      price: U.rate(a.proposedRate, a.rateType),
      note: `${U.stars(w.rating)}`,
      actions: `${main}${more}`
    });
  }

  /* New ones first, then shortlisted, offers and hires; declined are folded away. */
  function applicantsView(apps, showJob, emptyAction) {
    const sorted = apps.slice().sort((a, b) => STAGE[a.status] - STAGE[b.status] || b.createdAt.localeCompare(a.createdAt));
    const tile = (a) => applicantCard(a, showJob);
    return U.cardList(sorted.filter((a) => a.status !== 'Declined').map(tile), sorted.filter((a) => a.status === 'Declined').map(tile), 'Declined', U.emptyCard('users', 'No applicants yet', '', emptyAction));
  }

  WB.page('contractor/jobs/:id/applicants', ({ id }) => {
    const job = S.job(id);
    if (!job || job.contractorId !== S.me().id) return WB.notFound('That job post was not found.', '#/contractor/jobs', 'Back to My Jobs');
    const html = `
      ${U.back('#/contractor/jobs', 'Back to My Jobs')}
      ${U.pageHeader(job.title, U.payRange(job), btn('Find Workers', { variant: 'soft', icon: 'user-plus', href: '#/contractor/workers' }), { show: true })}
      ${applicantsView(S.applicationsFor(job.id), false, btn('Find Workers', { variant: 'primary', href: '#/contractor/workers' }))}`;
    return { title: 'Applicants', nav: 'jobs', html };
  });

  WB.page('contractor/applicants', (params, query) => {
    const me = S.me();
    const jobs = S.jobsOf(me.id).filter((j) => j.status !== 'Draft');
    const jobId = jobs.some((j) => j.id === query.job) ? query.job : '';
    const apps = state.applications.filter((a) => a.contractorId === me.id && (!jobId || a.jobId === jobId));
    const picker = `<div class="mb-4 sm:w-80">${U.select('jobFilter', jobs.map((j) => [j.id, `${j.title} (${S.applicationsFor(j.id).length})`]), jobId, { placeholder: 'All jobs', label: 'Choose a job' })}</div>`;
    const html = `
      ${U.pageHeader('My Jobs')}
      ${WB.hub('posts', 'applicants', btn('Post a Job', { variant: 'primary', icon: 'plus', href: '#/contractor/post-job' }))}
      ${picker}
      ${applicantsView(apps, !jobId, btn('Find Workers', { variant: 'primary', href: '#/contractor/workers' }))}`;
    return {
      title: 'My Jobs', nav: 'jobs', html,
      mount(root) {
        root.querySelector('#f-jobFilter').addEventListener('change', (e) => WB.nav(`#/contractor/applicants${e.target.value ? `?job=${e.target.value}` : ''}`));
      }
    };
  });

  WB.action('view-applicant', (el) => {
    const a = S.application(el.dataset.id);
    A.markReviewed(a.id);
    WB.nav(`#/contractor/workers/${a.workerId}?app=${a.id}`);
  });
  WB.action('shortlist', (el) => {
    const r = A.shortlist(el.dataset.id);
    if (!r.ok) return U.toast(r.error, 'error');
    WB.refresh();
    return U.toast('Shortlisted');
  });
  WB.action('decline-app', (el) => {
    const a = S.application(el.dataset.id);
    const w = S.worker(a.workerId);
    const pending = S.contractFor(a.workerId, a.jobId);
    U.confirm({
      title: `Decline ${w.name.split(' ')[0]}?`, message: `${w.name} will be told.${pending ? ' The offer will be cancelled.' : ''}`, confirmLabel: 'Decline', cancelLabel: 'Keep', danger: true,
      onConfirm: () => { const r = A.declineApplication(a.id); WB.refresh(); U.toast(r.ok ? 'Application declined' : r.error, r.ok ? 'info' : 'error'); }
    });
  });
})();
