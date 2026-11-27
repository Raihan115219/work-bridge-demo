/* Messaging. One shared conversation dataset, viewed from either side.
   Layout: inbox, chat and an optional details panel. */
(function () {
  const WB = window.WB;
  const U = WB.ui;
  const { state, get: S, do: A } = WB.store;
  const { esc, btn, icon, c } = U;

  let search = '';
  let panel = null; // null until the user opens or closes it
  let panelToggled = false;
  const drafts = {};
  const seen = {};

  const side = () => state.session.role;
  const prefix = () => (side() === 'worker' ? 'worker' : 'contractor');
  const otherOf = (v) => (side() === 'worker' ? S.contractor(v.contractorId) : S.worker(v.workerId));
  const nameOf = (e) => e.company || e.name;
  const roomForPanel = () => window.matchMedia('(min-width: 1280px)').matches;
  const panelOpen = () => roomForPanel() && (panel === null ? window.matchMedia('(min-width: 1536px)').matches : panel);

  const dayLabel = (iso) => {
    const d = new Date(iso); const t = new Date();
    if (d.toDateString() === t.toDateString()) return 'Today';
    t.setDate(t.getDate() - 1);
    return d.toDateString() === t.toDateString() ? 'Yesterday' : U.date(iso);
  };
  const stamp = (iso) => {
    const label = dayLabel(iso);
    return label === 'Today' ? U.time(iso) : label;
  };

  /* Everything linked to a conversation, from the current viewer's side. */
  function links(v) {
    const job = S.job(v.jobId);
    const app = v.applicationId ? S.application(v.applicationId) : S.applicationOf(v.workerId, v.jobId);
    let contract = S.contractFor(v.workerId, v.jobId) || (v.contractId && S.contract(v.contractId)) || null;
    if (contract && contract.status === 'Draft' && side() === 'worker') contract = null;
    const invite = v.invitationId ? S.invitation(v.invitationId) : null;
    return { job, app, contract, invite };
  }

  /* The single most useful next step for this conversation. */
  function primaryAction(v, o) {
    const { job, app, contract } = links(v);
    if (side() === 'worker') {
      if (contract) return btn(contract.status === 'Offer Sent' ? 'View Offer' : 'View Work', Object.assign({ variant: contract.status === 'Offer Sent' ? 'soft' : 'secondary', href: `#/worker/contracts/${contract.id}` }, o));
      if (app) return btn('View Application', Object.assign({ href: `#/worker/applications/${app.id}` }, o));
      return job.status === 'Active' ? btn('Apply', Object.assign({ variant: 'soft', action: 'apply', id: job.id }, o)) : '';
    }
    return app && app.status === 'Declined' ? '' : WB.offerButton(v.workerId, v.jobId, Object.assign({ variant: 'soft' }, o));
  }

  /* ---------- inbox ---------- */
  function listHtml(selectedId) {
    const me = S.me();
    const q = search.trim().toLowerCase();
    const all = S.conversationsFor(side(), me.id);
    const list = all.filter((v) => !q || [nameOf(otherOf(v)), S.job(v.jobId).title, S.messagesFor(v.id).map((m) => m.text).join(' ')].join(' ').toLowerCase().includes(q));
    if (!list.length) return U.empty('message-circle', q ? 'No matches' : 'No conversations yet', '', q ? '' : btn(side() === 'worker' ? 'Find Jobs' : 'Find Workers', { size: 'sm', variant: 'primary', href: side() === 'worker' ? '#/worker/jobs' : '#/contractor/workers' }));
    // The job is only spelled out when one person has several conversations.
    const repeats = (v) => all.filter((x) => (side() === 'worker' ? x.contractorId === v.contractorId : x.workerId === v.workerId)).length > 1;
    return `<ul class="px-2 pb-2 space-y-0.5">${list.map((v) => {
      const o = otherOf(v); const m = S.lastMessage(v.id); const unread = v.unread[side()]; const on = v.id === selectedId;
      const preview = m ? `${m.senderRole === side() ? 'You: ' : ''}${m.text}` : 'No messages yet';
      return `<li><a href="#/${prefix()}/messages/${v.id}" ${on ? 'aria-current="true"' : ''} class="flex items-center gap-3 rounded-xl px-3 py-3 transition-colors ${on ? 'bg-brand-50' : 'hover:bg-slate-50'}">
        ${U.avatar(o, 'md')}
        <span class="min-w-0 flex-1">
          <span class="flex items-baseline justify-between gap-2"><span class="text-sm truncate ${unread ? 'font-semibold' : 'font-medium'}">${esc(nameOf(o))}</span><span class="text-[11px] shrink-0 ${unread ? 'font-medium text-brand-700' : 'text-slate-400'}">${stamp(S.lastActivity(v))}</span></span>
          <span class="flex items-center gap-2 mt-1"><span class="text-[13px] truncate flex-1 ${unread ? 'text-ink font-medium' : 'text-slate-500'}">${repeats(v) ? `<span class="text-brand-700">${esc(S.job(v.jobId).category)} · </span>` : ''}${esc(preview)}</span>${unread ? `<span class="min-w-[18px] h-[18px] px-1 rounded-full bg-brand-600 text-white text-[10px] font-semibold flex items-center justify-center">${unread}<span class="sr-only"> unread</span></span>` : ''}</span>
        </span>
      </a></li>`;
    }).join('')}</ul>`;
  }

  /* ---------- chat ---------- */
  const sameGroup = (a, b) => !!a && !!b && a.senderRole === b.senderRole && a.senderRole !== 'system' && Math.abs(new Date(b.at) - new Date(a.at)) < 300000 && new Date(a.at).toDateString() === new Date(b.at).toDateString();

  function thread(v) {
    const msgs = S.messagesFor(v.id);
    if (!msgs.length) return U.empty('message-square-plus', 'Say hello');
    const known = seen[v.id];
    seen[v.id] = msgs.length;
    let day = '';
    return msgs.map((m, i) => {
      const fresh = known !== undefined && i >= known ? 'wb-bubble' : '';
      const label = dayLabel(m.at);
      const sep = label !== day ? `<div class="text-center text-xs font-medium text-slate-400 pt-5 pb-1">${label}</div>` : '';
      day = label;
      if (m.senderRole === 'system') return `${sep}<p class="text-center text-xs text-slate-500 pt-3 px-6 ${fresh}">${esc(m.text)}</p>`;
      const mine = m.senderRole === side();
      const first = !sameGroup(msgs[i - 1], m);
      const last = !sameGroup(m, msgs[i + 1]);
      return `${sep}<div class="flex flex-col ${mine ? 'items-end' : 'items-start'} ${first ? 'pt-3' : 'pt-1'} ${fresh}">
        <div class="max-w-[82%] sm:max-w-[68%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line break-words ${mine ? `bg-brand-600 text-white ${last ? 'rounded-br-md' : ''}` : `bg-slate-100 text-ink ${last ? 'rounded-bl-md' : ''}`}"><span class="sr-only">${mine ? 'You' : esc(nameOf(otherOf(v)))}: </span>${esc(m.text)}</div>
        ${last ? `<div class="mt-1 px-1 text-[11px] text-slate-400">${U.time(m.at)}</div>` : ''}
      </div>`;
    }).join('');
  }

  /* ---------- details ---------- */
  function details(v) {
    const { job, app, contract, invite } = links(v);
    const o = otherOf(v);
    const isW = side() === 'worker';
    const profile = `#/${isW ? `worker/contractors/${o.id}` : `contractor/workers/${o.id}${app ? `?app=${app.id}` : ''}`}`;
    const row = (label, value) => `<div class="flex items-center justify-between gap-3 py-3"><dt class="text-sm text-slate-500">${label}</dt><dd class="text-sm font-medium text-right">${value}</dd></div>`;
    const canShortlist = !isW && app && ['Submitted', 'Under Review'].includes(app.status);
    return `
      <div class="flex flex-col items-center text-center pb-5 border-b border-slate-100">
        ${U.avatar(o, 'xl')}
        <div class="mt-3 font-semibold">${esc(nameOf(o))}</div>
        <div class="text-sm text-slate-500">${esc(isW ? o.industry : o.title)}</div>
        <div class="mt-2">${U.stars(o.rating, o.reviewCount)}</div>
        <a href="${profile}" class="${c.link} mt-3">View profile</a>
      </div>
      <div class="py-4 border-b border-slate-100">
        <a href="#/${prefix()}/jobs/${job.id}" class="block text-sm font-semibold hover:text-brand-700">${esc(job.title)}</a>
        <div class="mt-1 text-sm text-slate-500">${U.payRange(job)}</div>
      </div>
      <dl class="divide-y divide-slate-100">
        ${app ? row('Proposed', U.rate(app.proposedRate, app.rateType)) : invite ? row('Invited at', U.rate(invite.rate, job.paymentType)) : ''}
        ${app ? row('Application', U.badge(app.status)) : invite ? row('Invitation', U.badge(invite.status)) : ''}
        ${contract ? row('Contract', U.badge(contract.status)) : ''}
        ${row('Starts', U.date(job.startDate))}
      </dl>
      <div class="pt-4 flex flex-col gap-2">
        ${primaryAction(v, {})}
        ${canShortlist ? btn('Shortlist', { icon: 'star', action: 'shortlist', id: app.id }) : ''}
      </div>`;
  }

  /* ---------- page ---------- */
  function render(role, id) {
    const me = S.me();
    const all = S.conversationsFor(role, me.id);
    let v = null;
    if (id) {
      v = S.conversation(id);
      if (!v || (role === 'worker' ? v.workerId : v.contractorId) !== me.id) return WB.notFound('That conversation was not found.', `#/${prefix()}/messages`, 'Back to Messages');
    } else if (window.matchMedia('(min-width: 768px)').matches) v = all[0] || null;
    if (v) A.markConversationRead(v.id, role);
    const o = v && otherOf(v);
    const status = v && S.conversationStatus(v);
    const open = v && panelOpen();
    const slide = panelToggled ? 'wb-panel' : '';
    panelToggled = false;
    const headBtn = 'inline-flex items-center justify-center w-10 h-10 rounded-full text-slate-500 hover:bg-slate-100 hover:text-ink transition-colors';
    const html = `
      <div class="flex h-[calc(100dvh-128px)] md:h-[calc(100dvh-64px)] min-h-[360px] bg-white">
        <section class="${id ? 'hidden md:flex' : 'flex'} flex-col w-full md:w-[288px] lg:w-[320px] shrink-0 md:border-r border-slate-200 min-w-0" aria-label="Conversation list">
          <div class="p-4 pb-3"><div class="relative"><span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon('search')}</span><input type="search" id="convo-search" value="${esc(search)}" class="block w-full rounded-full bg-slate-100 border border-transparent pl-10 pr-4 min-h-[40px] text-sm placeholder:text-slate-400 focus:bg-white focus:border-brand-500" placeholder="Search" aria-label="Search conversations" autocomplete="off"></div></div>
          <div class="flex-1 overflow-y-auto wb-scroll" id="convo-list">${listHtml(v && v.id)}</div>
        </section>
        ${v ? `
        <section class="${id ? 'flex' : 'hidden md:flex'} flex-col flex-1 min-w-0" aria-label="Messages">
          <header class="flex items-center gap-3 h-[68px] shrink-0 px-3 sm:px-5 border-b border-slate-200">
            <a href="#/${prefix()}/messages" class="md:hidden ${headBtn} -ml-1" aria-label="Back to conversations">${icon('arrow-left', 'w-5 h-5')}</a>
            ${U.avatar(o, 'sm')}
            <div class="min-w-0 flex-1"><h2 class="text-[15px] font-semibold leading-tight truncate">${esc(nameOf(o))}</h2><a href="#/${prefix()}/jobs/${v.jobId}" class="block text-xs text-slate-500 truncate hover:text-brand-700">${esc(S.job(v.jobId).title)}</a></div>
            ${open ? '' : `<span class="hidden lg:block">${U.badge(status.label)}</span>
            <span class="hidden sm:flex">${primaryAction(v, { size: 'sm' })}</span>`}
            <button type="button" data-action="convo-details" data-id="${v.id}" class="${headBtn} ${open ? '!bg-brand-50 !text-brand-700' : ''}" aria-label="Conversation details" aria-pressed="${!!open}" title="Details">${icon('info', 'w-5 h-5')}</button>
          </header>
          <div class="flex-1 overflow-y-auto wb-scroll" id="thread" role="log" aria-live="polite">
            <div class="min-h-full max-w-3xl mx-auto flex flex-col justify-end px-4 sm:px-6 pb-4">${thread(v)}</div>
          </div>
          <div class="shrink-0 w-full max-w-3xl mx-auto px-4 sm:px-6 pb-4 pt-1">
          ${status.open ? `<form id="composer" class="flex items-end gap-2 rounded-[26px] border border-slate-300 bg-white pl-5 pr-1.5 py-1.5 transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
              <textarea id="composer-text" rows="1" maxlength="1000" class="flex-1 min-w-0 resize-none max-h-32 bg-transparent py-2 text-sm leading-5 placeholder:text-slate-400 focus:outline-none focus-visible:!outline-none" placeholder="Message" aria-label="Message to ${esc(nameOf(o))}">${esc(drafts[`${role}:${v.id}`] || '')}</textarea>
              <button type="submit" id="composer-send" aria-label="Send" title="Send" class="shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-full bg-brand-600 text-white transition hover:bg-brand-700 active:scale-90 disabled:bg-slate-200 disabled:text-slate-400 disabled:active:scale-100">${icon('arrow-up', 'w-[18px] h-[18px]')}</button>
            </form>` : `<p class="flex items-center justify-center gap-2 text-center text-sm text-slate-500 py-3">${icon('lock')}${esc(status.reason)}</p>`}
          </div>
        </section>
        ${open ? `<aside class="${slide} flex flex-col w-[300px] shrink-0 border-l border-slate-200" aria-label="Conversation details"><div class="flex-1 overflow-y-auto wb-scroll p-5">${details(v)}</div></aside>` : ''}`
    : `<section class="hidden md:flex flex-1 items-center justify-center">${U.empty('messages-square', 'No conversation selected')}</section>`}
      </div>`;
    return {
      title: 'Messages', nav: 'messages', fullBleed: true, html,
      mount(root) {
        const listEl = root.querySelector('#convo-list');
        root.querySelector('#convo-search').addEventListener('input', (e) => { search = e.target.value; listEl.innerHTML = listHtml(v && v.id); U.icons(); });
        const log = root.querySelector('#thread');
        if (log) log.scrollTop = log.scrollHeight;
        const form = root.querySelector('#composer');
        if (!form) return;
        const text = form.querySelector('#composer-text');
        const send = form.querySelector('#composer-send');
        const key = `${role}:${v.id}`;
        const sync = () => { send.disabled = !text.value.trim(); text.style.height = 'auto'; if (text.value) text.style.height = `${Math.min(128, text.scrollHeight)}px`; };
        text.addEventListener('input', () => { drafts[key] = text.value; sync(); });
        text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const r = A.sendMessage(v.id, role, text.value);
          if (!r.ok) return U.toast(r.error, 'error');
          delete drafts[key];
          WB.refresh();
          const again = document.getElementById('composer-text');
          if (again) again.focus({ preventScroll: true });
          return undefined;
        });
        sync();
      }
    };
  }

  WB.page('worker/messages', () => render('worker'));
  WB.page('worker/messages/:id', ({ id }) => render('worker', id));
  WB.page('contractor/messages', () => render('contractor'));
  WB.page('contractor/messages/:id', ({ id }) => render('contractor', id));

  /* Wide screens show details beside the chat; smaller ones use a dialog. */
  WB.action('convo-details', (el) => {
    if (!roomForPanel()) return void U.modal({ title: 'Details', size: 'sm', body: details(S.conversation(el.dataset.id)) });
    panel = !panelOpen();
    panelToggled = true;
    WB.refresh();
    const again = document.querySelector('[data-action="convo-details"]');
    if (again) again.focus({ preventScroll: true });
    return undefined;
  });
})();
