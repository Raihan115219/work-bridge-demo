/* Contractor side: posting jobs, managing posts and reviewing applicants. */
(function () {
  const WB = window.WB;
  const U = WB.ui;
  const K = WB.constants;
  const { state, get: S, do: A } = WB.store;
  const { esc, btn, icon, c } = U;

  /* ================= Post a Job (4 steps) ================= */
  const STEPS = ['Basic information', 'Work details', 'Budget', 'Review'];
  let wizard = null;
  WB.resetWizard = () => { wizard = null; };

  const emptyJob = () => ({
    title: '', category: '', description: '', skills: [], experienceLevel: '', responsibilities: [], requirements: [],
    location: S.me().location, workMode: 'On-site', jobType: '', workersNeeded: 1, startDate: U.todayStr(14), duration: '', schedule: '', deadline: '',
    paymentType: 'Hourly', rateMin: '', rateMax: '', currency: 'USD', benefits: ''
  });

  function validate(step, d, publishing) {
    const e = {};
    if (step === 0) {
      if (d.title.length < 5) e.title = 'Enter a job title of at least 5 characters.';
      if (!d.category) e.category = 'Choose a job category.';
      if (d.description.length < 40) e.description = `Describe the work in at least 40 characters (${d.description.length} so far).`;
      if (!d.skills.length) e.skills = 'Add at least one required skill.';
      if (!d.experienceLevel) e.experienceLevel = 'Choose an experience level.';
    }
    if (step === 1) {
      if (!d.location) e.location = 'Choose a location.';
      if (!d.jobType) e.jobType = 'Choose a job type.';
      if (!(Number(d.workersNeeded) >= 1 && Number.isInteger(Number(d.workersNeeded)))) e.workersNeeded = 'Enter a whole number of 1 or more.';
      if (!d.startDate) e.startDate = 'Choose a start date.';
      else if (publishing && d.startDate < U.todayStr()) e.startDate = 'The start date cannot be in the past.';
      if (!d.duration) e.duration = 'Enter an estimated duration.';
      if (!d.schedule) e.schedule = 'Describe the work schedule.';
      if (d.deadline && d.startDate && d.deadline > d.startDate) e.deadline = 'The deadline should be on or before the start date.';
      else if (d.deadline && publishing && d.deadline < U.todayStr()) e.deadline = 'The application deadline has already passed.';
    }
    if (step === 2) {
      if (!d.paymentType) e.paymentType = 'Choose a payment type.';
      if (!(Number(d.rateMin) > 0)) e.rateMin = 'Enter a minimum rate greater than 0.';
      if (!(Number(d.rateMax) > 0)) e.rateMax = 'Enter a maximum rate greater than 0.';
      else if (Number(d.rateMax) < Number(d.rateMin)) e.rateMax = 'Maximum must be equal to or higher than the minimum.';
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
      title: d.title || 'Untitled job', rateMin: Number(d.rateMin) || 0, rateMax: Number(d.rateMax) || 0, workersNeeded: Number(d.workersNeeded) || 1,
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
      return grid(`
        ${U.field('title', 'Job title', U.input('title', d.title, { placeholder: 'e.g. Electrician for office lighting upgrade', maxlength: 90 }), { required: true, cls: 'sm:col-span-2' })}
        ${U.field('category', 'Job category', U.select('category', K.CATEGORIES, d.category, { placeholder: 'Select a category' }), { required: true })}
        ${U.field('experienceLevel', 'Experience level', U.select('experienceLevel', K.EXPERIENCE, d.experienceLevel, { placeholder: 'Select a level' }), { required: true })}
        ${U.field('description', 'Job description', U.textarea('description', d.description, { rows: 4, placeholder: 'What needs to be done?' }), { required: true, cls: 'sm:col-span-2' })}
        ${U.field('skills', 'Required skills', U.tagPicker('skills', d.skills, K.SKILLS), { required: true, cls: 'sm:col-span-2' })}
        ${U.field('responsibilities', 'Responsibilities', U.textarea('responsibilities', d.responsibilities.join('\n'), { rows: 3, placeholder: 'One per line' }), { optional: true })}
        ${U.field('requirements', 'Requirements', U.textarea('requirements', d.requirements.join('\n'), { rows: 3, placeholder: 'One per line' }), { optional: true })}`);
    }
    if (step === 1) {
      return grid(`
        ${U.field('location', 'Location', U.select('location', K.LOCATIONS, d.location, { placeholder: 'Select a location' }), { required: true })}
        ${U.field('workMode', 'Work mode', U.select('workMode', K.WORK_MODES, d.workMode), { required: true })}
        ${U.field('jobType', 'Job type', U.select('jobType', K.JOB_TYPES, d.jobType, { placeholder: 'Select a job type' }), { required: true })}
        ${U.field('workersNeeded', 'Workers needed', U.input('workersNeeded', d.workersNeeded, { type: 'number', min: 1, step: 1 }), { required: true })}
        ${U.field('startDate', 'Start date', U.input('startDate', d.startDate, { type: 'date' }), { required: true })}
        ${U.field('duration', 'Estimated duration', U.input('duration', d.duration, { placeholder: 'e.g. 4 weeks' }), { required: true })}
        ${U.field('schedule', 'Work schedule', U.input('schedule', d.schedule, { placeholder: 'e.g. Mon–Fri, 7:00 AM – 3:30 PM' }), { required: true })}
        ${U.field('deadline', 'Application deadline', U.input('deadline', d.deadline, { type: 'date' }), { optional: true })}`);
    }
    if (step === 2) {
      const per = { Hourly: 'per hour', Daily: 'per day', 'Fixed price': 'total' }[d.paymentType];
      return grid(`
        ${U.field('paymentType', 'Payment type', U.select('paymentType', K.PAYMENT_TYPES, d.paymentType), { required: true })}
        ${U.field('currency', 'Currency', U.select('currency', [['USD', 'USD — US Dollar']], d.currency), {})}
        ${U.field('rateMin', `Minimum rate (${per})`, U.input('rateMin', d.rateMin, { type: 'number', min: 1, step: 'any' }), { required: true })}
        ${U.field('rateMax', `Maximum rate (${per})`, U.input('rateMax', d.rateMax, { type: 'number', min: 1, step: 'any' }), { required: true })}
        ${U.field('benefits', 'Additional benefits', U.textarea('benefits', d.benefits, { rows: 2, placeholder: 'e.g. Parking, materials supplied, weekly pay' }), { optional: true, cls: 'sm:col-span-2' })}`);
    }
    const j = asJob();
    const edit = (n, label) => `<button type="button" class="${c.link}" data-step="${n}">Edit<span class="sr-only"> ${label}</span></button>`;
    const group = (n, title, body) => `<section class="rounded-xl border border-slate-200 p-4"><div class="flex items-center justify-between mb-3"><h3 class="font-bold">${title}</h3>${edit(n, title)}</div>${body}</section>`;
    return `<div class="space-y-4">
      ${group(0, 'Basic information', `${U.dl([['Job title', j.title], ['Category', j.category], ['Experience level', j.experienceLevel]], 'grid-cols-1 sm:grid-cols-3')}<p class="mt-3 text-sm text-slate-700 whitespace-pre-line">${esc(j.description)}</p><div class="mt-3">${U.tags(j.skills)}</div>`)}
      ${group(1, 'Work details', U.dl([['Location', j.location], ['Work mode', j.workMode], ['Job type', j.jobType], ['Workers needed', String(j.workersNeeded)], ['Start date', U.date(j.startDate)], ['Duration', j.duration], ['Schedule', j.schedule], ['Apply by', U.date(j.deadline)]], 'grid-cols-2 sm:grid-cols-4'))}
      ${group(2, 'Budget', U.dl([['Payment type', j.paymentType], ['Rate range', U.payRange(j)], ['Currency', j.currency], ['Benefits', j.benefits || 'None listed']], 'grid-cols-2 sm:grid-cols-4'))}
    </div>`;
  }

  function paintWizard(focusHeading) {
    const root = document.getElementById('wizard');
    if (!root) return;
    const step = wizard.step;
    const existing = wizard.jobId && S.job(wizard.jobId);
    const live = existing && existing.status !== 'Draft';
    root.innerHTML = `
      <ol class="flex items-center gap-2 mb-5" aria-label="Progress">${STEPS.map((s, i) => `<li class="flex-1 min-w-0" ${i === step ? 'aria-current="step"' : ''}><button type="button" data-step="${i}" class="w-full text-left" ${i > wizard.reached ? 'disabled' : ''}><span class="block h-1.5 rounded-full ${i <= step ? 'bg-brand-600' : 'bg-slate-200'}"></span><span class="mt-2 flex items-center gap-1.5 text-xs font-semibold ${i === step ? 'text-brand-700' : 'text-slate-500'}">${i < step ? icon('check', 'w-3.5 h-3.5') : `<span>${i + 1}.</span>`}<span class="truncate ${i === step ? '' : 'hidden sm:inline'}">${s}</span></span></button></li>`).join('')}</ol>
      <div class="${c.card} p-4 sm:p-6" ${focusHeading ? 'data-step-panel' : ''}>
        <h2 class="sr-only" tabindex="-1" id="wizard-heading">Step ${step + 1}: ${STEPS[step]}</h2>
        <form id="job-form" novalidate>${stepBody(step)}<button type="submit" class="hidden">Continue</button></form>
      </div>
      <div class="mt-4 flex flex-col-reverse sm:flex-row gap-2">
        ${step > 0 ? btn('Back', { icon: 'arrow-left', data: { nav: 'back' } }) : btn('Cancel', { variant: 'ghost', href: '#/c/jobs' })}
        <span class="flex-1"></span>
        ${live ? '' : btn('Save as Draft', { icon: 'save', data: { nav: 'draft' } })}
        ${btn('Preview', { icon: 'eye', data: { nav: 'preview' } })}
        ${step < 3 ? btn('Continue', { variant: 'primary', data: { nav: 'next' } }) : btn(live ? 'Save Changes' : 'Publish Job', { variant: 'primary', icon: live ? 'check' : 'rocket', data: { nav: 'publish' } })}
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
      return WB.nav(`#/c/jobs?tab=Drafts&saved=${res.job.id}`);
    }
    if (dir === 'publish') {
      const existing = wizard.jobId && S.job(wizard.jobId);
      const live = existing && existing.status !== 'Draft';
      if (firstInvalid(3, !live)) return undefined;
      return U.busy(button, () => {
        const res = finalize(!live);
        wizard = null;
        U.toast(live ? 'Changes saved' : 'Job published');
        WB.nav(`#/c/jobs/${res.job.id}`);
      });
    }
    return undefined;
  }

  function renderWizard(id) {
    let job = null;
    if (id) {
      job = S.job(id);
      if (!job || job.contractorId !== S.me().id) return WB.notFound('That job post was not found.', '#/c/jobs', 'Back to My Job Posts');
      if (job.status === 'Closed') return WB.notFound('Closed jobs can no longer be edited.', '#/c/jobs?tab=Closed', 'Back to My Job Posts');
    }
    if (!wizard || wizard.jobId !== (id || null)) {
      const data = emptyJob();
      if (job) Object.keys(data).forEach((k) => { if (job[k] !== undefined) data[k] = Array.isArray(job[k]) ? job[k].slice() : job[k]; });
      wizard = { jobId: id || null, step: 0, reached: job ? 3 : 0, data };
    }
    const title = job ? 'Edit Job' : 'Post a New Job';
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
  WB.page('c/post-job', () => renderWizard(null));
  WB.page('c/post-job/:id', ({ id }) => renderWizard(id));

  /* ================= My Job Posts ================= */
  const JOB_TABS = [['All', null], ['Active', 'Active'], ['Drafts', 'Draft'], ['Paused', 'Paused'], ['Closed', 'Closed']];

  function jobCounts(job) {
    const apps = S.applicationsFor(job.id);
    return { applicants: apps.length, shortlisted: apps.filter((a) => a.shortlisted && a.status !== 'Declined').length, hired: S.hiredFor(job.id) };
  }

  function jobActions(job, withView) {
    const a = [];
    if (withView) a.push(btn('View Job', { size: 'sm', href: `#/c/jobs/${job.id}` }));
    if (job.status !== 'Draft') a.push(btn('View Applicants', { size: 'sm', variant: 'soft', icon: 'users', href: `#/c/jobs/${job.id}/applicants` }));
    if (job.status !== 'Closed') a.push(btn('Edit Job', { size: 'sm', icon: 'pencil', href: `#/c/post-job/${job.id}` }));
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
        return WB.nav(`#/c/post-job/${job.id}`);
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
      onConfirm: () => { const r = A.deleteDraft(job.id); if (location.hash.startsWith(`#/c/jobs/${job.id}`)) WB.nav('#/c/jobs?tab=Drafts'); else WB.refresh(); U.toast(r.ok ? 'Draft deleted.' : r.error, r.ok ? 'success' : 'error'); }
    });
  });

  function jobTile(j, highlight) {
    const n = jobCounts(j);
    const apps = S.applicationsFor(j.id);
    const draft = j.status === 'Draft';
    const applicants = (variant) => btn('View Applicants', { size: 'sm', variant, href: `#/c/jobs/${j.id}/applicants`, cls: 'flex-1' });
    const main = {
      Draft: () => btn('Publish', { size: 'sm', variant: 'primary', icon: 'rocket', action: 'job-publish', id: j.id, cls: 'flex-1' }),
      Active: () => applicants('primary'),
      Paused: () => btn('Resume', { size: 'sm', variant: 'primary', icon: 'play', action: 'job-resume', id: j.id, cls: 'flex-1' }),
      Closed: () => applicants('secondary')
    }[j.status]();
    const edit = j.status === 'Closed' ? '' : btn('Edit', { size: 'sm', icon: 'pencil', href: `#/c/post-job/${j.id}` });
    const more = U.menu(`job-${j.id}`, `More actions for ${j.title}`, [
      { label: 'View Job', icon: 'eye', href: `#/c/jobs/${j.id}` },
      j.status === 'Paused' && { label: 'View Applicants', icon: 'users', href: `#/c/jobs/${j.id}/applicants` },
      j.status === 'Active' && { label: 'Pause Job', icon: 'pause', action: 'job-pause', id: j.id },
      ['Active', 'Paused'].includes(j.status) && { label: 'Close Job', icon: 'lock', action: 'job-close', id: j.id, danger: true },
      draft && { label: 'Delete Draft', icon: 'trash-2', action: 'job-delete', id: j.id, danger: true }
    ]);
    const faces = apps.slice(0, 4).map((x) => `<span class="rounded-full ring-2 ring-white inline-flex">${U.avatar(S.worker(x.workerId), 'xs')}</span>`).join('');
    return U.tile(`
      <div class="flex items-center justify-between gap-3">${U.jobIcon(j.category)}${U.badge(j.status)}</div>
      <h2 class="mt-4 font-bold leading-snug wb-clamp-2 min-h-[2.75rem]"><a href="#/c/jobs/${j.id}" class="hover:text-brand-700">${esc(j.title)}</a></h2>
      <p class="mt-1 text-sm text-slate-500 truncate">${esc(j.location.replace(', Texas', ''))} · ${esc(j.jobType)}</p>
      <div class="mt-3 text-lg font-bold">${j.rateMax ? U.payRange(j) : 'Budget not set'}</div>
      <div class="mt-4">${U.figures([['Applicants', n.applicants], ['Shortlisted', n.shortlisted], ['Hired', `${n.hired}/${j.workersNeeded}`]])}</div>
      <div class="mt-4 flex items-center justify-between gap-3 h-7"><div class="flex -space-x-2">${faces}</div><span class="text-xs text-slate-500">${draft ? 'Saved' : 'Posted'} ${U.date(j.postedAt)}</span></div>
      ${U.tileFoot(`${main}${edit}${more}`)}`, { href: `#/c/jobs/${j.id}`, cls: `cursor-pointer ${highlight ? 'ring-2 ring-brand-200' : ''}` });
  }

  WB.page('c/jobs', (params, query) => {
    const mine = S.jobsOf(S.me().id).sort((a, b) => b.postedAt.localeCompare(a.postedAt));
    const tab = JOB_TABS.find((t) => t[0] === query.tab) || JOB_TABS[0];
    const list = tab[1] ? mine.filter((j) => j.status === tab[1]) : mine;
    const html = `
      ${U.pageHeader('My Job Posts')}
      ${U.toolbar(U.tabs(JOB_TABS.map(([key, s]) => ({ key, count: s ? mine.filter((j) => j.status === s).length : mine.length })), tab[0], '#/c/jobs', true), btn('Post a New Job', { variant: 'primary', icon: 'plus', href: '#/c/post-job' }))}
      ${list.length ? U.grid(list.map((j) => jobTile(j, query.saved === j.id))) : U.emptyCard('briefcase', tab[1] ? `No ${tab[0].toLowerCase()} jobs` : 'No job posts yet', '', btn('Post a New Job', { variant: 'primary', href: '#/c/post-job' }))}`;
    return { title: 'My Job Posts', nav: 'jobs', html };
  });

  WB.page('c/jobs/:id', ({ id }) => {
    const job = S.job(id);
    if (!job || job.contractorId !== S.me().id) return WB.notFound('That job post was not found.', '#/c/jobs', 'Back to My Job Posts');
    const n = jobCounts(job);
    const apps = S.applicationsFor(job.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4);
    const html = `
      ${U.back('#/c/jobs', 'Back to My Job Posts')}
      <div class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div class="space-y-5 min-w-0">
          <div class="${c.card} p-5 sm:p-6">
            <div class="flex flex-wrap items-start justify-between gap-3"><div class="min-w-0"><h1 class="text-xl sm:text-2xl font-bold tracking-tight">${esc(job.title)}</h1><p class="mt-1 text-sm text-slate-500">${job.status === 'Draft' ? 'Saved' : 'Posted'} ${U.ago(job.postedAt)}</p></div>${U.badge(job.status)}</div>
            <div class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2"><span class="text-lg font-bold">${job.rateMax ? U.payRange(job) : 'Budget not set'}</span>${U.meta('map-pin', job.location)}${U.meta('briefcase', job.jobType)}</div>
            <div class="mt-5 grid grid-cols-2 sm:flex sm:flex-wrap gap-2">${jobActions(job, false)}</div>
          </div>
          ${WB.jobBody(job)}
        </div>
        <aside class="space-y-5">
          ${U.section('Hiring progress', `${U.dl([['Applications', String(n.applicants)], ['Shortlisted', String(n.shortlisted)], ['Hired', `${n.hired} of ${job.workersNeeded}`], ['Pending invites', String(state.invitations.filter((i) => i.jobId === job.id && i.status === 'Pending').length)]])}<div class="mt-4">${U.meter(Math.min(100, Math.round((n.hired / (job.workersNeeded || 1)) * 100)), 'Positions filled')}</div>`)}
          ${job.status === 'Draft' ? '' : U.section('Latest applicants', apps.length ? `<ul class="divide-y divide-slate-100">${apps.map((a) => { const w = S.worker(a.workerId); return `<li class="py-3 flex items-center gap-3">${U.avatar(w, 'sm')}<div class="flex-1 min-w-0"><a href="#/c/workers/${w.id}?app=${a.id}" class="block text-sm font-bold truncate hover:text-brand-700">${esc(w.name)}</a><div class="text-xs text-slate-500">${U.rate(a.proposedRate, a.rateType)}</div></div>${U.badge(a.status === 'Submitted' ? 'New' : a.status)}</li>`; }).join('')}</ul>` : U.empty('users', 'No applicants yet', '', btn('Find Workers', { size: 'sm', variant: 'soft', href: '#/c/workers' })), { bodyCls: 'px-4 sm:px-5 pb-2' })}
        </aside>
      </div>`;
    return { title: 'Job Post', nav: 'jobs', html };
  });

  /* ================= Applicants ================= */
  const APPLICANT_TABS = [
    ['All Applicants', null], ['New', ['Submitted', 'Under Review']], ['Shortlisted', ['Shortlisted']], ['In Discussion', ['Discussion']],
    ['Offers Sent', ['Offer Received']], ['Hired', ['Accepted']], ['Declined', ['Declined']]
  ];
  const contractorStatus = (s) => ({ Submitted: 'New', Discussion: 'In Discussion', 'Offer Received': 'Offer Sent', Accepted: 'Hired' }[s] || s);

  WB.offerButton = (workerId, jobId, o) => {
    const k = S.contractFor(workerId, jobId);
    if (!k) return btn('Send Offer', Object.assign({ variant: 'primary', icon: 'file-signature', action: 'offer', id: workerId, data: { job: jobId } }, o));
    if (k.status === 'Draft') return btn('Continue Draft', Object.assign({ variant: 'primary', icon: 'file-pen', action: 'offer-edit', id: k.id }, o));
    return btn(['Offer Sent', 'Changes Requested'].includes(k.status) ? 'View Offer' : 'View Contract', Object.assign({ variant: 'soft', icon: 'file-text', href: `#/c/contracts/${k.id}` }, o));
  };

  function applicantCard(a, showJob) {
    const w = S.worker(a.workerId); const j = S.job(a.jobId);
    const done = ['Accepted', 'Declined'].includes(a.status);
    const canShortlist = ['Submitted', 'Under Review'].includes(a.status);
    const main = a.status === 'Declined'
      ? btn('View Profile', { size: 'sm', action: 'view-applicant', id: a.id, cls: 'flex-1' })
      : `${canShortlist ? btn('Shortlist', { size: 'sm', variant: 'soft', action: 'shortlist', id: a.id, cls: 'flex-1' }) : ''}${WB.offerButton(w.id, j.id, { size: 'sm', icon: '', cls: 'flex-1' })}`;
    const chat = btn('', { size: 'sm', icon: 'message-circle', action: 'app-discuss', id: a.id, label: `Message ${w.name}`, title: 'Message', cls: '!px-0 w-[34px]' });
    const more = U.menu(`app-${a.id}`, `More actions for ${w.name}`, [
      a.status !== 'Declined' && { label: 'View Profile', icon: 'user', action: 'view-applicant', id: a.id },
      showJob && { label: 'View Job', icon: 'briefcase', href: `#/c/jobs/${j.id}` },
      !done && { label: 'Decline', icon: 'x', action: 'decline-app', id: a.id, danger: true }
    ]);
    return U.tile(`
      <div class="flex items-start justify-between gap-3">${U.avatar(w, 'lg')}${U.badge(contractorStatus(a.status))}</div>
      <div class="mt-3 flex items-center gap-1.5 min-w-0"><h2 class="font-bold truncate"><button type="button" data-action="view-applicant" data-id="${a.id}" class="hover:text-brand-700 text-left">${esc(w.name)}</button></h2>${U.verified(w.verified, true)}</div>
      <p class="text-sm text-slate-500 truncate">${esc(w.title)}</p>
      <div class="mt-2 flex items-center gap-3 text-sm text-slate-600">${U.stars(w.rating, w.reviewCount)}<span>${U.plural(w.experienceYears, 'yr')}</span></div>
      ${showJob ? `<a href="#/c/jobs/${j.id}/applicants" class="mt-3 flex items-center gap-2 text-sm font-semibold text-brand-700 hover:underline min-w-0">${icon('briefcase', 'w-4 h-4')}<span class="truncate">${esc(j.title)}</span></a>` : ''}
      <div class="mt-3 flex items-baseline justify-between gap-3"><span class="text-lg font-bold">${U.rate(a.proposedRate, a.rateType)}</span><span class="text-xs text-slate-500">${U.ago(a.createdAt)}</span></div>
      <div class="mt-3">${U.quote(a.coverMessage)}</div>
      <p class="mt-3 text-xs text-slate-500 truncate" title="${esc(w.skills.join(', '))}">${esc(w.skills.join(' · '))}</p>
      ${U.tileFoot(`${main}${chat}${more}`)}`);
  }

  function applicantsView(apps, tabKey, base, showJob, emptyAction, extra) {
    const tab = APPLICANT_TABS.find((t) => t[0] === tabKey) || APPLICANT_TABS[0];
    const match = (list, t) => (t[1] ? list.filter((a) => t[1].includes(a.status)) : list);
    const list = match(apps, tab);
    const label = (key) => (key === 'All Applicants' ? 'All' : key);
    return `${U.toolbar(U.tabs(APPLICANT_TABS.map((t) => ({ key: t[0], label: label(t[0]), count: match(apps, t).length })), tab[0], base, true), extra)}
      ${list.length ? U.grid(list.map((a) => applicantCard(a, showJob))) : U.emptyCard('users', tab[1] ? 'Nothing here yet' : 'No applicants yet', '', emptyAction)}`;
  }

  WB.page('c/jobs/:id/applicants', ({ id }, query) => {
    const job = S.job(id);
    if (!job || job.contractorId !== S.me().id) return WB.notFound('That job post was not found.', '#/c/jobs', 'Back to My Job Posts');
    const apps = S.applicationsFor(job.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const html = `
      ${U.back('#/c/jobs', 'Back to My Job Posts')}
      ${U.pageHeader(job.title, `${U.payRange(job)} · ${job.status}`, `${btn('View Job', { href: `#/c/jobs/${job.id}` })}${btn('Invite Workers', { variant: 'soft', icon: 'user-plus', href: '#/c/workers' })}`, { show: true })}
      ${applicantsView(apps, query.tab, `#/c/jobs/${job.id}/applicants`, false, btn('Find Workers', { variant: 'primary', href: '#/c/workers' }))}`;
    return { title: 'Job Applicants', nav: 'applicants', html };
  });

  WB.page('c/applicants', (params, query) => {
    const me = S.me();
    const jobs = S.jobsOf(me.id).filter((j) => j.status !== 'Draft');
    const jobId = jobs.some((j) => j.id === query.job) ? query.job : '';
    const apps = state.applications.filter((a) => a.contractorId === me.id && (!jobId || a.jobId === jobId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const base = '#/c/applicants';
    const picker = `<div class="w-full lg:w-72">${U.select('jobFilter', jobs.map((j) => [j.id, `${j.title} (${S.applicationsFor(j.id).length})`]), jobId, { placeholder: 'All jobs', label: 'Filter by job' })}</div>`;
    const html = `
      ${U.pageHeader('Job Applicants')}
      ${applicantsView(apps, query.tab, base, true, btn('My Job Posts', { variant: 'primary', href: '#/c/jobs' }), picker)}`;
    return {
      title: 'Job Applicants', nav: 'applicants', html,
      mount(root) {
        // Keep the chosen job when switching status tabs.
        if (jobId) root.querySelectorAll('[data-tabs] a').forEach((a) => { a.setAttribute('href', `${a.getAttribute('href')}&job=${jobId}`); });
        root.querySelector('#f-jobFilter').addEventListener('change', (e) => WB.nav(`${base}?tab=${encodeURIComponent(query.tab || 'All Applicants')}${e.target.value ? `&job=${e.target.value}` : ''}`));
      }
    };
  });

  WB.action('view-applicant', (el) => {
    const a = S.application(el.dataset.id);
    A.markReviewed(a.id);
    WB.nav(`#/c/workers/${a.workerId}?app=${a.id}`);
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
      title: 'Decline this application?', message: `${w.name} will be notified.${pending ? ' The pending offer will be cancelled.' : ''}`, confirmLabel: 'Decline Application', danger: true,
      onConfirm: () => { const r = A.declineApplication(a.id); WB.refresh(); U.toast(r.ok ? 'Application declined' : r.error, r.ok ? 'info' : 'error'); }
    });
  });
})();
