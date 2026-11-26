/* Landing page and sign-in. */
(function () {
  const WB = window.WB;
  const U = WB.ui;
  const { state, get: S, do: A } = WB.store;
  const { esc, btn, icon } = U;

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
    WB.nav(role === 'worker' ? '#/w/dashboard' : '#/c/dashboard');
  });
  WB.action('scroll-to', (el) => {
    const t = document.getElementById(el.dataset.target);
    if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  const navLink = (target, label) => `<button type="button" data-action="scroll-to" data-target="${target}" class="text-sm font-medium text-slate-600 hover:text-ink py-1 text-left transition-colors">${label}</button>`;

  const roleCard = (role, title, text, cta, ic) => `
    <article data-theme="${role}" class="${U.c.card} wb-lift p-6 sm:p-8 flex flex-col items-start border-t-4 !border-t-brand-600">
      <span class="w-12 h-12 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center">${icon(ic, 'w-6 h-6')}</span>
      <h3 class="mt-5 text-xl font-bold">${title}</h3>
      <p class="mt-1.5 text-slate-600">${text}</p>
      ${btn(cta, { variant: 'primary', size: 'lg', action: 'enter', data: { role }, cls: 'mt-6 w-full sm:w-auto' })}
    </article>`;

  function preview() {
    const job = S.job('j1') || S.publicJobs()[0];
    if (!job) return '';
    const c = S.contractor(job.contractorId);
    const w = S.worker('w3');
    return `<div class="wb-flow" aria-hidden="true">
      <div data-theme="contractor" class="${U.c.card} p-5 shadow-lg shadow-slate-900/5">
        <div class="flex items-center gap-3">${U.avatar(c, 'md')}<div class="min-w-0"><div class="font-bold leading-snug">${esc(job.title)}</div><div class="text-sm text-slate-500">${esc(c.company)}</div></div></div>
        <div class="mt-4 flex items-center justify-between gap-3"><span class="text-lg font-bold">${U.payRange(job)}</span>${U.badge('Active')}</div>
      </div>
      <div class="${U.c.card} p-4 mt-3 sm:ml-12 shadow-lg shadow-slate-900/5">
        <div class="flex items-center gap-3">${U.avatar(w, 'sm')}<div class="min-w-0 flex-1 text-sm font-bold truncate">${esc(w.name)}</div>${U.badge('Shortlisted')}</div>
      </div>
      <div data-theme="worker" class="${U.c.card} p-4 mt-3 sm:mr-12 shadow-lg shadow-slate-900/5">
        <div class="flex items-center justify-between text-sm mb-3"><span class="font-semibold">Milestone 2 of 3</span>${U.badge('Approved')}</div>
        ${U.meter(66, 'Milestone progress')}
      </div>
    </div>`;
  }

  WB.page('', () => {
    const steps = ['Discover', 'Discuss', 'Agree', 'Deliver'];
    const features = [['user-search', 'Smart search'], ['send', 'Apply or invite'], ['messages-square', 'Job-based chat'], ['file-check-2', 'Clear agreements'], ['list-checks', 'Milestone tracking'], ['bell', 'Live updates']];
    const html = `
    <header class="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-6">
        <a href="#/" aria-label="WorkBridge home">${U.logo()}</a>
        <nav class="hidden md:flex items-center gap-6 ml-4" aria-label="Main">${navLink('roles', 'Roles')}${navLink('how', 'How it works')}${navLink('features', 'Features')}</nav>
        <div class="ml-auto">${btn('Sign In', { variant: 'primary', size: 'sm', action: 'choose-role' })}</div>
      </div>
    </header>
    <main id="main" tabindex="-1" class="focus:outline-none">
      <section class="bg-white border-b border-slate-200">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 py-14 lg:py-24 grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-12 lg:gap-16 items-center">
          <div class="wb-hero">
            <h1 class="text-[36px] leading-[1.12] sm:text-[56px] sm:leading-[1.06] font-extrabold tracking-tight">Find the right people. Get the right work done.</h1>
            <p class="mt-5 text-lg text-slate-600">One place to hire, agree and deliver.</p>
            <div class="mt-8 flex flex-col sm:flex-row gap-3">
              <div data-theme="worker" class="flex flex-col">${btn('Find Work', { variant: 'primary', size: 'lg', icon: 'briefcase', action: 'enter', data: { role: 'worker' } })}</div>
              <div data-theme="contractor" class="flex flex-col">${btn('Hire Workers', { variant: 'primary', size: 'lg', icon: 'users', action: 'enter', data: { role: 'contractor' } })}</div>
            </div>
          </div>
          ${preview()}
        </div>
      </section>

      <section id="roles" class="max-w-6xl mx-auto px-4 sm:px-6 py-16 scroll-mt-16">
        <h2 class="sr-only">Roles</h2>
        <div class="wb-reveal grid grid-cols-1 md:grid-cols-2 gap-5" data-reveal>
          ${roleCard('worker', 'For workers', 'Find jobs. Set your rate. Get hired.', 'Continue as Worker', 'hard-hat')}
          ${roleCard('contractor', 'For contractors', 'Post jobs. Pick people. Track work.', 'Continue as Contractor', 'building-2')}
        </div>
      </section>

      <section id="how" class="bg-white border-y border-slate-200 scroll-mt-16">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <h2 class="text-2xl sm:text-3xl font-bold tracking-tight">How it works</h2>
          <div class="relative mt-10" data-reveal>
            <div class="wb-line hidden sm:block absolute left-5 right-[calc(25%-40px)] top-5 h-0.5 bg-brand-200"></div>
            <ol class="relative grid grid-cols-2 sm:grid-cols-4 gap-6">
              ${steps.map((s, i) => `<li><span class="w-10 h-10 rounded-full bg-brand-600 text-white font-bold flex items-center justify-center ring-4 ring-white">${i + 1}</span><h3 class="mt-3 font-bold">${s}</h3></li>`).join('')}
            </ol>
          </div>
        </div>
      </section>

      <section id="features" class="max-w-6xl mx-auto px-4 sm:px-6 py-16 scroll-mt-16">
        <h2 class="text-2xl sm:text-3xl font-bold tracking-tight">Features</h2>
        <ul class="wb-reveal mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" data-reveal>
          ${features.map(([ic, t]) => `<li class="${U.c.card} p-5 flex items-center gap-3"><span class="text-brand-700">${icon(ic, 'w-5 h-5')}</span><span class="font-semibold">${t}</span></li>`).join('')}
        </ul>
      </section>
    </main>
    <footer class="bg-white border-t border-slate-200">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row sm:items-center gap-4">
        ${U.logo()}
        <nav class="flex flex-wrap items-center gap-x-6 gap-y-1 sm:ml-auto" aria-label="Footer">${navLink('roles', 'Roles')}${navLink('how', 'How it works')}<a class="text-sm font-medium text-slate-600 hover:text-ink py-1" href="${state.session.role === 'contractor' ? '#/c/help' : '#/w/help'}">Help</a></nav>
        <span class="text-sm text-slate-400">© ${new Date().getFullYear()} WorkBridge</span>
      </div>
    </footer>`;
    return {
      title: 'WorkBridge', bare: true, html,
      mount(root) {
        const targets = root.querySelectorAll('[data-reveal]');
        if (!('IntersectionObserver' in window)) { targets.forEach((el) => el.classList.add('is-in')); return; }
        const watcher = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); watcher.unobserve(e.target); } }), { threshold: 0.2 });
        targets.forEach((el) => watcher.observe(el));
      }
    };
  });
})();
