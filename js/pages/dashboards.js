/* Home screens. Each one leads with "To do": the few things that need the
   person now, each with one button. Everything else is a short list. */
(function () {
  const WB = window.WB;
  const U = WB.ui;
  const { state, get: S, LIVE_CONTRACT } = WB.store;
  const { esc, btn, icon, c } = U;

  const more = (href, label) => `<a href="${href}" class="${c.link}">${label || 'See all'}</a>`;
  const NOTE_ICON = { application: 'file-text', invitation: 'mail', message: 'message-circle', offer: 'file-signature', accepted: 'check-circle-2', started: 'play-circle', work: 'upload', revision: 'rotate-ccw', approved: 'check-circle-2', completed: 'badge-check' };
  WB.noteIcon = (type) => NOTE_ICON[type] || 'bell';

  /* One place per role for "my stuff", split by a big switch instead of many menu items.
     Worker:     My Jobs    = Invited | Applied | Working | Done
     Contractor: My Jobs    = Job posts | Applicants
                 My Workers = Working | Invited | Done */
  WB.hub = (which, active, extra) => {
    const id = state.session.userId;
    if (which === 'worker') {
      const mine = S.contractsFor('worker', id);
      const attention = mine.filter((k) => k.status === 'Offer Sent' || (LIVE_CONTRACT.includes(k.status) && k.milestones.some((m) => m.status === 'Revision Requested'))).length;
      return U.subnav([
        { key: 'invited', label: 'Invited', icon: 'mail', href: '#/worker/invitations', count: S.pendingInvitations(id) },
        { key: 'applied', label: 'Applied', icon: 'send', href: '#/worker/applications' },
        { key: 'working', label: 'Offers & Work', icon: 'hard-hat', href: '#/worker/contracts', count: attention },
        { key: 'done', label: 'Done', icon: 'badge-check', href: '#/worker/contracts?tab=Done' }
      ].map((t) => Object.assign(t, { on: t.key === active })), extra);
    }
    if (which === 'posts') {
      return U.subnav([
        { key: 'jobs', label: 'Job posts', icon: 'briefcase', href: '#/contractor/jobs' },
        { key: 'applicants', label: 'Applicants', icon: 'users', href: '#/contractor/applicants', count: state.applications.filter((a) => a.contractorId === id && a.status === 'Submitted').length }
      ].map((t) => Object.assign(t, { on: t.key === active })), extra);
    }
    const review = S.contractsFor('contractor', id).filter((k) => (LIVE_CONTRACT.includes(k.status) && k.milestones.some((m) => m.status === 'Submitted')) || k.status === 'Changes Requested' || k.amendment).length;
    return U.subnav([
      { key: 'working', label: 'Offers & Work', icon: 'hard-hat', href: '#/contractor/contracts', count: review },
      { key: 'invited', label: 'Invited', icon: 'mail', href: '#/contractor/invitations' },
      { key: 'done', label: 'Done', icon: 'badge-check', href: '#/contractor/contracts?tab=Done' }
    ].map((t) => Object.assign(t, { on: t.key === active })), extra);
  };

  function greeting() {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  }

  function upcoming(role, id, limit) {
    return S.contractsFor(role, id)
      .filter((k) => LIVE_CONTRACT.includes(k.status))
      .flatMap((k) => k.milestones.filter((m) => m.status !== 'Approved').map((m) => ({ k, m })))
      .sort((a, b) => a.m.dueDate.localeCompare(b.m.dueDate))
      .slice(0, limit);
  }

  const dateChip = (iso) => {
    const d = U.toDate(iso);
    return `<span class="w-11 shrink-0 rounded-lg bg-brand-50 text-center py-1"><span class="block text-[10px] font-medium uppercase text-brand-700">${d.toLocaleDateString('en-US', { month: 'short' })}</span><span class="block text-base font-semibold leading-5">${d.getDate()}</span></span>`;
  };

  function milestoneRows(role, items) {
    return `<ul class="divide-y divide-slate-100">${items.map(({ k, m }) => `<li><a href="#/${role === 'worker' ? 'worker' : 'contractor'}/contracts/${k.id}" class="flex items-center gap-3 py-3 group">
        ${dateChip(m.dueDate)}
        <span class="min-w-0 flex-1"><span class="block text-sm font-medium truncate group-hover:text-brand-700">${esc(m.title)}</span><span class="block text-xs text-slate-500 truncate">${esc(role === 'worker' ? S.contractor(k.contractorId).company : S.worker(k.workerId).name)}</span></span>
        ${m.status === 'Pending' ? '' : U.badge(m.status)}
      </a></li>`).join('')}</ul>`;
  }

  /* ---------- To do ---------- */
  const TONE = { brand: 'bg-brand-100 text-brand-700', amber: 'bg-amber-100 text-amber-800', green: 'bg-emerald-100 text-emerald-800', violet: 'bg-violet-100 text-violet-800' };
  /** tasks: [{ic, tone, title, sub, cta}] — cta is a ready-made button. */
  function toDo(tasks) {
    if (!tasks.length) {
      return `<div class="${c.card} p-4 sm:p-5 flex items-center gap-3"><span class="w-10 h-10 rounded-full ${TONE.green} flex items-center justify-center shrink-0">${icon('check', 'w-5 h-5')}</span><span class="font-medium">Nothing to do right now</span></div>`;
    }
    return `<section class="${c.card}" aria-labelledby="todo-h">
      <h2 id="todo-h" class="flex items-center gap-2 px-4 sm:px-5 pt-4 pb-1 text-base font-semibold">To do <span class="min-w-[22px] h-[22px] px-1.5 rounded-full bg-brand-600 text-white text-xs font-semibold flex items-center justify-center">${tasks.length}</span></h2>
      <ul class="divide-y divide-slate-100" data-stagger>${tasks.map((t) => `<li class="flex flex-col sm:flex-row sm:items-center gap-3 px-4 sm:px-5 py-4">
        <div class="flex items-center gap-3 min-w-0 flex-1">
          <span class="w-11 h-11 rounded-xl ${TONE[t.tone || 'brand']} flex items-center justify-center shrink-0">${icon(t.ic, 'w-5 h-5')}</span>
          <span class="min-w-0"><span class="block font-semibold leading-snug">${esc(t.title)}${t.money ? `<span class="ml-2 inline-block rounded-md bg-slate-100 px-1.5 text-[13px] font-semibold text-ink align-middle notranslate" translate="no">${esc(t.money)}</span>` : ''}</span>${t.sub ? `<span class="block text-sm text-slate-500 truncate">${esc(t.sub)}</span>` : ''}</span>
        </div>
        <div class="shrink-0 [&>*]:w-full sm:[&>*]:w-auto">${t.cta}</div>
      </li>`).join('')}</ul>
    </section>`;
  }
  const go = (label, o) => btn(label, Object.assign({ variant: 'soft' }, o));

  const hello = (title, actions) => U.pageHeader(title, '', actions, { show: true });
  const list = (extra) => Object.assign({ bodyCls: 'px-4 sm:px-5 pb-2' }, extra);
  const chevron = () => icon('chevron-right', 'w-4 h-4 text-slate-300 transition-transform group-hover:translate-x-1');

  /* ---------- Worker ---------- */
  WB.page('worker/dashboard', () => {
    const me = S.me();
    const apps = state.applications.filter((a) => a.workerId === me.id);
    const contracts = S.contractsFor('worker', me.id);
    const live = contracts.filter((k) => LIVE_CONTRACT.includes(k.status));
    const recommended = S.publicJobs()
      .filter((j) => !S.applicationOf(me.id, j.id))
      .map((j) => ({ j, score: j.skills.filter((s) => me.skills.includes(s)).length * 100 - S.distance(me.location, j.location) - (Date.now() - new Date(j.postedAt)) / 86400000 }))
      .sort((a, b) => b.score - a.score).slice(0, 4).map((x) => x.j);
    const completion = S.profileCompletion(me);

    const tasks = [];
    contracts.filter((k) => k.status === 'Offer Sent').forEach((k) => tasks.push({ ic: 'file-signature', title: 'New offer', money: U.rate(k.rate, k.paymentType), sub: `${S.contractor(k.contractorId).company} · ${k.title}`, cta: go('View Offer', { href: `#/worker/contracts/${k.id}` }) }));
    state.invitations.filter((i) => i.workerId === me.id && i.status === 'Pending').forEach((i) => tasks.push({ ic: 'mail', tone: 'violet', title: `${S.contractor(i.contractorId).company} invited you`, money: U.rate(i.rate, S.job(i.jobId).paymentType), sub: S.job(i.jobId).title, cta: go('See Invitation', { href: '#/worker/invitations?tab=Pending' }) }));
    live.forEach((k) => {
      const fix = k.milestones.find((m) => m.status === 'Revision Requested');
      const next = k.milestones.find((m) => m.status === 'Pending');
      if (fix) tasks.push({ ic: 'rotate-ccw', tone: 'amber', title: `Fix needed: ${fix.title}`, sub: fix.revisionNote || k.title, cta: go('Send Again', { icon: 'upload', action: 'submit-work', id: k.id, data: { ms: fix.id } }) });
      else if (next) tasks.push({ ic: 'hard-hat', title: `${next.title} · due ${U.date(next.dueDate)}`, sub: `${S.contractor(k.contractorId).company} · ${k.title}`, cta: go('Mark as Done', { icon: 'check', action: 'submit-work', id: k.id, data: { ms: next.id } }) });
    });

    const html = `
      ${hello(`${greeting()}, ${me.name.split(' ')[0]}`, btn('Find Jobs', { variant: 'primary', icon: 'search', href: '#/worker/jobs' }))}
      ${toDo(tasks)}
      <div class="mt-4 grid grid-cols-3 gap-3 sm:gap-4" data-stagger>
        ${U.stat('Applications', apps.length, 'send', '#/worker/applications')}
        ${U.stat('Active work', live.length, 'hard-hat', '#/worker/contracts')}
        ${U.stat('Earned this month', U.money(S.earningsThisMonth(me.id)), 'wallet', '#/worker/contracts?tab=Done')}
      </div>
      <div class="mt-6 grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div class="xl:col-span-2 space-y-4 min-w-0">
          <div class="flex items-center justify-between"><h2 class="text-base font-semibold">Jobs for you</h2>${more('#/worker/jobs')}</div>
          ${recommended.length ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-4" data-stagger>${recommended.map((j) => WB.cards.job(j, { compact: true })).join('')}</div>` : U.emptyCard('briefcase', 'You have applied to every open job', '', btn('Find Jobs', { variant: 'primary', href: '#/worker/jobs' }))}
        </div>
        <aside class="space-y-6 min-w-0" aria-label="Your work">
          ${completion.percent < 100 ? U.section('Your profile', `<div class="flex items-baseline justify-between mb-2"><span class="text-2xl font-semibold">${completion.percent}%</span><span class="text-sm text-slate-500">complete</span></div>${U.meter(completion.percent, 'Profile completion')}<p class="mt-3 text-sm text-slate-600">A full profile gets more offers.</p><div class="mt-3">${btn('Complete Profile', { size: 'sm', variant: 'soft', href: '#/worker/profile', cls: 'w-full' })}</div>`) : ''}
          ${U.section('Coming up', upcoming('worker', me.id, 4).length ? milestoneRows('worker', upcoming('worker', me.id, 4)) : U.empty('calendar', 'Nothing scheduled'), list())}
          ${U.section('Companies hiring', `<ul class="divide-y divide-slate-100">${state.contractors.map((f) => ({ f, n: S.activeJobsOf(f.id).length })).filter((x) => x.n).sort((a, b) => b.n - a.n || b.f.rating - a.f.rating).slice(0, 4).map(({ f, n }) => `<li><a href="#/worker/contractors/${f.id}" class="flex items-center gap-3 py-3 group">${U.avatar(f, 'sm')}<span class="flex-1 min-w-0"><span class="block text-sm font-medium truncate group-hover:text-brand-700">${esc(f.company)}</span><span class="block text-xs text-slate-500">${U.plural(n, 'open job')}</span></span>${chevron()}</a></li>`).join('')}</ul>`, list({ action: more('#/worker/contractors') }))}
        </aside>
      </div>`;
    return { title: 'Home', nav: 'dashboard', html };
  });

  /* ---------- Contractor ---------- */
  WB.page('contractor/dashboard', () => {
    const me = S.me();
    const jobs = S.jobsOf(me.id);
    const open = jobs.filter((j) => j.status === 'Active');
    const apps = state.applications.filter((a) => a.contractorId === me.id);
    const fresh = apps.filter((a) => a.status === 'Submitted');
    const contracts = S.contractsFor('contractor', me.id);
    const live = contracts.filter((k) => LIVE_CONTRACT.includes(k.status));
    const recent = apps.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
    const needed = new Set(open.flatMap((j) => j.skills));
    const workers = state.workers.filter((w) => w.availability !== 'Not available')
      .map((w) => ({ w, score: w.skills.filter((sk) => needed.has(sk)).length * 10 + w.rating }))
      .sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.w);

    const tasks = [];
    live.forEach((k) => k.milestones.filter((m) => m.status === 'Submitted').forEach((m) => tasks.push({ ic: 'clipboard-check', title: `${S.worker(k.workerId).name} finished work`, sub: `${m.title} · ${k.title}`, cta: go('Check Work', { action: 'review-work', id: k.id }) })));
    contracts.filter((k) => k.status === 'Changes Requested').forEach((k) => tasks.push({ ic: 'message-square-diff', tone: 'violet', title: `${S.worker(k.workerId).name} asked for changes`, sub: k.title, cta: go('Change Offer', { action: 'offer-edit', id: k.id }) }));
    contracts.filter((k) => k.amendment).forEach((k) => tasks.push({ ic: 'rotate-ccw', tone: 'amber', title: `${S.worker(k.workerId).name} wants to change the plan`, sub: k.title, cta: go('Reply', { action: 'resolve-amend', id: k.id }) }));
    open.forEach((j) => {
      const n = fresh.filter((a) => a.jobId === j.id).length;
      if (n) tasks.push({ ic: 'users', title: `${U.plural(n, 'new applicant')}`, sub: j.title, cta: go('See Applicants', { href: `#/contractor/jobs/${j.id}/applicants?tab=New` }) });
    });

    const html = `
      ${hello(`Welcome back, ${me.contactName.split(' ')[0]}`, btn('Post a Job', { variant: 'primary', icon: 'plus', href: '#/contractor/post-job' }))}
      ${toDo(tasks)}
      <div class="mt-4 grid grid-cols-3 gap-3 sm:gap-4" data-stagger>
        ${U.stat('Open jobs', open.length, 'briefcase', '#/contractor/jobs?tab=Active')}
        ${U.stat('New applicants', fresh.length, 'users', '#/contractor/applicants?tab=New')}
        ${U.stat('Working now', live.length, 'hard-hat', '#/contractor/contracts')}
      </div>
      <div class="mt-6 grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div class="xl:col-span-2 space-y-6 min-w-0">
          <div>
            <div class="flex items-center justify-between mb-3"><h2 class="text-base font-semibold">Workers for your jobs</h2>${more('#/contractor/workers')}</div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4" data-stagger>${workers.map((w) => WB.cards.worker(w, { compact: true })).join('')}</div>
          </div>
          ${U.section('Latest applicants', recent.length ? `<ul class="divide-y divide-slate-100">${recent.map((a) => {
            const w = S.worker(a.workerId); const j = S.job(a.jobId);
            return `<li><a href="#/contractor/workers/${w.id}?app=${a.id}" class="flex items-center gap-3 py-3 group">${U.avatar(w, 'sm')}<span class="flex-1 min-w-0"><span class="block text-sm font-semibold truncate group-hover:text-brand-700">${esc(w.name)}</span><span class="block text-xs text-slate-500 truncate">${esc(j.title)}</span></span><span class="hidden sm:block text-sm font-medium">${U.rate(a.proposedRate, a.rateType)}</span><span class="sm:w-28 flex justify-end">${U.badge(a.status === 'Submitted' ? 'New' : a.status)}</span></a></li>`;
          }).join('')}</ul>` : U.empty('users', 'No applicants yet', '', btn('Post a Job', { variant: 'primary', href: '#/contractor/post-job' })), list({ action: more('#/contractor/applicants') }))}
        </div>
        <aside class="min-w-0" aria-label="Your open jobs">
          ${U.section('Your open jobs', open.length ? `<ul class="divide-y divide-slate-100">${open.slice(0, 6).map((j) => `<li><a href="#/contractor/jobs/${j.id}/applicants" class="py-3 flex items-center gap-3 group">${U.jobIcon(j.category)}<span class="flex-1 min-w-0"><span class="block text-sm font-semibold truncate group-hover:text-brand-700">${esc(j.title)}</span><span class="block text-xs text-slate-500">${U.plural(S.applicationsFor(j.id).length, 'applicant')}</span></span>${chevron()}</a></li>`).join('')}</ul>` : U.empty('briefcase', 'No open jobs', '', btn('Post a Job', { variant: 'primary', href: '#/contractor/post-job' })), list({ action: more('#/contractor/jobs') }))}
        </aside>
      </div>`;
    return { title: 'Home', nav: 'dashboard', html };
  });
})();
