/* Role-specific dashboards. */
(function () {
  const WB = window.WB;
  const U = WB.ui;
  const { state, get: S, LIVE_CONTRACT } = WB.store;
  const { esc, btn, icon, c } = U;

  const more = (href, label) => `<a href="${href}" class="${c.link}">${label || 'View all'}</a>`;
  const NOTE_ICON = { application: 'file-text', invitation: 'mail', message: 'message-circle', offer: 'file-signature', accepted: 'check-circle-2', started: 'play-circle', work: 'upload', revision: 'rotate-ccw', approved: 'check-circle-2', completed: 'badge-check' };
  WB.noteIcon = (type) => NOTE_ICON[type] || 'bell';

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

  function milestoneRows(role, items) {
    return `<ul class="divide-y divide-slate-100">${items.map(({ k, m }) => {
      const d = U.toDate(m.dueDate);
      return `<li><a href="#/${role === 'worker' ? 'w' : 'c'}/contracts/${k.id}" class="flex items-center gap-3 py-3 group">
        <span class="w-11 shrink-0 rounded-lg bg-brand-50 text-center py-1"><span class="block text-[10px] font-semibold uppercase text-brand-700">${d.toLocaleDateString('en-US', { month: 'short' })}</span><span class="block text-base font-bold leading-5">${d.getDate()}</span></span>
        <span class="min-w-0 flex-1"><span class="block text-sm font-semibold truncate group-hover:text-brand-700">${esc(m.title)}</span><span class="block text-xs text-slate-500 truncate">${esc(role === 'worker' ? S.contractor(k.contractorId).company : S.worker(k.workerId).name)}</span></span>
        ${m.status === 'Pending' ? '' : U.badge(m.status)}
      </a></li>`;
    }).join('')}</ul>`;
  }

  const hello = (title, actions) => U.pageHeader(title, '', actions, { show: true });
  const list = (extra) => Object.assign({ bodyCls: 'px-4 sm:px-5 pb-2' }, extra);
  const chevron = () => icon('chevron-right', 'w-4 h-4 text-slate-300 transition-transform group-hover:translate-x-1');
  const banner = (ic, title, sub, action) => `<div class="rounded-xl bg-brand-700 text-white p-4 flex flex-col sm:flex-row sm:items-center gap-3">
    <span class="hidden sm:flex w-10 h-10 rounded-lg bg-white/15 items-center justify-center">${icon(ic, 'w-5 h-5')}</span>
    <div class="flex-1 min-w-0"><div class="text-sm font-bold">${esc(title)}</div><div class="text-sm text-white/80 truncate">${esc(sub)}</div></div>${action}</div>`;

  /* ---------- Worker ---------- */
  WB.page('w/dashboard', () => {
    const me = S.me();
    const apps = state.applications.filter((a) => a.workerId === me.id);
    const contracts = S.contractsFor('worker', me.id);
    const discussions = apps.filter((a) => ['Shortlisted', 'Discussion'].includes(a.status)).length;
    const active = contracts.filter((k) => LIVE_CONTRACT.includes(k.status)).length;
    const offers = contracts.filter((k) => k.status === 'Offer Sent');
    const recommended = S.publicJobs()
      .filter((j) => !S.applicationOf(me.id, j.id))
      .map((j) => ({ j, score: j.skills.filter((s) => me.skills.includes(s)).length * 100 - S.distance(me.location, j.location) - (Date.now() - new Date(j.postedAt)) / 86400000 }))
      .sort((a, b) => b.score - a.score).slice(0, 4).map((x) => x.j);
    const activity = S.notificationsFor('worker', me.id).slice(0, 4);
    const work = upcoming('worker', me.id, 3);
    const completion = S.profileCompletion(me);
    const firms = state.contractors.slice().sort((a, b) => (b.verification === 'Verified') - (a.verification === 'Verified') || b.rating - a.rating).slice(0, 3);

    const html = `
      ${hello(`${greeting()}, ${me.name.split(' ')[0]}`, btn('Find Jobs', { variant: 'primary', icon: 'search', href: '#/w/jobs' }))}
      <div class="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4" data-stagger>
        ${U.stat('Applications', apps.length, 'send', '#/w/applications')}
        ${U.stat('Discussions', discussions, 'messages-square', '#/w/messages')}
        ${U.stat('Active contracts', active, 'file-check-2', '#/w/contracts')}
        ${U.stat('Earned this month', U.money(S.earningsThisMonth(me.id)), 'wallet', '#/w/contracts?tab=Completed')}
      </div>
      ${offers.length ? `<div class="space-y-3 mt-4">${offers.map((k) => banner('file-signature', `New offer · ${U.rate(k.rate, k.paymentType)}`, S.contractor(k.contractorId).company, btn('View Offer', { size: 'sm', href: `#/w/contracts/${k.id}` }))).join('')}</div>` : ''}
      <div class="mt-6 grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div class="xl:col-span-2 space-y-4 min-w-0">
          <div class="flex items-center justify-between"><h2 class="text-base font-bold">Recommended jobs</h2>${more('#/w/jobs')}</div>
          ${recommended.length ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-4" data-stagger>${recommended.map((j) => WB.cards.job(j, { compact: true })).join('')}</div>` : U.emptyCard('briefcase', 'You are all caught up')}
          ${U.section('Top contractors', `<ul class="divide-y divide-slate-100">${firms.map((f) => `<li><a href="#/w/contractors/${f.id}" class="flex items-center gap-3 py-3 group">${U.avatar(f, 'sm')}<span class="flex-1 min-w-0 text-sm font-semibold truncate group-hover:text-brand-700">${esc(f.company)}</span>${U.stars(f.rating)}${chevron()}</a></li>`).join('')}</ul>`, list({ action: more('#/w/contractors') }))}
        </div>
        <aside class="space-y-6 min-w-0" aria-label="Your activity">
          ${U.section('Profile', `<div class="flex items-baseline justify-between mb-2"><span class="text-2xl font-bold">${completion.percent}%</span>${more('#/w/profile', completion.percent === 100 ? 'Edit' : 'Complete')}</div>${U.meter(completion.percent, 'Profile completion')}`)}
          ${U.section('Upcoming work', work.length ? milestoneRows('worker', work) : U.empty('calendar', 'Nothing scheduled'), list())}
          ${U.section('Recent activity', activity.length ? `<ul class="divide-y divide-slate-100">${activity.map((n) => `<li><button type="button" data-action="open-note" data-id="${n.id}" class="w-full text-left flex items-center gap-3 py-3 group"><span class="text-brand-600">${icon(WB.noteIcon(n.type))}</span><span class="min-w-0 flex-1 text-sm font-medium truncate group-hover:text-brand-700">${esc(n.title)}</span><span class="text-[11px] text-slate-400 shrink-0">${U.ago(n.createdAt)}</span></button></li>`).join('')}</ul>` : U.empty('activity', 'No activity yet'), list({ action: more('#/w/notifications') }))}
        </aside>
      </div>`;
    return { title: 'Dashboard', nav: 'dashboard', html };
  });

  /* ---------- Contractor ---------- */
  WB.page('c/dashboard', () => {
    const me = S.me();
    const jobs = S.jobsOf(me.id);
    const active = jobs.filter((j) => j.status === 'Active');
    const apps = state.applications.filter((a) => a.contractorId === me.id);
    const contracts = S.contractsFor('contractor', me.id);
    const live = contracts.filter((k) => LIVE_CONTRACT.includes(k.status));
    const hired = new Set(contracts.filter((k) => LIVE_CONTRACT.includes(k.status) || k.status === 'Completed').map((k) => k.workerId)).size;
    const toReview = live.flatMap((k) => k.milestones.filter((m) => m.status === 'Submitted').map((m) => ({ k, m })));
    const changes = contracts.filter((k) => k.status === 'Changes Requested' || k.amendment);
    const recent = apps.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
    const needed = new Set(active.flatMap((j) => j.skills));
    const workers = state.workers.filter((w) => w.availability !== 'Not available')
      .map((w) => ({ w, score: w.skills.filter((s) => needed.has(s)).length * 10 + w.rating }))
      .sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.w);
    const convos = S.conversationsFor('contractor', me.id).slice(0, 4);
    const work = upcoming('contractor', me.id, 3);

    const alerts = toReview.map(({ k, m }) => ({ ic: 'upload', title: `${S.worker(k.workerId).name} submitted work`, sub: m.title, href: `#/c/contracts/${k.id}`, cta: 'Review Work' }))
      .concat(changes.map((k) => ({ ic: 'message-square-diff', title: `${S.worker(k.workerId).name} requested changes`, sub: k.title, href: `#/c/contracts/${k.id}`, cta: 'Respond' })));

    const html = `
      ${hello(`Welcome back, ${me.contactName.split(' ')[0]}`, `${btn('Post a New Job', { variant: 'primary', icon: 'plus', href: '#/c/post-job' })}${btn('Find Workers', { icon: 'search', href: '#/c/workers' })}`)}
      <div class="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4" data-stagger>
        ${U.stat('Active jobs', active.length, 'briefcase', '#/c/jobs?tab=Active')}
        ${U.stat('Applicants', apps.length, 'users', '#/c/applicants')}
        ${U.stat('Workers hired', hired, 'user-check', '#/c/contracts?tab=All')}
        ${U.stat('Active contracts', live.length, 'file-check-2', '#/c/contracts')}
      </div>
      ${alerts.length ? `<div class="space-y-3 mt-4">${alerts.map((a) => banner(a.ic, a.title, a.sub, btn(a.cta, { size: 'sm', href: a.href }))).join('')}</div>` : ''}
      <div class="mt-6 grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div class="xl:col-span-2 space-y-6 min-w-0">
          ${U.section('Recent applicants', recent.length ? `<ul class="divide-y divide-slate-100">${recent.map((a) => {
            const w = S.worker(a.workerId); const j = S.job(a.jobId);
            return `<li><a href="#/c/jobs/${j.id}/applicants" class="flex items-center gap-3 py-3 group">${U.avatar(w, 'sm')}<span class="flex-1 min-w-0"><span class="block text-sm font-bold truncate group-hover:text-brand-700">${esc(w.name)}</span><span class="block text-xs text-slate-500 truncate">${esc(j.title)}</span></span><span class="hidden sm:block text-sm font-semibold">${U.rate(a.proposedRate, a.rateType)}</span><span class="sm:w-32 flex justify-end">${U.badge(a.status === 'Submitted' ? 'New' : a.status)}</span></a></li>`;
          }).join('')}</ul>` : U.empty('users', 'No applicants yet', '', btn('Post a New Job', { variant: 'primary', href: '#/c/post-job' })), list({ action: more('#/c/applicants') }))}
          ${U.section('Active jobs', active.length ? `<ul class="divide-y divide-slate-100">${active.slice(0, 4).map((j) => `<li><a href="#/c/jobs/${j.id}" class="py-3 flex items-center gap-4 group"><span class="flex-1 min-w-0"><span class="block text-sm font-bold truncate group-hover:text-brand-700">${esc(j.title)}</span><span class="block text-xs text-slate-500">${U.payRange(j)}</span></span><span class="text-xs text-slate-500"><b class="text-sm text-ink">${S.applicationsFor(j.id).length}</b> applied</span>${chevron()}</a></li>`).join('')}</ul>` : U.empty('briefcase', 'No active jobs', '', btn('Post a New Job', { variant: 'primary', href: '#/c/post-job' })), list({ action: more('#/c/jobs') }))}
          <div>
            <div class="flex items-center justify-between mb-3"><h2 class="text-base font-bold">Recommended workers</h2>${more('#/c/workers')}</div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4" data-stagger>${workers.map((w) => `<article class="${c.card} wb-lift p-4 flex flex-col cursor-pointer" data-href="#/c/workers/${w.id}"><div class="flex items-center gap-3">${U.avatar(w, 'md')}<div class="min-w-0"><a href="#/c/workers/${w.id}" class="block text-sm font-bold hover:text-brand-700 truncate">${esc(w.name)}</a><div class="text-xs text-slate-500 truncate">${esc(w.title)}</div></div></div><div class="my-4 flex items-center justify-between">${U.stars(w.rating)}<span class="text-sm font-bold">${U.rate(w.hourlyRate, 'Hourly')}</span></div>${btn('Invite', { variant: 'soft', size: 'sm', action: 'invite', id: w.id, cls: 'mt-auto w-full', label: `Invite ${w.name} to a job` })}</article>`).join('')}</div>
          </div>
        </div>
        <aside class="space-y-6 min-w-0" aria-label="Schedule and messages">
          ${U.section('Upcoming milestones', work.length ? milestoneRows('contractor', work) : U.empty('flag', 'No open milestones'), list())}
          ${U.section('Recent messages', convos.length ? `<ul class="divide-y divide-slate-100">${convos.map((v) => { const w = S.worker(v.workerId); const m = S.lastMessage(v.id); const un = v.unread.contractor; return `<li><a href="#/c/messages/${v.id}" class="flex items-center gap-3 py-3 group">${U.avatar(w, 'sm')}<span class="min-w-0 flex-1"><span class="block text-sm font-semibold truncate group-hover:text-brand-700">${esc(w.name)}</span><span class="block text-xs truncate ${un ? 'font-semibold text-ink' : 'text-slate-500'}">${esc(m ? m.text : '')}</span></span>${un ? `<span class="min-w-[18px] h-[18px] px-1 rounded-full bg-brand-600 text-white text-[10px] font-bold flex items-center justify-center">${un}<span class="sr-only"> unread</span></span>` : ''}</a></li>`; }).join('')}</ul>` : U.empty('message-circle', 'No messages yet'), list({ action: more('#/c/messages') }))}
        </aside>
      </div>`;
    return { title: 'Dashboard', nav: 'dashboard', html };
  });
})();
