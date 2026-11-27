/* Profiles, notifications, settings, help and global search. */
(function () {
  const WB = window.WB;
  const U = WB.ui;
  const K = WB.constants;
  const { state, get: S, do: A } = WB.store;
  const { esc, btn, icon, c } = U;

  const THIS_YEAR = new Date().getFullYear();

  /* ---------- repeatable list editor (history, portfolio, certificates) ---------- */
  const LISTS = {
    workHistory: { title: 'Past work', add: 'Add job', fields: [['role', 'Job'], ['company', 'Company'], ['period', 'When, e.g. 2022 – 2025'], ['summary', 'What you did', true]] },
    certifications: { title: 'Licenses & certificates', add: 'Add license', fields: [['name', 'Name'], ['issuer', 'Given by'], ['year', 'Year']] },
    portfolio: { title: 'Projects', add: 'Add project', fields: [['title', 'Project'], ['category', 'Trade'], ['description', 'Short description', true]] }
  };

  function listRow(key, item) {
    return `<div class="rounded-xl border border-slate-200 p-3" data-row><div class="grid sm:grid-cols-2 gap-2">
      ${LISTS[key].fields.map(([f, label, wide]) => `<input class="${c.input} ${wide ? 'sm:col-span-2' : ''}" data-k="${f}" value="${esc(item[f] || '')}" placeholder="${esc(label)}" aria-label="${esc(label)}" maxlength="${wide ? 240 : 80}">`).join('')}
    </div><button type="button" data-row-remove class="mt-2 inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline">${icon('trash-2', 'w-3.5 h-3.5')}Remove</button></div>`;
  }
  const listEditor = (key, items) => `<section class="rounded-xl border border-slate-200 p-4" data-list="${key}" data-field="${key}">
    <div class="flex items-center justify-between gap-2 mb-3"><h2 class="font-semibold">${LISTS[key].title}</h2><button type="button" data-row-add="${key}" class="${U.BTN.base} ${U.BTN.secondary} ${U.BTN.sm}">${icon('plus')}<span>${LISTS[key].add}</span></button></div>
    <div class="space-y-2" data-rows>${items.map((x) => listRow(key, x)).join('')}</div>
    <p class="text-sm text-slate-500 ${items.length ? 'hidden' : ''}" data-none>None yet</p>
    <p class="mt-1 text-xs font-medium text-red-600 hidden" data-error="${key}" role="alert"></p>
  </section>`;

  function readList(form, key) {
    return [...form.querySelectorAll(`[data-list="${key}"] [data-row]`)].map((row) => {
      const o = {};
      row.querySelectorAll('[data-k]').forEach((el) => { o[el.dataset.k] = el.value.trim(); });
      return o;
    }).filter((o) => Object.values(o).some(Boolean));
  }

  const saveBar = () => `<div class="sticky bottom-16 md:bottom-0 z-10 -mx-4 sm:mx-0 px-4 sm:px-5 py-3 bg-white border-t sm:border border-slate-200 sm:rounded-xl flex flex-col sm:flex-row sm:items-center gap-2 shadow-[0_-4px_12px_rgba(16,27,54,0.05)]">
    <p class="flex-1 text-sm text-slate-500" data-dirty role="status"></p>
    <div class="flex gap-2">${btn('Discard', { variant: 'ghost', data: { discard: '1' }, cls: 'flex-1 sm:flex-none' })}${btn('Save Profile', { variant: 'primary', type: 'submit', icon: 'check', cls: 'flex-1 sm:flex-none' })}</div>
  </div>`;

  function wireProfile(form, onSubmit) {
    U.initTagPickers(form);
    const dirty = () => { form.querySelector('[data-dirty]').textContent = 'Unsaved changes'; };
    form.addEventListener('input', dirty);
    form.addEventListener('change', dirty);
    form.addEventListener('click', (e) => {
      const add = e.target.closest('[data-row-add]');
      const remove = e.target.closest('[data-row-remove]');
      if (add) {
        const box = form.querySelector(`[data-list="${add.dataset.rowAdd}"]`);
        box.querySelector('[data-rows]').insertAdjacentHTML('beforeend', listRow(add.dataset.rowAdd, {}));
        box.querySelector('[data-none]').classList.add('hidden');
        U.icons(); dirty();
        box.querySelector('[data-row]:last-child input').focus();
      } else if (remove) {
        const box = remove.closest('[data-list]');
        remove.closest('[data-row]').remove();
        box.querySelector('[data-none]').classList.toggle('hidden', !!box.querySelector('[data-row]'));
        dirty();
      } else if (e.target.closest('[data-discard]')) { WB.refresh();  }
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); onSubmit(U.formData(form)); });
  }

  const group = (title, body) => `<section class="${c.card} p-4 sm:p-5"><h2 class="font-semibold mb-4">${title}</h2><div class="grid sm:grid-cols-2 gap-4">${body}</div></section>`;

  /* ================= Worker profile ================= */
  WB.page('worker/profile', () => {
    const w = S.me();
    const done = S.profileCompletion(w);
    const html = `
      ${U.pageHeader('My Profile', '', btn('Preview', { icon: 'eye', action: 'preview-worker' }))}
      <div class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <form id="profile-form" novalidate class="space-y-5 min-w-0">
          ${group('About you', `
            ${U.field('name', 'Full name', U.input('name', w.name, { maxlength: 60 }), { required: true })}
            ${U.field('title', 'Your trade', U.input('title', w.title, { maxlength: 70, placeholder: 'e.g. Electrician' }), { required: true })}
            ${U.field('location', 'City', U.select('location', K.LOCATIONS, w.location), { required: true })}
            ${U.field('availability', 'Free to work?', U.select('availability', K.AVAILABILITY, w.availability), { required: true })}
            ${U.field('skills', 'Skills', U.tagPicker('skills', w.skills, K.SKILLS), { required: true, cls: 'sm:col-span-2' })}
            ${U.field('bio', 'A few words about you', U.textarea('bio', w.bio, { rows: 3, maxlength: 800 }), { optional: true, cls: 'sm:col-span-2' })}`)}
          ${group('Pay & experience', `
            ${U.field('hourlyRate', 'Per hour (₹)', U.input('hourlyRate', w.hourlyRate, { type: 'number', min: 1, step: 'any' }), { required: true })}
            ${U.field('dailyRate', 'Per day (₹)', U.input('dailyRate', w.dailyRate, { type: 'number', min: 1, step: 'any' }), { required: true })}
            ${U.field('experienceYears', 'Years of experience', U.input('experienceYears', w.experienceYears, { type: 'number', min: 0, max: 60 }), { required: true })}
            ${U.field('experienceLevel', 'Level', U.select('experienceLevel', K.EXPERIENCE, w.experienceLevel))}`)}
          ${U.more('Past work, licenses and projects (optional)', `<div class="space-y-3">${listEditor('workHistory', w.workHistory)}${listEditor('certifications', w.certifications)}${listEditor('portfolio', w.portfolio)}</div>`, { cls: 'bg-white', icon: 'briefcase' })}
          ${saveBar()}
        </form>
        <aside class="space-y-5 order-first xl:order-none">
          <div class="${c.card} p-5 text-center"><div class="flex justify-center">${U.avatar(w, 'xl')}</div><div class="mt-3 font-semibold">${esc(w.name)}</div><div class="text-sm text-slate-500">${esc(w.title)}</div><div class="mt-3 flex flex-wrap justify-center gap-3 items-center">${U.stars(w.rating, w.reviewCount)}${U.verified(w.verified)}</div><div class="mt-3">${U.badge(w.availability)}</div></div>
          ${U.section('Profile', `<div class="text-2xl font-semibold mb-2">${done.percent}% <span class="text-sm font-medium text-slate-500">complete</span></div>${U.meter(done.percent, 'Profile completion')}${done.missing.length ? `<ul class="mt-3 space-y-1.5">${done.missing.map((m) => `<li class="flex items-center gap-2 text-sm text-slate-600">${icon('circle', 'w-3.5 h-3.5 text-slate-400')}${esc(m)}</li>`).join('')}</ul>` : ''}`)}
        </aside>
      </div>`;
    return {
      title: 'My Profile', nav: 'profile', keepForm: true, html,
      mount(root) {
        const form = root.querySelector('#profile-form');
        wireProfile(form, (v) => {
          const lists = { workHistory: readList(form, 'workHistory'), portfolio: readList(form, 'portfolio'), certifications: readList(form, 'certifications') };
          const e = {};
          if (v.name.length < 2) e.name = 'Enter your full name.';
          if (!v.title) e.title = 'Enter your trade.';
          if (!v.skills.length) e.skills = 'Add at least one skill.';
          if (v.experienceYears === '' || Number(v.experienceYears) < 0 || Number(v.experienceYears) > 60) e.experienceYears = 'Enter years of experience between 0 and 60.';
          if (!(Number(v.hourlyRate) > 0)) e.hourlyRate = 'Enter an hourly rate greater than 0.';
          if (!(Number(v.dailyRate) > 0)) e.dailyRate = 'Enter a daily rate greater than 0.';
          if (lists.workHistory.some((x) => !x.role || !x.company)) e.workHistory = 'Each past job needs a job name and a company.';
          if (lists.portfolio.some((x) => !x.title)) e.portfolio = 'Each project needs a title.';
          if (lists.certifications.some((x) => !x.name)) e.certifications = 'Each license needs a name.';
          else if (lists.certifications.some((x) => x.year && !(/^\d{4}$/.test(x.year) && Number(x.year) <= THIS_YEAR))) e.certifications = `Use a four-digit year up to ${THIS_YEAR}.`;
          if (!U.showErrors(form, e)) return;
          A.updateWorker(w.id, Object.assign({ preferredPayment: w.preferredPayment }, v, lists, { experienceYears: Number(v.experienceYears), hourlyRate: Number(v.hourlyRate), dailyRate: Number(v.dailyRate) }));
          WB.refresh();
          U.toast('Profile saved');
        });
      }
    };
  });

  WB.action('preview-worker', () => {
    const w = S.me();
    U.modal({ title: w.name, subtitle: `${w.title} · ${w.location}`, size: 'lg', body: `<div class="space-y-4">${WB.workerSections(w)}</div>`, footer: btn('Close', { variant: 'primary', data: { close: '1' } }) });
  });

  /* ================= Contractor profile ================= */
  let pendingLogo = null;
  WB.page('contractor/profile', () => {
    const f = S.me();
    pendingLogo = f.logo;
    const html = `
      ${U.pageHeader('Company Profile', '', btn('Preview', { icon: 'eye', action: 'preview-firm' }))}
      <form id="profile-form" novalidate class="space-y-5 max-w-3xl">
        <section class="${c.card} p-4 sm:p-5"><div class="flex items-center justify-between gap-3 mb-4"><h2 class="font-semibold">Logo</h2>${U.badge(f.verification)}</div>
          <div class="flex flex-col sm:flex-row sm:items-center gap-4"><div id="logo-preview">${U.avatar(f, 'xl')}</div>
            <div data-field="logo"><div class="flex flex-wrap gap-2"><label class="${U.BTN.base} ${U.BTN.secondary} ${U.BTN.md} cursor-pointer focus-within:ring-2 focus-within:ring-brand-500">${icon('upload')}<span>Upload logo</span><input type="file" id="f-logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" class="sr-only"></label>${btn('Remove', { variant: 'ghost', data: { 'logo-remove': '1' } })}</div><p class="mt-1.5 text-xs text-slate-500">Up to 2 MB</p><p class="mt-1 text-xs font-medium text-red-600 hidden" data-error="logo" role="alert"></p></div>
          </div></section>
        ${group('Company details', `
          ${U.field('company', 'Company name', U.input('company', f.company, { maxlength: 60 }), { required: true })}
          ${U.field('contactName', 'Contact person', U.input('contactName', f.contactName, { maxlength: 60 }), { required: true })}
          ${U.field('industry', 'Trade', U.select('industry', K.CATEGORIES, f.industry), { required: true })}
          ${U.field('location', 'City', U.select('location', K.LOCATIONS, f.location), { required: true })}
          ${U.field('size', 'Company size', U.select('size', K.COMPANY_SIZES, f.size))}
          ${U.field('website', 'Website', U.input('website', f.website, { type: 'url', placeholder: 'https://', maxlength: 120 }), { optional: true })}
          ${U.field('description', 'Short description', U.textarea('description', f.description, { rows: 2, maxlength: 200 }), { required: true, cls: 'sm:col-span-2' })}
          ${U.field('overview', 'More about the company', U.textarea('overview', f.overview, { rows: 3, maxlength: 800 }), { optional: true, cls: 'sm:col-span-2' })}`)}
        ${saveBar()}
      </form>`;
    return {
      title: 'Company Profile', nav: 'profile', keepForm: true, html,
      mount(root) {
        const form = root.querySelector('#profile-form');
        const preview = root.querySelector('#logo-preview');
        const paintLogo = () => { preview.innerHTML = U.avatar(Object.assign({}, S.me(), { logo: pendingLogo }), 'xl'); form.querySelector('[data-dirty]').textContent = 'Unsaved changes'; };
        const logoError = (message) => U.showErrors(form, { logo: message });
        root.querySelector('#f-logo').addEventListener('change', (e) => {
          const file = e.target.files[0];
          if (!file) return;
          if (!/^image\//.test(file.type)) return void logoError('Choose an image file.');
          if (file.size > 2 * 1024 * 1024) return void logoError('The image is larger than 2 MB.');
          const reader = new FileReader();
          reader.onload = () => {
            const img = new Image();
            img.onload = () => {
              // Downscale to a small square so it fits comfortably in browser storage.
              const canvas = document.createElement('canvas'); canvas.width = canvas.height = 160;
              const ctx = canvas.getContext('2d');
              const w = img.width || 160; const h = img.height || 160;
              const scale = Math.max(160 / w, 160 / h);
              ctx.drawImage(img, (160 - w * scale) / 2, (160 - h * scale) / 2, w * scale, h * scale);
              pendingLogo = canvas.toDataURL('image/png');
              paintLogo();
            };
            img.onerror = () => logoError('That image could not be read.');
            img.src = reader.result;
          };
          reader.readAsDataURL(file);
        });
        form.querySelector('[data-logo-remove]').addEventListener('click', () => { pendingLogo = ''; paintLogo(); });
        wireProfile(form, (v) => {
          const e = {};
          if (v.company.length < 2) e.company = 'Enter your company name.';
          if (!v.contactName) e.contactName = 'Enter a contact person.';
          if (v.website && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(v.website)) e.website = 'Enter a full address starting with http:// or https://';
          if (v.description.length < 5) e.description = 'Write one line about your company.';
          if (!U.showErrors(form, e)) return;
          A.updateContractor(f.id, Object.assign({}, v, { logo: pendingLogo }));
          WB.refresh();
          U.toast('Profile saved');
        });
      }
    };
  });

  WB.action('preview-firm', () => {
    const f = S.me();
    const m = U.modal({ title: f.company, subtitle: `${f.industry} · ${f.location} · ${f.size}`, size: 'lg', body: `<div class="flex flex-wrap items-center gap-3 mb-4">${U.avatar(f, 'lg')}${U.stars(f.rating, f.reviewCount)}${U.badge(f.verification)}</div><p class="text-sm text-slate-700 mb-4">${esc(f.description)}</p><div class="space-y-4">${WB.firmSections(f)}</div>`, footer: btn('Close', { variant: 'primary', data: { close: '1' } }) });
    return m;
  });

  /* ================= Notifications ================= */
  WB.noteRow = (n, compact) => `<li class="flex items-start gap-1 ${n.read ? '' : 'bg-brand-50/60'}">
    <button type="button" data-action="open-note" data-id="${n.id}" class="flex-1 min-w-0 flex gap-3 text-left px-4 py-3 hover:bg-slate-50">
      <span class="w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${n.read ? 'bg-slate-100 text-slate-500' : 'bg-brand-100 text-brand-700'}">${icon(WB.noteIcon(n.type))}</span>
      <span class="min-w-0"><span class="flex items-center gap-2"><span class="text-sm ${n.read ? 'font-medium' : 'font-semibold'}">${esc(n.title)}</span>${n.read ? '' : '<span class="text-[10px] font-semibold uppercase text-brand-700">New</span>'}</span><span class="block text-sm text-slate-600 ${compact ? 'wb-clamp-2' : ''}">${esc(n.body)}</span><span class="block text-xs text-slate-400 mt-0.5">${U.ago(n.createdAt)}</span></span>
    </button>
    ${compact ? '' : U.iconBtn(n.read ? 'mail' : 'mail-open', n.read ? 'Mark as unread' : 'Mark as read', { action: 'toggle-note', id: n.id, cls: 'mt-2 mr-2' })}
  </li>`;

  function notificationsPage(role, query) {
    const all = S.notificationsFor(role, S.me().id);
    const unread = all.filter((n) => !n.read);
    const tab = query.tab === 'Unread' ? 'Unread' : 'All';
    const list = tab === 'Unread' ? unread : all;
    const p = role === 'worker' ? 'worker' : 'contractor';
    return {
      title: 'Notifications', nav: 'notifications',
      html: `<div class="max-w-3xl mx-auto">
        ${U.pageHeader('Notifications', '', btn('Mark all as read', { icon: 'check-check', action: 'read-all', disabled: !unread.length }))}
        ${U.tabs([{ key: 'All', count: all.length }, { key: 'Unread', count: unread.length }], tab, `#/${p}/notifications`)}
        ${list.length ? `<ul class="${c.card} divide-y divide-slate-100 overflow-hidden" data-stagger>${list.map((n) => WB.noteRow(n)).join('')}</ul>` : U.emptyCard('bell-off', tab === 'Unread' ? 'All caught up' : 'No notifications yet')}
      </div>`
    };
  }
  WB.page('worker/notifications', (p, q) => notificationsPage('worker', q));
  WB.page('contractor/notifications', (p, q) => notificationsPage('contractor', q));

  WB.action('open-note', (el) => { const n = A.readNotification(el.dataset.id); if (n) WB.nav(n.link); });
  WB.action('toggle-note', (el) => { A.toggleNotification(el.dataset.id); WB.refresh(); });
  WB.action('read-all', () => { A.readAllNotifications(state.session.role, state.session.userId); WB.refresh(); });

  /* ================= Settings ================= */
  function settingsPage(role) {
    const me = S.me();
    const pref = state.settings[role];
    const p = role === 'worker' ? 'worker' : 'contractor';
    const toggle = (name, title) => `<label class="flex items-center justify-between gap-4 py-3 cursor-pointer"><span class="text-sm font-medium">${title}</span>
      <span class="relative inline-flex shrink-0"><input type="checkbox" role="switch" name="${name}" class="peer sr-only" ${pref[name] !== false ? 'checked' : ''}><span class="w-11 h-6 rounded-full bg-slate-300 peer-checked:bg-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-brand-500 transition-colors"></span><span class="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5"></span></span></label>`;
    return {
      title: 'Settings', nav: 'settings',
      html: `<div class="max-w-2xl mx-auto space-y-5">
        ${U.pageHeader('Settings')}
        ${U.section('Account', `<div class="flex items-center gap-3">${U.avatar(me, 'lg')}<div class="min-w-0"><div class="font-semibold">${esc(me.name || me.contactName)}</div><div class="text-sm text-slate-500">${role === 'worker' ? 'Worker' : esc(me.company)}</div></div></div><div class="mt-4 flex flex-col sm:flex-row gap-2">${btn('Edit Profile', { href: `#/${p}/profile`, icon: 'pencil' })}${btn(role === 'worker' ? 'Switch to Contractor' : 'Switch to Worker', { icon: 'repeat', action: 'switch-role' })}${btn('Sign Out', { variant: 'ghost', icon: 'log-out', action: 'sign-out' })}</div>`)}
        ${U.section('Language / भाषा', WB.i18n.switcher({ large: true }))}
        ${U.section('Notifications', `<form id="prefs" class="divide-y divide-slate-100">${toggle('messages', 'New messages')}${toggle('updates', 'Job updates')}</form>`, { bodyCls: 'px-4 sm:px-5 pb-2' })}
        <section class="${c.card} p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"><h2 class="text-base font-semibold">Reset data</h2>${btn('Reset', { variant: 'dangerOutline', icon: 'rotate-ccw', action: 'reset-data' })}</section>
      </div>`,
      mount(root) {
        root.querySelector('#prefs').addEventListener('change', (e) => { A.updateSettings(role, { [e.target.name]: e.target.checked }); U.toast('Saved'); });
      }
    };
  }
  WB.page('worker/settings', () => settingsPage('worker'));
  WB.page('contractor/settings', () => settingsPage('contractor'));

  WB.action('reset-data', () => {
    U.confirm({
      title: 'Reset all data?', message: 'Your changes will be lost.', confirmLabel: 'Reset Data', danger: true,
      onConfirm: () => { A.reset(); WB.resetJobFilters(); WB.resetWorkerFilters(); WB.resetFirmFilters(); WB.resetWizard(); WB.nav(`#/${state.session.role === 'contractor' ? 'contractor' : 'worker'}/dashboard`); U.toast('Data reset'); }
    });
  });

  /* ================= Help ================= */
  function helpPage() {
    const w = state.session.role !== 'contractor';
    const steps = w
      ? [['search', 'Find a job', 'Search or tap your trade.'], ['send', 'Apply', 'Send your price and start date.'], ['file-signature', 'Accept the offer', 'The company sends the pay and dates.'], ['hard-hat', 'Do the work', 'Tap “Mark as Done” after each step.'], ['badge-check', 'Get approved', 'The company checks and approves.']]
      : [['plus-circle', 'Post a job', 'Three short steps.'], ['users', 'Pick a worker', 'See who applied, or invite someone.'], ['file-signature', 'Send an offer', 'Pay and dates. The worker accepts.'], ['clipboard-check', 'Check the work', 'Approve it or ask for a fix.'], ['badge-check', 'Finish the job', 'When every step is approved.']];
    const faq = [
      ['How do I talk to someone?', w ? 'Apply to a job, or answer an invitation. Then use Messages.' : 'Open a worker and tap Message, or invite them to a job.'],
      ['What if something needs to change?', 'Use “Ask for Changes” on an offer, or “Ask to Change Plan” while working.'],
      ['Is this a legal contract?', 'No. WorkBridge does not take or send any payment.']
    ];
    return {
      title: 'Help', nav: 'help',
      html: `<div class="max-w-2xl mx-auto space-y-5">
        ${U.pageHeader('Help')}
        ${U.section('How it works', `<ol class="space-y-1" data-stagger>${steps.map(([ic, title, text], i) => `<li class="flex items-center gap-4 py-2"><span class="relative w-12 h-12 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">${icon(ic, 'w-6 h-6')}<span class="absolute -top-1.5 -left-1.5 w-6 h-6 rounded-full bg-brand-600 text-white text-xs font-semibold flex items-center justify-center">${i + 1}</span></span><span><span class="block font-semibold">${title}</span><span class="block text-sm text-slate-500">${text}</span></span></li>`).join('')}</ol>`)}
        <div class="${c.card} divide-y divide-slate-100">${faq.map(([q, a2]) => `<details class="group px-4 sm:px-5"><summary class="flex items-center justify-between gap-3 py-4 cursor-pointer list-none text-sm font-medium">${q}<span class="text-slate-400 group-open:rotate-180 transition-transform">${icon('chevron-down')}</span></summary><p class="pb-4 text-sm text-slate-600">${a2}</p></details>`).join('')}</div>
      </div>`
    };
  }
  WB.page('worker/help', helpPage);
  WB.page('contractor/help', helpPage);

  /* ================= Global search ================= */
  function searchPage(role, query) {
    const me = S.me();
    const q = (query.q || '').trim();
    const w = role === 'worker';
    const p = w ? 'worker' : 'contractor';
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hit = (...parts) => { const t = parts.join(' ').toLowerCase(); return words.every((x) => t.includes(x)); };
    const groups = [];
    if (words.length) {
      const jobs = (w ? S.publicJobs() : S.jobsOf(me.id)).filter((j) => hit(j.title, j.description, j.skills.join(' '), j.location, j.category, S.contractor(j.contractorId).company));
      groups.push([w ? 'Jobs' : 'My job posts', jobs.map((j) => ({ href: `#/${p}/jobs/${j.id}`, icon: 'briefcase', title: j.title, sub: `${S.contractor(j.contractorId).company} · ${j.location}`, status: w ? null : j.status })), w ? 'jobs' : null]);
      if (w) groups.push(['Contractors', state.contractors.filter((f) => hit(f.company, f.industry, f.location, f.description)).map((f) => ({ href: `#/worker/contractors/${f.id}`, icon: 'building-2', title: f.company, sub: `${f.industry} · ${f.location}` })), null]);
      else groups.push(['Workers', state.workers.filter((x) => hit(x.name, x.title, x.skills.join(' '), x.location)).map((x) => ({ href: `#/contractor/workers/${x.id}`, icon: 'user', title: x.name, sub: `${x.title} · ${x.location}` })), 'workers']);
      if (w) groups.push(['Applications', state.applications.filter((a) => a.workerId === me.id && hit(S.job(a.jobId).title, S.contractor(a.contractorId).company, a.status)).map((a) => ({ href: `#/worker/applications/${a.id}`, icon: 'file-text', title: S.job(a.jobId).title, sub: S.contractor(a.contractorId).company, status: a.status })), null]);
      groups.push(['Contracts', S.contractsFor(role, me.id).filter((k) => hit(k.title, S.worker(k.workerId).name, S.contractor(k.contractorId).company, k.status)).map((k) => ({ href: `#/${p}/contracts/${k.id}`, icon: 'file-check-2', title: k.title, sub: w ? S.contractor(k.contractorId).company : S.worker(k.workerId).name, status: k.status })), null]);
      groups.push(['Conversations', S.conversationsFor(role, me.id).filter((v) => hit(S.job(v.jobId).title, S.partyName(w ? 'contractor' : 'worker', w ? v.contractorId : v.workerId), S.messagesFor(v.id).map((m) => m.text).join(' '))).map((v) => ({ href: `#/${p}/messages/${v.id}`, icon: 'message-circle', title: S.partyName(w ? 'contractor' : 'worker', w ? v.contractorId : v.workerId), sub: S.job(v.jobId).title })), null]);
    }
    const found = groups.reduce((n, g) => n + g[1].length, 0);
    return {
      title: 'Search', nav: 'search',
      html: `<div class="max-w-3xl mx-auto">
        ${U.pageHeader('Search')}
        <form id="page-search" role="search" class="flex gap-2 mb-5"><input type="search" name="q" value="${esc(q)}" class="${c.input} !min-h-[44px]" placeholder="Search" aria-label="Search WorkBridge" autocomplete="off">${btn('Search', { variant: 'primary', type: 'submit', icon: 'search', cls: '!min-h-[44px]' })}</form>
        ${!q ? U.emptyCard('search', 'Search jobs, people and messages')
    : !found ? U.emptyCard('search-x', `No results for “${q}”`, '', btn(w ? 'Browse all jobs' : 'Browse all workers', { variant: 'primary', href: w ? '#/worker/jobs' : '#/contractor/workers' }))
      : `<div class="space-y-5" data-stagger>${groups.filter((g) => g[1].length).map(([title, items, all]) => U.section(`${title} (${items.length})`, `<ul class="divide-y divide-slate-100">${items.slice(0, 5).map((r) => `<li><a href="${r.href}" class="flex items-center gap-3 py-3 group"><span class="text-slate-400">${icon(r.icon)}</span><span class="flex-1 min-w-0"><span class="block text-sm font-medium group-hover:text-brand-700 truncate">${esc(r.title)}</span><span class="block text-xs text-slate-500 truncate">${esc(r.sub)}</span></span>${r.status ? U.badge(r.status) : icon('chevron-right', 'w-4 h-4 text-slate-300')}</a></li>`).join('')}</ul>`, { bodyCls: 'px-4 sm:px-5 pb-2', action: all && items.length > 0 ? `<button type="button" class="${c.link}" data-action="search-all" data-id="${all}" data-q="${esc(q)}">Open in ${all === 'jobs' ? 'Find Jobs' : 'Find Workers'}</button>` : '' })).join('')}</div>`}
      </div>`,
      mount(root) {
        root.querySelector('#page-search').addEventListener('submit', (e) => { e.preventDefault(); WB.nav(`#/${p}/search?q=${encodeURIComponent(e.target.elements.q.value.trim())}`); });
      }
    };
  }
  WB.page('worker/search', (p, q) => searchPage('worker', q));
  WB.page('contractor/search', (p, q) => searchPage('contractor', q));
  WB.action('search-all', (el) => {
    if (el.dataset.id === 'jobs') { WB.resetJobFilters(el.dataset.q); WB.nav('#/worker/jobs'); }
    else { WB.resetWorkerFilters(el.dataset.q); WB.nav('#/contractor/workers'); }
  });
})();
