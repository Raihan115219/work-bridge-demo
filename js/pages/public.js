/* Landing page and sign-in. Previews and job cards are drawn from the same
   data the app uses. */
(function () {
  const WB = window.WB;
  const U = WB.ui;
  const { state, get: S, do: A, LIVE_CONTRACT } = WB.store;
  const { esc, btn, icon } = U;

  /* ---------- sign-in ---------- */
  function roleOption(role) {
    const w = role === 'worker';
    const who = w ? S.worker('w1') : S.contractor('c1');
    return `<button type="button" data-theme="${role}" data-action="enter" data-role="${role}" class="wb-lift group w-full text-left rounded-xl border border-slate-200 p-4 flex items-center gap-3">
      ${U.avatar(who, 'md')}
      <span class="min-w-0 flex-1"><span class="block font-bold">${esc(w ? who.name : who.contactName)}</span><span class="block text-sm text-slate-500">${w ? 'Worker' : esc(who.company)}</span></span>
      <span class="w-9 h-9 rounded-full bg-brand-600 text-white flex items-center justify-center transition-transform group-hover:translate-x-1">${icon('arrow-right')}</span>
    </button>`;
  }

  WB.action('choose-role', () => {
    U.modal({ title: 'Continue as', size: 'sm', body: `<div class="space-y-3">${roleOption('worker')}${roleOption('contractor')}</div>` });
  });
  WB.action('enter', (el) => {
    const role = el.dataset.role;
    U.modal.closeAll();
    A.setRole(role);
    WB.nav(role === 'worker' ? '#/worker/dashboard' : '#/contractor/dashboard');
  });
  WB.action('scroll-to', (el) => {
    const t = document.getElementById(el.dataset.target);
    if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ---------- small pieces ---------- */
  const heading = (title, extra) => `<div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4"><h2 class="font-display font-bold tracking-tight text-3xl sm:text-[44px] sm:leading-[1.05]">${title}</h2>${extra || ''}</div>`;
  const navLink = (target, label) => `<button type="button" data-action="scroll-to" data-target="${target}" class="text-sm font-medium text-slate-600 hover:text-ink rounded-full px-3 py-1.5 hover:bg-slate-100 transition-colors">${label}</button>`;
  const cta = (role, label, o) => `<button type="button" data-theme="${role}" data-action="enter" data-role="${role}" class="group inline-flex items-center justify-between gap-6 whitespace-nowrap rounded-full pl-6 pr-2 min-h-[52px] font-semibold transition active:scale-[0.97] ${o && o.light ? 'bg-white text-ink hover:bg-slate-100' : 'bg-brand-600 text-white hover:bg-brand-700'}"><span>${label}</span><span class="w-9 h-9 rounded-full flex items-center justify-center transition-transform group-hover:translate-x-0.5 group-hover:-rotate-45 ${o && o.light ? 'bg-brand-600 text-white' : 'bg-white/15'}">${icon('arrow-right')}</span></button>`;
  const underline = (theme, word) => `<span class="wb-mark" data-theme="${theme}">${word}<svg viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden="true"><path d="M4 13 C 70 3, 190 2, 296 9"/></svg></span>`;

  /* ---------- hero product preview ---------- */
  const live = (k) => LIVE_CONTRACT.includes(k.status);

  function appWindow(role) {
    const w = role === 'worker';
    const me = w ? S.worker('w1') : S.contractor('c1');
    const apps = state.applications.filter((a) => (w ? a.workerId : a.contractorId) === me.id);
    const contracts = S.contractsFor(role, me.id);
    const stats = w
      ? [['Applications', apps.length], ['Active contracts', contracts.filter(live).length], ['Earned this month', U.money(S.earningsThisMonth(me.id))]]
      : [['Active jobs', S.activeJobsOf(me.id).length], ['Applicants', apps.length], ['Active contracts', contracts.filter(live).length]];
    const nav = w ? ['layout-dashboard', 'search', 'file-text', 'message-circle', 'file-check-2'] : ['layout-dashboard', 'user-search', 'briefcase', 'message-circle', 'file-check-2'];
    const rows = w
      ? ['j1', 'j15', 'j12'].map((id) => S.job(id)).filter(Boolean).map((j) => `<div class="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">${U.jobIcon(j.category)}<div class="min-w-0 flex-1"><div class="text-sm font-bold truncate">${esc(j.title)}</div><div class="text-xs text-slate-500 truncate">${esc(S.contractor(j.contractorId).company)}</div></div><div class="hidden sm:block text-sm font-bold whitespace-nowrap">${U.payRange(j)}</div><span class="rounded-lg bg-brand-600 text-white text-xs font-semibold px-3 py-1.5">Apply</span></div>`)
      : [['w3', '₹3,320/hr', 'Under Review'], ['w10', '₹2,660/hr', 'New'], ['w2', '₹3,23,700', 'Discussion']].map(([id, rate, status]) => { const p = S.worker(id); return `<div class="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">${U.avatar(p, 'md')}<div class="min-w-0 flex-1"><div class="text-sm font-bold truncate">${esc(p.name)}</div><div class="text-xs text-slate-500 truncate">${esc(p.title)}</div></div><div class="hidden sm:block text-sm font-bold">${rate}</div><span class="hidden md:inline-flex">${U.badge(status)}</span><span class="rounded-lg bg-brand-600 text-white text-xs font-semibold px-3 py-1.5">Offer</span></div>`; });
    return `<div class="wb-window overflow-hidden rounded-2xl bg-white shadow-2xl shadow-black/30 text-ink">
      <div class="flex items-center gap-1.5 h-10 px-4 border-b border-slate-100">${'<span class="w-2.5 h-2.5 rounded-full bg-slate-200"></span>'.repeat(3)}<span class="mx-auto rounded-md bg-slate-100 px-10 py-1 text-[11px] text-slate-500">workbridge / ${w ? 'worker' : 'contractor'}</span><span class="w-11"></span></div>
      <div class="flex">
        <div class="hidden sm:flex flex-col items-center gap-1.5 w-16 py-4 bg-side border-r border-side-line">${nav.map((n, i) => `<span class="w-10 h-10 rounded-xl flex items-center justify-center ${i === 0 ? 'bg-side-on text-side-ontext' : 'text-side-text'}">${icon(n, 'w-[18px] h-[18px]')}</span>`).join('')}</div>
        <div class="flex-1 min-w-0 bg-canvas p-3 sm:p-5">
          <div class="flex items-center justify-between gap-3"><div class="font-display font-bold text-lg sm:text-xl">${w ? 'Good morning, Alex' : 'Welcome back, Jordan'}</div>${U.avatar(me, 'sm')}</div>
          <div class="mt-3 grid grid-cols-3 gap-2 sm:gap-3">${stats.map(([label, value]) => `<div class="rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3.5 min-w-0"><div class="text-[11px] sm:text-xs text-slate-500 truncate">${label}</div><div class="mt-0.5 text-lg sm:text-2xl font-bold">${value}</div></div>`).join('')}</div>
          <div class="mt-3 space-y-2">${rows.join('')}</div>
        </div>
      </div>
    </div>`;
  }

  const chip = (cls, ic, title, sub) => `<div class="wb-chip hidden lg:flex absolute ${cls} items-center gap-3 rounded-2xl bg-white text-ink pl-3 pr-5 py-3 shadow-xl shadow-black/25">
    <span class="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center">${icon(ic, 'w-5 h-5')}</span>
    <span><span class="block text-sm font-bold">${title}</span><span class="block text-xs text-slate-500">${sub}</span></span></div>`;

  function stageView(role) {
    const w = role === 'worker';
    return `<div class="wb-view relative max-w-4xl mx-auto">
      <div aria-hidden="true">${appWindow(role)}
        ${w ? chip('-left-8 xl:-left-24 -top-5', 'file-signature', 'Offer received', 'BuildRight · ₹2,490/hr') + chip('-right-8 xl:-right-24 -bottom-6', 'badge-check', 'Contract completed', 'Lighting replacement')
    : chip('-left-8 xl:-left-24 -top-5', 'user-plus', 'New applicant', 'Hannah Kim · ₹2,660/hr') + chip('-right-8 xl:-right-24 -bottom-6', 'upload', 'Work submitted', 'Week one cleanup')}
      </div>
    </div>`;
  }

  /* ---------- sides ---------- */
  function side(role, title, points, label, ic) {
    return `<article data-theme="${role}" class="relative overflow-hidden rounded-3xl bg-brand-700 text-white p-7 sm:p-10 flex flex-col">
      <span class="pointer-events-none absolute -right-8 -bottom-10 text-white/[0.07]" aria-hidden="true">${icon(ic, 'w-64 h-64')}</span>
      <span class="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center">${icon(ic, 'w-6 h-6')}</span>
      <h3 class="mt-6 font-display font-bold text-3xl sm:text-4xl leading-tight">${title}</h3>
      <ul class="mt-6 mb-8 divide-y divide-white/15 border-y border-white/15">${points.map(([i, t]) => `<li class="flex items-center gap-3 py-3.5 font-medium">${icon(i, 'w-[18px] h-[18px] text-brand-200')}${t}</li>`).join('')}</ul>
      <div class="mt-auto relative">${cta(role, label, { light: true })}</div>
    </article>`;
  }

  /* ---------- how it works ---------- */
  function scene(i) {
    const card = (body, cls) => `<div class="rounded-2xl bg-white border border-slate-200 shadow-sm ${cls || 'p-4'}">${body}</div>`;
    if (i === 0) {
      return `${card(`<div class="flex items-center gap-3 text-sm">${icon('search', 'w-[18px] h-[18px] text-slate-400')}<span class="font-medium">Electrician in Dallas</span></div>`)}
        ${['j1', 'j7', 'j14'].map((id) => S.job(id)).filter(Boolean).map((j) => card(`<div class="flex items-center gap-3">${U.jobIcon(j.category)}<div class="min-w-0 flex-1"><div class="text-sm font-bold truncate">${esc(j.title)}</div><div class="text-xs text-slate-500 truncate">${esc(j.location.replace(', Texas', ''))} · ${U.payRange(j)}</div></div>${icon('bookmark', 'w-4 h-4 text-slate-400')}</div>`)).join('')}`;
    }
    if (i === 1) {
      const bubble = (mine, text) => `<div class="flex ${mine ? 'justify-end' : 'justify-start'}"><div class="max-w-[80%] rounded-2xl px-4 py-3 text-sm ${mine ? 'bg-brand-600 text-white rounded-br-md' : 'bg-white border border-slate-200 rounded-bl-md'}">${text}</div></div>`;
      return `${bubble(false, 'Can you start at 7:00 AM next week?')}${bubble(true, 'Yes. I can bring my own tools.')}${bubble(false, 'Great. Sending you the offer now.')}`;
    }
    if (i === 2) {
      return card(`<div class="flex items-start justify-between gap-3"><div><div class="text-xs text-slate-500">Offer</div><div class="font-bold">Retail Retrofit</div></div>${U.badge('Offer Sent')}</div>
        <div class="mt-4">${U.figures([['Rate', '₹3,070/hr'], ['Weeks', '6'], ['Milestones', '3']])}</div>
        <div class="mt-4 grid grid-cols-2 gap-2"><span class="rounded-xl border border-slate-300 text-center text-sm font-semibold py-2.5">Request changes</span><span class="rounded-xl bg-brand-600 text-white text-center text-sm font-semibold py-2.5">Accept offer</span></div>`, 'p-5');
    }
    return [['Project started', '₹1,32,800', 'Approved'], ['Fixtures installed', '₹1,99,200', 'Approved'], ['Final walkthrough', '₹66,400', 'Work Submitted']]
      .map(([t, amount, status]) => card(`<div class="flex items-center gap-3"><span class="w-9 h-9 rounded-full flex items-center justify-center ${status === 'Approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-50 text-blue-800'}">${icon(status === 'Approved' ? 'check' : 'clock')}</span><div class="flex-1 min-w-0"><div class="text-sm font-bold truncate">${t}</div><div class="text-xs text-slate-500">${amount}</div></div>${U.badge(status)}</div>`)).join('');
  }
  const STEPS = [
    ['search', 'Discover', 'Search by trade, pay and distance.'],
    ['messages-square', 'Discuss', 'Chat stays tied to the job.'],
    ['file-signature', 'Agree', 'Rate, dates and milestones in writing.'],
    ['badge-check', 'Deliver', 'Submit, review and approve.']
  ];

  /* ---------- feature tiles ---------- */
  function tile(span, ic, title, visual) {
    return `<article class="${span} rounded-3xl border border-slate-200 bg-white p-6 flex flex-col gap-6 overflow-hidden transition-colors hover:border-slate-300">
      <div class="flex items-center gap-3"><span class="w-10 h-10 rounded-xl bg-ink text-white flex items-center justify-center">${icon(ic, 'w-[18px] h-[18px]')}</span><h3 class="font-display font-bold text-xl">${title}</h3></div>
      <div class="mt-auto" aria-hidden="true">${visual}</div>
    </article>`;
  }

  function features() {
    const pill = (t, on) => `<span class="rounded-full px-3.5 py-2 text-[13px] font-semibold ${on ? 'bg-ink text-white' : 'bg-slate-100 text-slate-600'}">${t}</span>`;
    const pro = S.worker('w3');
    const note = (theme, ic, t, time) => `<div data-theme="${theme}" class="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5"><span class="text-brand-600">${icon(ic)}</span><span class="flex-1 text-sm font-semibold truncate">${t}</span><span class="text-[11px] text-slate-400">${time}</span></div>`;
    return [
      tile('sm:col-span-2 lg:col-span-4', 'sliders-horizontal', 'Precise search', `<div class="flex flex-wrap gap-2">${pill('Electrical Work', true)}${pill('Within Dallas')}${pill('₹2,500+ per hour', true)}${pill('Verified')}${pill('Available now', true)}${pill('Contract')}${pill('Intermediate')}</div>
        <div class="mt-5 flex items-center gap-4"><div class="relative flex-1 h-1.5 rounded-full bg-slate-100"><div class="absolute left-[22%] right-[28%] inset-y-0 rounded-full bg-ink"></div><span class="absolute left-[22%] top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white border-[3px] border-ink"></span><span class="absolute right-[28%] top-1/2 translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white border-[3px] border-ink"></span></div><span class="text-sm font-bold">₹2,500–₹3,500</span></div>`),
      tile('lg:col-span-2', 'badge-check', 'Verified profiles', `<div class="rounded-2xl bg-slate-50 p-4"><div class="flex items-center gap-3">${U.avatar(pro, 'lg')}<div class="min-w-0"><div class="flex items-center gap-1.5 font-bold text-sm"><span class="truncate">${esc(pro.name)}</span>${U.verified(true, true)}</div><div class="mt-1">${U.stars(pro.rating, pro.reviewCount)}</div></div></div><div class="mt-3">${U.tags(pro.skills, 2)}</div></div>`),
      tile('lg:col-span-2', 'send', 'Apply or invite', `<div class="space-y-2"><div data-theme="worker" class="rounded-xl bg-brand-600 text-white text-sm font-semibold px-4 py-3 flex items-center justify-between">Apply with your rate ${icon('arrow-up-right')}</div><div data-theme="contractor" class="rounded-xl bg-brand-600 text-white text-sm font-semibold px-4 py-3 flex items-center justify-between">Invite to a job ${icon('user-plus')}</div></div>`),
      tile('lg:col-span-2', 'bell', 'Live updates', `<div class="space-y-2">${note('contractor', 'file-text', 'New application', '2m')}${note('worker', 'file-signature', 'Offer received', '1h')}${note('worker', 'check-circle-2', 'Work approved', '3h')}</div>`),
      tile('lg:col-span-2', 'list-checks', 'Milestones', `<div data-theme="worker" class="rounded-2xl bg-slate-50 p-4"><div class="flex items-baseline justify-between"><span class="text-3xl font-bold">2<span class="text-slate-400 text-xl">/3</span></span><span class="text-xs font-semibold text-slate-500">approved</span></div><div class="mt-3">${U.steps(2, 3, 'Two of three milestones approved')}</div><div class="mt-3 flex items-center justify-between text-sm"><span class="text-slate-500">Next</span><span class="font-semibold">Final walkthrough</span></div></div>`)
    ].join('');
  }

  /* ---------- open jobs ---------- */
  const TRADES = ['All', 'Electrical Work', 'Construction', 'Cleaning', 'Plumbing', 'Painting', 'General Maintenance'];
  function jobCards(trade) {
    const list = S.publicJobs().filter((j) => trade === 'All' || j.category === trade).sort((a, b) => b.postedAt.localeCompare(a.postedAt)).slice(0, 6);
    if (!list.length) return `<div class="md:col-span-2 lg:col-span-3">${U.emptyCard('briefcase', 'No open jobs in this trade')}</div>`;
    return list.map((j) => `<article class="wb-lift group rounded-2xl border border-slate-200 bg-white p-5 flex flex-col cursor-pointer" data-href="#/worker/jobs/${j.id}">
      <div class="flex items-start justify-between gap-3">${U.jobIcon(j.category)}<span class="text-xs text-slate-500">${U.ago(j.postedAt)}</span></div>
      <h3 class="mt-4 font-bold leading-snug wb-clamp-2 min-h-[2.75rem]"><a href="#/worker/jobs/${j.id}">${esc(j.title)}</a></h3>
      <p class="mt-1 text-sm text-slate-500 truncate">${esc(S.contractor(j.contractorId).company)} · ${esc(j.location.replace(', Texas', ''))}</p>
      <div class="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3"><span class="text-lg font-bold">${U.payRange(j)}</span><span class="w-9 h-9 rounded-full bg-slate-100 text-ink flex items-center justify-center transition group-hover:bg-ink group-hover:text-white group-hover:-rotate-45">${icon('arrow-right')}</span></div>
    </article>`).join('');
  }

  /* ---------- page ---------- */
  WB.page('', () => {
    const footerGroup = (title, links) => `<nav aria-label="${title}"><h3 class="text-sm font-semibold text-white">${title}</h3><ul class="mt-3 space-y-2">${links.map(([href, label]) => `<li><a href="${href}" class="text-sm text-slate-400 hover:text-white transition-colors">${label}</a></li>`).join('')}</ul></nav>`;
    const wrap = 'max-w-6xl mx-auto px-4 sm:px-6';
    const html = `
    <header class="sticky top-0 z-30 px-3 pt-3">
      <div class="max-w-6xl mx-auto h-14 flex items-center gap-4 rounded-full border border-slate-200 bg-white/85 backdrop-blur-md shadow-lg shadow-slate-900/5 pl-4 pr-2">
        <a href="#/" aria-label="WorkBridge home">${U.logo()}</a>
        <nav class="hidden md:flex items-center gap-1 mx-auto" aria-label="Main">${navLink('how', 'How it works')}${navLink('features', 'Features')}${navLink('jobs', 'Open jobs')}</nav>
        ${WB.i18n.switcher({ tone: 'ink', cls: 'ml-auto md:ml-0' })}
        <button type="button" data-action="choose-role" class="rounded-full bg-ink text-white text-sm font-semibold px-5 min-h-[40px] hover:bg-slate-800 transition active:scale-[0.97]">Sign In</button>
      </div>
    </header>

    <main id="main" tabindex="-1" class="focus:outline-none bg-white">
      <section class="relative -mt-[68px] pt-[68px] overflow-hidden">
        <div class="wb-dots absolute inset-0 pointer-events-none" aria-hidden="true"></div>
        <div class="relative ${wrap} pt-14 sm:pt-16 pb-10 wb-hero">
          <h1 class="font-display font-extrabold tracking-[-0.025em] text-[44px] leading-[1.02] sm:text-[64px] lg:text-[78px] xl:text-[86px]">Find the right ${underline('worker', 'people.')}<br class="hidden sm:block"> Get the right ${underline('contractor', 'work')} done.</h1>
          <div class="mt-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <p class="text-lg sm:text-xl text-slate-600 max-w-md">Skilled workers and contractors in Dallas–Fort Worth, from first message to finished job.</p>
            <div class="flex flex-col sm:flex-row gap-3 shrink-0">${cta('worker', 'Find Work')}${cta('contractor', 'Hire Workers')}</div>
          </div>
        </div>

        <div class="relative px-3 sm:px-6 pb-16">
          <div class="wb-zoom"><div id="stage" data-theme="worker" class="wb-stage max-w-6xl mx-auto rounded-[28px] bg-brand-800 transition-colors duration-500 px-3 sm:px-10 pt-5 pb-5 sm:pb-12">
            <div class="flex justify-center mb-5 sm:mb-7">
              <div class="inline-flex rounded-full bg-white/10 p-1" role="group" aria-label="Preview a side">
                ${[['worker', 'Worker view'], ['contractor', 'Contractor view']].map(([r, label], i) => `<button type="button" data-view="${r}" aria-pressed="${i === 0}" class="rounded-full px-4 sm:px-5 min-h-[38px] text-sm font-semibold text-white/75 transition-colors aria-pressed:bg-white aria-pressed:text-ink">${label}</button>`).join('')}
              </div>
            </div>
            <div id="stage-body">${stageView('worker')}</div>
          </div></div>
        </div>
      </section>

      <section class="${wrap} py-16 sm:py-20" aria-label="Choose your side">
        <div class="wb-reveal grid grid-cols-1 lg:grid-cols-2 gap-5" data-reveal>
          ${side('worker', 'Looking for work?', [['search', 'Find jobs that match your trade'], ['wallet', 'Set your own rate'], ['file-check-2', 'Track offers and milestones']], 'Continue as Worker', 'hard-hat')}
          ${side('contractor', 'Hiring a crew?', [['plus-circle', 'Post a job in four steps'], ['user-search', 'Compare and invite workers'], ['clipboard-check', 'Review and approve work']], 'Continue as Contractor', 'building-2')}
        </div>
      </section>

      <section id="how" class="bg-slate-50 border-y border-slate-200 scroll-mt-16">
        <div class="${wrap} py-16 sm:py-24">
          ${heading('How it works')}
          <div id="flow" class="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-stretch">
            <ol class="grid grid-cols-2 lg:grid-cols-1 gap-3">
              ${STEPS.map(([ic, title, text], i) => `<li class="flex"><button type="button" data-step="${i}" aria-pressed="${i === 0}" class="${i === 0 ? 'wb-on' : ''} group relative w-full overflow-hidden text-left rounded-2xl border border-transparent p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 transition-colors hover:bg-white aria-pressed:bg-white aria-pressed:border-slate-200 aria-pressed:shadow-sm">
                <span class="w-11 h-11 rounded-xl bg-white border border-slate-200 text-slate-500 flex items-center justify-center shrink-0 transition-colors group-aria-pressed:bg-ink group-aria-pressed:border-ink group-aria-pressed:text-white">${icon(ic, 'w-5 h-5')}</span>
                <span class="min-w-0"><span class="block font-display font-bold text-lg sm:text-xl">${title}</span><span class="hidden sm:block text-sm text-slate-500">${text}</span></span>
                <span class="wb-timer absolute left-0 right-0 bottom-0 h-[3px] bg-ink" aria-hidden="true"></span>
              </button></li>`).join('')}
            </ol>
            <div data-theme="worker" class="rounded-3xl bg-brand-50 border border-brand-100 p-4 sm:p-8 min-h-[330px] flex items-center" aria-live="off">
              <div id="scene" class="wb-scene w-full max-w-md mx-auto space-y-3" aria-hidden="true">${scene(0)}</div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" class="${wrap} py-16 sm:py-24 scroll-mt-16">
        ${heading('Built for real jobs')}
        <div class="wb-reveal mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4" data-reveal>${features()}</div>
      </section>

      <section id="jobs" class="bg-slate-50 border-t border-slate-200 scroll-mt-16">
        <div class="${wrap} py-16 sm:py-24">
          ${heading('Open jobs', `<a href="#/worker/jobs" class="inline-flex items-center gap-2 text-sm font-semibold hover:underline underline-offset-4">View all ${S.publicJobs().length} jobs ${icon('arrow-right')}</a>`)}
          <div class="mt-8 flex gap-2 overflow-x-auto wb-noscrollbar pb-1" role="group" aria-label="Filter by trade">
            ${TRADES.map((t, i) => `<button type="button" data-trade="${t}" aria-pressed="${i === 0}" class="shrink-0 rounded-full border border-slate-300 bg-white px-4 min-h-[38px] text-sm font-semibold text-slate-600 transition-colors hover:border-ink aria-pressed:bg-ink aria-pressed:border-ink aria-pressed:text-white">${t}</button>`).join('')}
          </div>
          <div class="wb-swap mt-6"><div id="job-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" data-stagger>${jobCards('All')}</div></div>
        </div>
      </section>
    </main>

    <footer class="bg-ink text-white">
      <div class="${wrap} pt-16 sm:pt-20 pb-8">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-8 pb-14 border-b border-white/10">
          <h2 class="font-display font-extrabold tracking-tight text-4xl sm:text-6xl leading-[1.04]">Ready to get<br class="hidden sm:block"> to work?</h2>
          <div class="flex flex-col sm:flex-row gap-3">${cta('worker', 'Find Work')}${cta('contractor', 'Hire Workers')}</div>
        </div>
        <div class="py-12 grid grid-cols-2 md:grid-cols-4 gap-8">
          <div class="col-span-2 md:col-span-1" data-theme="worker">${U.logo()}<p class="mt-3 text-sm text-slate-400">Dallas–Fort Worth, Texas</p></div>
          ${footerGroup('Workers', [['#/worker/jobs', 'Find jobs'], ['#/worker/contractors', 'Find contractors'], ['#/worker/applications', 'My applications']])}
          ${footerGroup('Contractors', [['#/contractor/post-job', 'Post a job'], ['#/contractor/workers', 'Find workers'], ['#/contractor/jobs', 'My job posts']])}
          ${footerGroup('Support', [[state.session.role === 'contractor' ? '#/contractor/help' : '#/worker/help', 'Help']])}
        </div>
        <p class="text-sm text-slate-500">© ${new Date().getFullYear()} WorkBridge</p>
      </div>
    </footer>`;

    return { title: 'WorkBridge', bare: true, html, mount };
  });

  function mount(root) {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = (sel) => root.querySelector(sel);
    const all = (sel) => [...root.querySelectorAll(sel)];
    const press = (buttons, active) => buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === active)));

    /* Rotate through items until the visitor takes over. Waits while the
       section is off screen or under the pointer, and stops once the page is gone. */
    function autoplay(box, delay, next) {
      let visible = true; let hover = false; let timer = null;
      const stop = () => { clearInterval(timer); timer = null; box.classList.remove('wb-auto'); };
      const start = () => {
        if (timer || calm) return;
        box.classList.add('wb-auto');
        timer = setInterval(() => { if (!box.isConnected) return stop(); if (visible && !hover) next(); return undefined; }, delay);
      };
      box.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hover = true; });
      box.addEventListener('pointerleave', () => { hover = false; });
      if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.35 }).observe(box);
      start();
      return stop;
    }

    /* hero: worker and contractor views */
    const stage = $('#stage');
    const views = all('[data-view]');
    let view = 'worker';
    const showView = (role) => {
      view = role;
      stage.dataset.theme = role;
      $('#stage-body').innerHTML = stageView(role);
      press(views, views.find((b) => b.dataset.view === role));
      U.icons();
    };
    const stopStage = autoplay(stage, 6500, () => showView(view === 'worker' ? 'contractor' : 'worker'));
    views.forEach((b) => b.addEventListener('click', () => { stopStage(); showView(b.dataset.view); }));

    /* how it works */
    const flow = $('#flow');
    const steps = all('[data-step]');
    let step = 0;
    const showStep = (i) => {
      step = i;
      steps.forEach((b, n) => b.classList.toggle('wb-on', n === i));
      press(steps, steps[i]);
      const box = $('#scene');
      const fresh = box.cloneNode(false);
      fresh.innerHTML = scene(i);
      box.replaceWith(fresh);
      U.icons();
    };
    const stopFlow = autoplay(flow, 4500, () => showStep((step + 1) % STEPS.length));
    steps.forEach((b) => b.addEventListener('click', () => { stopFlow(); showStep(Number(b.dataset.step)); }));

    /* open jobs by trade */
    const trades = all('[data-trade]');
    trades.forEach((b) => b.addEventListener('click', () => {
      press(trades, b);
      const grid = $('#job-grid');
      const fresh = grid.cloneNode(false);
      fresh.innerHTML = jobCards(b.dataset.trade);
      grid.replaceWith(fresh);
      U.icons();
    }));

    /* reveal on scroll; the class is dropped afterwards so hovers stay snappy */
    const targets = all('[data-reveal]');
    if (!('IntersectionObserver' in window) || calm) { targets.forEach((el) => el.classList.remove('wb-reveal')); return; }
    const watcher = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      watcher.unobserve(e.target);
      setTimeout(() => e.target.classList.remove('wb-reveal', 'is-in'), 1300);
    }), { threshold: 0.15 });
    targets.forEach((el) => watcher.observe(el));
  }
})();
