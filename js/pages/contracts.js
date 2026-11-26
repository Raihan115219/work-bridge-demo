/* Offers, agreements, milestones and contract management for both roles. */
(function () {
  const WB = window.WB;
  const U = WB.ui;
  const K = WB.constants;
  const { state, get: S, do: A, LIVE_CONTRACT } = WB.store;
  const { esc, btn, icon, c } = U;

  const DISCLAIMER = 'Not legally binding. No payment is processed.';
  const finePrint = () => `<p class="flex items-center gap-1.5 text-xs text-slate-500">${icon('info', 'w-3.5 h-3.5')}${DISCLAIMER}</p>`;
  const total = (k) => (k.paymentType === 'Fixed price' ? Number(k.rate) : k.milestones.reduce((n, m) => n + (Number(m.amount) || 0), 0));
  const approvedSum = (k) => k.milestones.filter((m) => m.status === 'Approved').reduce((n, m) => n + (Number(m.amount) || 0), 0);
  const approvedCount = (k) => k.milestones.filter((m) => m.status === 'Approved').length;

  /* ================= Offer form ================= */
  function workdays(start, end) {
    const d = U.toDate(start); const last = U.toDate(end); let n = 0;
    while (d <= last && n < 500) { if (d.getDay() % 6 !== 0) n += 1; d.setDate(d.getDate() + 1); }
    return Math.max(1, n);
  }
  function between(start, end, fraction) {
    const a = U.toDate(start).getTime(); const b = U.toDate(end).getTime();
    const d = new Date(a + (b - a) * fraction);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function splitAmounts(totalValue, count) {
    const weights = count === 3 ? [0.2, 0.4, 0.4] : Array(count).fill(1 / count);
    const out = weights.map((w) => Math.round(totalValue * w));
    out[count - 1] = Math.round((totalValue - out.slice(0, -1).reduce((a, b) => a + b, 0)) * 100) / 100;
    return out;
  }
  function defaultMilestones(rate, start, end) {
    const amounts = splitAmounts(rate, 3);
    return [
      ['Project Started', 'Kick-off, site access and materials confirmed.', 0.1],
      ['First Deliverable', 'First agreed portion of the work completed.', 0.55],
      ['Final Deliverable', 'All work completed and ready for approval.', 1]
    ].map(([title, description, f], i) => ({ title, description, dueDate: between(start, end, f), amount: amounts[i] }));
  }

  function prefill(workerId, jobId) {
    const j = S.job(jobId); const app = S.applicationOf(workerId, jobId);
    const start = j.startDate > U.todayStr() ? j.startDate : U.todayStr(3);
    const endDate = U.toDate(start); endDate.setDate(endDate.getDate() + 21);
    const end = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`;
    const inv = state.invitations.find((i) => i.workerId === workerId && i.jobId === jobId);
    const rate = (app && app.proposedRate) || (inv && inv.rate) || j.rateMax;
    return {
      workerId, contractorId: j.contractorId, jobId, title: j.title, description: j.description, scope: j.responsibilities.join('. ') || j.description,
      deliverables: j.responsibilities.length ? j.responsibilities.slice(0, 3) : ['Completed work as described'], paymentType: j.paymentType, rate, startDate: start, endDate: end,
      milestones: j.paymentType === 'Fixed price' ? defaultMilestones(rate, start, end) : [],
      terms: 'Submitted milestones are reviewed within two business days. Either party can raise scope changes in the conversation before work continues.'
    };
  }

  function openOffer({ workerId, jobId, contractId }) {
    const me = S.me();
    let existing = contractId ? S.contract(contractId) : null;
    if (!existing && jobId) {
      const k = S.contractFor(workerId, jobId);
      if (k) { if (k.status === 'Draft') existing = k; else return WB.nav(`#/c/contracts/${k.id}`); }
    }
    if (existing) { workerId = existing.workerId; jobId = existing.jobId; }
    const w = S.worker(workerId);
    const app = jobId && S.applicationOf(workerId, jobId);
    if (!existing && app && app.status === 'Declined') {
      if (jobId) return U.toast('That application was declined, so an offer cannot be sent for this job.', 'error');
    }
    const eligible = existing ? [S.job(jobId)] : S.activeJobsOf(me.id).filter((j) => {
      const a = S.applicationOf(workerId, j.id);
      return !S.contractFor(workerId, j.id) && !(a && a.status === 'Declined');
    });
    if (!existing && jobId && !eligible.some((j) => j.id === jobId)) {
      const j = S.job(jobId);
      if (j && j.status !== 'Draft') eligible.unshift(j);
    }
    if (!eligible.length) {
      return U.modal({ title: 'Send Offer', body: U.notice(S.activeJobsOf(me.id).length ? `${w.name} is already covered on all your active jobs.` : 'Publish a job first.', 'amber', 'briefcase'), footer: `${btn('Close', { data: { close: '1' } })}${btn('Post a New Job', { variant: 'primary', href: '#/c/post-job' })}` });
    }
    const lockJob = !!(existing || jobId);
    let data = existing
      ? JSON.parse(JSON.stringify(existing))
      : prefill(workerId, jobId || eligible[0].id);
    if (existing && existing.changeRequest && existing.status === 'Changes Requested' && existing.changeRequest.proposedRate) data.suggested = existing.changeRequest.proposedRate;
    const m = U.modal({ title: 'Send Offer', size: 'xl', dismissible: false });
    // Milestone amounts follow the budget until the contractor edits one by hand.
    const followsBudget = () => {
      const auto = splitAmounts(Number(data.rate) || 0, data.milestones.length || 1);
      return data.milestones.every((x, i) => Number(x.amount) === auto[i]);
    };
    let autoSplit = followsBudget();
    const applySplit = () => {
      const amounts = Number(data.rate) > 0 ? splitAmounts(Number(data.rate), data.milestones.length) : data.milestones.map(() => '');
      data.milestones.forEach((x, i) => { x.amount = amounts[i]; });
      m.body.querySelectorAll('[data-ms] [data-k=amount]').forEach((el, i) => { el.value = amounts[i]; });
    };
    const revising = existing && existing.status === 'Changes Requested';

    const msRow = (x, i) => `<div class="rounded-xl border border-slate-200 p-3" data-ms>
      <div class="flex items-center justify-between mb-2"><span class="text-xs font-bold text-slate-500">Milestone ${i + 1}</span><button type="button" data-ms-remove="${i}" class="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline">${icon('trash-2', 'w-3.5 h-3.5')}Remove</button></div>
      <div class="grid sm:grid-cols-[1fr_160px_130px] gap-2">
        <input class="${c.input}" data-k="title" value="${esc(x.title)}" placeholder="Title" aria-label="Milestone ${i + 1} title" maxlength="80">
        <input class="${c.input}" data-k="dueDate" type="date" value="${esc(x.dueDate)}" aria-label="Milestone ${i + 1} due date">
        <input class="${c.input}" data-k="amount" type="number" min="0" step="any" value="${esc(x.amount || '')}" placeholder="Amount $" aria-label="Milestone ${i + 1} amount in US dollars">
        <input class="${c.input} sm:col-span-3" data-k="description" value="${esc(x.description)}" placeholder="What is delivered?" aria-label="Milestone ${i + 1} description" maxlength="200">
      </div></div>`;

    function read() {
      const form = m.body.querySelector('#offer-form');
      if (!form) return;
      const v = U.formData(form);
      v.deliverables = U.lines(v.deliverables);
      delete v.jobSelect;
      Object.assign(data, v);
      data.milestones = [...form.querySelectorAll('[data-ms]')].map((row, i) => {
        const o = Object.assign({}, data.milestones[i]);
        row.querySelectorAll('[data-k]').forEach((el) => { o[el.dataset.k] = el.value.trim(); });
        return o;
      });
    }

    function sumNote() {
      const el = m.body.querySelector('#ms-sum');
      if (!el) return;
      const sum = data.milestones.reduce((n, x) => n + (Number(x.amount) || 0), 0);
      if (data.paymentType === 'Fixed price') {
        const diff = Math.round((Number(data.rate || 0) - sum) * 100) / 100;
        el.textContent = diff === 0 ? `Total ${U.money(sum)} · matches budget` : `Total ${U.money(sum)} · ${U.money(Math.abs(diff))} ${diff > 0 ? 'left' : 'over'}`;
        el.className = `text-xs font-semibold ${diff === 0 ? 'text-emerald-700' : 'text-amber-700'}`;
      } else {
        el.textContent = data.milestones.length ? `Estimated ${U.money(sum)}` : '';
        el.className = 'text-xs text-slate-500';
      }
    }

    function form() {
      const per = { Hourly: 'per hour', Daily: 'per day', 'Fixed price': 'total' }[data.paymentType];
      m.set({
        title: revising ? 'Revise Offer' : 'Send Offer', subtitle: w.name,
        body: `<form id="offer-form" novalidate class="space-y-4">
          ${revising && existing.changeRequest ? U.notice(`${w.name} asked: ${existing.changeRequest.note}${existing.changeRequest.proposedRate ? ` (proposed ${U.rate(existing.changeRequest.proposedRate, existing.paymentType)})` : ''}`, 'violet', 'message-square-diff') : ''}
          <div class="grid sm:grid-cols-2 gap-4">
            ${U.field('title', 'Contract title', U.input('title', data.title, { maxlength: 100 }), { required: true, cls: 'sm:col-span-2' })}
            ${U.field('workerName', 'Worker', U.input('workerName', w.name, { disabled: true }))}
            ${U.field('contractorName', 'Contractor', U.input('contractorName', me.company, { disabled: true }))}
            ${U.field('jobSelect', 'Related job', U.select('jobSelect', eligible.map((j) => [j.id, j.title]), data.jobId, { disabled: lockJob }), { required: true, cls: 'sm:col-span-2' })}
            ${U.field('description', 'Work description', U.textarea('description', data.description, { rows: 2 }), { required: true, cls: 'sm:col-span-2' })}
            ${U.field('scope', 'Scope of work', U.textarea('scope', data.scope, { rows: 3 }), { required: true })}
            ${U.field('deliverables', 'Deliverables', U.textarea('deliverables', (data.deliverables || []).join('\n'), { rows: 3, placeholder: 'One per line' }), { required: true })}
            ${U.field('paymentType', 'Payment type', U.select('paymentType', K.PAYMENT_TYPES, data.paymentType), { required: true })}
            ${U.field('rate', data.paymentType === 'Fixed price' ? 'Fixed budget (USD)' : `Agreed rate (USD ${per})`, U.input('rate', data.rate, { type: 'number', min: 1, step: 'any' }), { required: true, hint: data.suggested ? `Worker proposed ${U.money(data.suggested)}` : '' })}
            ${U.field('startDate', 'Start date', U.input('startDate', data.startDate, { type: 'date' }), { required: true })}
            ${U.field('endDate', 'Completion date', U.input('endDate', data.endDate, { type: 'date' }), { required: true })}
          </div>
          <fieldset data-field="milestones">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2"><legend class="text-sm font-bold">Milestones${data.paymentType === 'Fixed price' ? '' : ' <span class="font-normal text-slate-400">(optional)</span>'}</legend>
              <div class="flex gap-2">${data.paymentType === 'Fixed price' && data.milestones.length ? btn('Split evenly', { size: 'sm', variant: 'ghost', data: { 'ms-split': '1' } }) : ''}${btn('Add milestone', { size: 'sm', icon: 'plus', data: { 'ms-add': '1' } })}</div></div>
            <div class="space-y-2">${data.milestones.map(msRow).join('')}</div>
            <p id="ms-sum" class="mt-2"></p>
            <p class="mt-1 text-xs font-medium text-red-600 hidden" data-error="milestones" role="alert"></p>
          </fieldset>
          ${U.field('terms', 'Additional terms', U.textarea('terms', data.terms, { rows: 2 }), { optional: true })}
          ${finePrint()}
        </form>`,
        footer: `${btn('Cancel', { variant: 'ghost', data: { close: '1' } })}<span class="hidden sm:block flex-1"></span>${btn('Save Draft', { icon: 'save', data: { draft: '1' } })}${btn('Review Offer', { variant: 'primary', data: { review: '1' } })}`
      });
      sumNote();
      const f = m.body.querySelector('#offer-form');
      f.addEventListener('submit', (e) => e.preventDefault());
      f.addEventListener('input', (e) => {
        read();
        if (e.target.dataset.k === 'amount') autoSplit = false;
        else if (e.target.name === 'rate' && autoSplit && data.paymentType === 'Fixed price' && data.milestones.length) applySplit();
        sumNote();
      });
      f.addEventListener('change', (e) => {
        if (e.target.name === 'jobSelect') { data = prefill(workerId, e.target.value); autoSplit = true; form(); }
        else if (e.target.name === 'paymentType') {
          read();
          // An hourly or daily figure is meaningless as another unit, so ask for it again.
          const job = S.job(data.jobId);
          data.rate = data.paymentType === job.paymentType ? ((app && app.proposedRate) || job.rateMax) : '';
          if (data.paymentType === 'Fixed price') {
            if (!data.milestones.length) data.milestones = defaultMilestones(Number(data.rate) || 0, data.startDate, data.endDate);
            autoSplit = true;
            applySplit();
          } else if (autoSplit) data.milestones = [];
          form();
        }
      });
      f.addEventListener('click', (e) => {
        const rm = e.target.closest('[data-ms-remove]');
        if (e.target.closest('[data-ms-add]')) {
          read();
          const used = data.milestones.reduce((n, x) => n + (Number(x.amount) || 0), 0);
          data.milestones.push({ title: '', description: '', dueDate: data.endDate, amount: data.paymentType === 'Fixed price' ? Math.max(0, Number(data.rate) - used) : '' });
          form();
        } else if (e.target.closest('[data-ms-split]')) {
          read();
          const amounts = splitAmounts(Number(data.rate) || 0, data.milestones.length);
          data.milestones.forEach((x, i) => { x.amount = amounts[i]; });
          autoSplit = true;
          form();
        } else if (rm) { read(); data.milestones.splice(Number(rm.dataset.msRemove), 1); form(); }
      });
      m.footer.querySelector('[data-review]').addEventListener('click', () => { read(); if (check()) review(); });
      m.footer.querySelector('[data-draft]').addEventListener('click', () => {
        read();
        if (!data.title) return U.showErrors(f, { title: 'Add a contract title before saving.' });
        const r = A.saveOffer(payload(), false);
        if (!r.ok) return U.toast(r.error, 'error');
        m.close(); WB.refresh();
        return U.toast('Draft saved');
      });
    }

    function check() {
      const f = m.body.querySelector('#offer-form');
      const e = {};
      if (!data.title) e.title = 'Enter a contract title.';
      if (!data.description) e.description = 'Describe the work.';
      if (!data.scope) e.scope = 'Define the scope of work.';
      if (!data.deliverables.length) e.deliverables = 'List at least one deliverable.';
      if (!(Number(data.rate) > 0)) e.rate = 'Enter an agreed amount greater than 0.';
      if (!data.startDate) e.startDate = 'Choose a start date.';
      if (!data.endDate) e.endDate = 'Choose an expected completion date.';
      else if (data.endDate < data.startDate) e.endDate = 'Completion cannot be before the start date.';
      else if (data.endDate < U.todayStr()) e.endDate = 'The completion date cannot be in the past.';
      const fixed = data.paymentType === 'Fixed price';
      if (fixed && !data.milestones.length) e.milestones = 'Fixed-price contracts need at least one milestone.';
      else if (data.milestones.some((x) => !x.title || !x.dueDate)) e.milestones = 'Every milestone needs a title and a due date.';
      else if (data.milestones.some((x) => x.dueDate < data.startDate || x.dueDate > data.endDate)) e.milestones = 'Milestone due dates must fall between the start and completion dates.';
      else if (fixed && data.milestones.some((x) => !(Number(x.amount) > 0))) e.milestones = 'Every milestone needs an amount greater than 0.';
      else if (fixed && Math.abs(data.milestones.reduce((n, x) => n + Number(x.amount), 0) - Number(data.rate)) > 0.01) e.milestones = 'Milestone amounts must add up to the fixed budget.';
      return U.showErrors(f, e);
    }

    function payload() {
      const out = Object.assign({}, data, { id: existing ? existing.id : undefined, rate: Number(data.rate), workerId, contractorId: me.id });
      ['workerName', 'contractorName', 'suggested', 'history', 'createdAt', 'status', 'updatedAt'].forEach((k) => delete out[k]);
      let ms = data.milestones.map((x) => Object.assign({}, x, { amount: Number(x.amount) || 0 }));
      if (!ms.length) {
        const estimate = data.paymentType === 'Fixed price' ? Number(data.rate) : Number(data.rate) * (data.paymentType === 'Hourly' ? 8 : 1) * workdays(data.startDate || U.todayStr(), data.endDate || U.todayStr(7));
        ms = [{ title: 'Work completion', description: 'All agreed work completed and ready for review.', dueDate: data.endDate, amount: Math.round(estimate) || 0 }];
      }
      ms.sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
      out.milestones = ms.map((x, i) => Object.assign(x, { id: `m${i + 1}` }));
      return out;
    }

    function review() {
      const p = payload();
      m.set({
        title: 'Review offer', subtitle: w.name,
        body: `<div class="space-y-4">${agreement(Object.assign({}, p, { workerId, contractorId: me.id }))}${milestoneSummary(p)}${finePrint()}</div>`,
        footer: `${btn('Back to edit', { data: { back: '1' } })}${btn(revising ? 'Send Revised Offer' : 'Submit Offer', { variant: 'primary', icon: 'send', data: { send: '1' } })}`
      });
      m.footer.querySelector('[data-back]').addEventListener('click', form);
      m.footer.querySelector('[data-send]').addEventListener('click', (e) => U.busy(e.currentTarget, () => {
        const r = A.saveOffer(p, true);
        m.close();
        if (!r.ok) return U.toast(r.error, 'error');
        WB.nav(`#/c/contracts/${r.contract.id}`);
        return U.toast('Offer sent');
      }));
    }
    form();
    return m;
  }

  WB.action('offer', (el) => openOffer({ workerId: el.dataset.id, jobId: el.dataset.job || '' }));
  WB.action('offer-edit', (el) => openOffer({ contractId: el.dataset.id }));

  /* ================= Shared agreement view ================= */
  function agreement(k) {
    const j = S.job(k.jobId);
    const block = (title, body) => `<section><h3 class="text-sm font-bold mb-1.5">${title}</h3>${body}</section>`;
    const text = (t) => `<p class="text-sm text-slate-700 whitespace-pre-line break-words">${esc(t)}</p>`;
    return `<div class="space-y-4">
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-4">${U.dl([['Contract title', k.title], ['Related job', j.title], ['Worker', S.worker(k.workerId).name], ['Contractor', S.contractor(k.contractorId).company], ['Payment type', k.paymentType], [k.paymentType === 'Fixed price' ? 'Fixed budget' : 'Agreed rate', U.rate(k.rate, k.paymentType)], ['Start date', U.date(k.startDate)], ['Expected completion', U.date(k.endDate)]], 'grid-cols-2')}</div>
      ${block('Work description', text(k.description))}
      ${block('Scope of work', text(k.scope))}
      ${block('Deliverables', U.bullets(k.deliverables))}
      ${k.terms ? block('Additional terms', text(k.terms)) : ''}
    </div>`;
  }
  function milestoneSummary(k) {
    return `<section><h3 class="text-sm font-bold mb-1.5">Milestones</h3><ul class="rounded-xl border border-slate-200 divide-y divide-slate-100">${k.milestones.map((m) => `<li class="flex justify-between gap-3 p-3"><div class="min-w-0"><div class="text-sm font-semibold">${esc(m.title)}</div><div class="text-xs text-slate-500">${esc(m.description)} · Due ${U.date(m.dueDate)}</div></div><div class="text-sm font-bold">${U.money(m.amount)}</div></li>`).join('')}</ul></section>`;
  }

  /* ================= Contract list ================= */
  const TABS = [['Active', LIVE_CONTRACT], ['Pending Offers', ['Draft', 'Offer Sent', 'Changes Requested']], ['Completed', ['Completed']], ['Cancelled', ['Cancelled']], ['All', null]];
  const path = () => (state.session.role === 'worker' ? 'w' : 'c');

  function contractTile(k, role) {
    const isW = role === 'worker';
    const other = isW ? S.contractor(k.contractorId) : S.worker(k.workerId);
    const href = `#/${path()}/contracts/${k.id}`;
    const next = S.nextDue(k); const done = approvedCount(k); const total_ = k.milestones.length;
    const live = LIVE_CONTRACT.includes(k.status);
    const action = (label, o) => btn(label, Object.assign({ size: 'sm', variant: 'primary', cls: 'flex-1' }, o));
    let main = null;
    if (isW) {
      if (k.status === 'Offer Sent') main = action('View Offer', { href });
      else if (live && k.milestones.some((m) => ['Pending', 'Revision Requested'].includes(m.status))) main = action('Submit Work', { icon: 'upload', action: 'submit-work', id: k.id });
    } else if (k.status === 'Draft') main = action('Continue Draft', { action: 'offer-edit', id: k.id });
    else if (k.status === 'Changes Requested') main = action('Revise Offer', { action: 'offer-edit', id: k.id });
    else if (live && k.milestones.some((m) => m.status === 'Submitted')) main = action('Review Work', { icon: 'clipboard-check', action: 'review-work', id: k.id });
    else if (live && done === total_) main = action('Complete Contract', { icon: 'badge-check', action: 'complete-contract', id: k.id });
    const chat = btn('', { size: 'sm', icon: 'message-circle', action: 'contract-message', id: k.id, label: `Message ${other.company || other.name}`, title: 'Message', cls: '!px-0 w-[34px]' });
    const more = U.menu(`con-${k.id}`, `More actions for ${k.title}`, [
      main && { label: 'View Details', icon: 'file-text', href },
      isW && live && { label: 'Request Revision', icon: 'rotate-ccw', action: 'amend', id: k.id }
    ]);
    const footer = k.status === 'Cancelled'
      ? ['Closed', k.cancelReason || 'Cancelled']
      : k.status === 'Completed' ? ['Completed', U.date(k.completedAt)]
        : next ? ['Next milestone', `${next.title} · ${U.date(next.dueDate)}`] : ['Next step', 'Ready to complete'];
    return U.tile(`
      <div class="flex items-start justify-between gap-3">${U.avatar(other, 'lg')}${U.badge(k.status)}</div>
      <h2 class="mt-3 font-bold leading-snug wb-clamp-2 min-h-[2.75rem]"><a class="hover:text-brand-700" href="${href}">${esc(k.title)}</a></h2>
      <p class="mt-1 text-sm text-slate-500 truncate">${esc(other.company || other.name)}</p>
      <div class="mt-2 flex items-baseline justify-between gap-3"><span class="text-lg font-bold">${U.rate(k.rate, k.paymentType)}</span><span class="text-xs text-slate-500 whitespace-nowrap">${U.date(k.startDate)} – ${U.date(k.endDate)}</span></div>
      <div class="mt-4">${U.steps(k.status === 'Cancelled' ? 0 : done, total_, `${done} of ${total_} milestones approved`)}<div class="mt-1.5 text-xs text-slate-500">${done} of ${total_} milestones approved</div></div>
      <div class="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5"><div class="text-[11px] text-slate-500">${footer[0]}</div><div class="text-sm font-semibold truncate" title="${esc(footer[1])}">${esc(footer[1])}</div></div>
      ${U.tileFoot(`${main || btn('View Details', { size: 'sm', href, cls: 'flex-1' })}${chat}${more}`)}`, { href, cls: 'cursor-pointer' });
  }

  function listPage(role, query) {
    const me = S.me();
    const all = S.contractsFor(role, me.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const match = (t) => (t[1] ? all.filter((k) => t[1].includes(k.status)) : all);
    let tab = TABS.find((t) => t[0] === query.tab);
    if (!tab) tab = TABS[TABS.length - 1];
    const list = match(tab);
    const order = [TABS[TABS.length - 1], ...TABS.slice(0, -1)];
    const html = `
      ${U.pageHeader('My Contracts')}
      ${U.toolbar(U.tabs(order.map((t) => ({ key: t[0], count: match(t).length })), tab[0], `#/${path()}/contracts`, true))}
      ${list.length ? U.grid(list.map((k) => contractTile(k, role))) : U.emptyCard('file-text', 'Nothing here yet', '', btn(role === 'worker' ? 'Find Jobs' : 'View Applicants', { variant: 'primary', href: role === 'worker' ? '#/w/jobs' : '#/c/applicants' }))}`;
    return { title: 'My Contracts', nav: 'contracts', html };
  }
  WB.page('w/contracts', (p, q) => listPage('worker', q));
  WB.page('c/contracts', (p, q) => listPage('contractor', q));

  /* ================= Contract detail ================= */
  function milestoneCard(k, m, i, role) {
    const live = LIVE_CONTRACT.includes(k.status);
    const actions = [];
    if (live && role === 'worker' && ['Pending', 'Revision Requested'].includes(m.status)) actions.push(btn(m.status === 'Revision Requested' ? 'Resubmit Work' : 'Submit Work', { size: 'sm', variant: 'primary', icon: 'upload', action: 'submit-work', id: k.id, data: { ms: m.id } }));
    if (live && role === 'contractor' && m.status === 'Submitted') {
      actions.push(btn('Approve Work', { size: 'sm', variant: 'primary', icon: 'check', action: 'approve-work', id: k.id, data: { ms: m.id } }));
      actions.push(btn('Request Revision', { size: 'sm', icon: 'rotate-ccw', action: 'revise-work', id: k.id, data: { ms: m.id } }));
    }
    const shown = k.status === 'Draft' || k.status === 'Offer Sent' || k.status === 'Changes Requested' || k.status === 'Cancelled';
    return `<li class="p-4">
      <div class="flex items-start gap-3">
        <span class="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${m.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}">${m.status === 'Approved' ? icon('check') : i + 1}</span>
        <div class="flex-1 min-w-0">
          <div class="flex flex-wrap items-start justify-between gap-2"><h3 class="text-sm font-bold">${esc(m.title)}</h3>${shown ? '<span class="text-xs font-medium text-slate-500">Not started</span>' : U.badge(m.status)}</div>
          <p class="text-sm text-slate-600">${esc(m.description)}</p>
          <p class="mt-1 text-xs text-slate-500">Due ${U.date(m.dueDate)} · <b class="text-ink">${U.money(m.amount)}</b>${k.paymentType === 'Fixed price' ? '' : ' estimated'}${m.approvedAt ? ` · Approved ${U.date(m.approvedAt)}` : ''}</p>
          ${m.submission ? `<div class="mt-2 rounded-[10px] bg-slate-50 border border-slate-100 p-3"><div class="text-xs font-semibold text-slate-500">Submitted ${U.ago(m.submission.at)}</div><p class="mt-1 text-sm break-words">${esc(m.submission.note)}</p>${m.submission.link ? `<p class="mt-1 inline-flex items-center gap-1 text-xs text-slate-600 break-all">${icon('paperclip', 'w-3.5 h-3.5')}${esc(m.submission.link)}</p>` : ''}</div>` : ''}
          ${m.status === 'Revision Requested' && m.revisionNote ? `<div class="mt-2">${U.notice(`Revision requested: ${m.revisionNote}`, 'amber', 'rotate-ccw')}</div>` : ''}
          ${actions.length ? `<div class="mt-3 flex flex-col sm:flex-row gap-2">${actions.join('')}</div>` : ''}
        </div>
      </div>
    </li>`;
  }

  function statusPanel(k, role) {
    const w = S.worker(k.workerId); const f = S.contractor(k.contractorId);
    const panel = (tone, ic, title, text, actions) => `<div class="rounded-xl border p-4 sm:p-5 ${tone === 'indigo' ? 'bg-brand-50 border-brand-200' : tone === 'amber' ? 'bg-amber-50 border-amber-200' : tone === 'green' ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-100 border-slate-200'}"><div class="flex gap-3"><span class="mt-0.5">${icon(ic, 'w-5 h-5')}</span><div class="flex-1 min-w-0"><h2 class="text-sm font-bold">${esc(title)}</h2>${text ? `<p class="mt-0.5 text-sm text-slate-700 break-words">${esc(text)}</p>` : ''}${actions ? `<div class="mt-3 flex flex-col sm:flex-row sm:flex-wrap gap-2">${actions}</div>` : ''}</div></div></div>`;
    const out = [];
    const isW = role === 'worker';
    if (k.status === 'Draft') out.push(panel('gray', 'file-pen', 'Draft — not yet sent', '', `${btn('Continue Editing', { variant: 'primary', action: 'offer-edit', id: k.id })}${btn('Discard Draft', { variant: 'dangerOutline', action: 'withdraw-offer', id: k.id })}`));
    if (k.status === 'Offer Sent') {
      out.push(isW
        ? panel('indigo', 'file-signature', `${f.company} sent you an offer`, '', `${btn('Accept Offer', { variant: 'primary', icon: 'check', action: 'accept-offer', id: k.id })}${btn('Request Changes', { icon: 'message-square-diff', action: 'request-changes', id: k.id })}${btn('Decline Offer', { variant: 'dangerOutline', icon: 'x', action: 'decline-offer', id: k.id })}`)
        : panel('indigo', 'clock', 'Waiting for a response', '', btn('Withdraw Offer', { variant: 'dangerOutline', action: 'withdraw-offer', id: k.id })));
    }
    if (k.status === 'Changes Requested' && k.changeRequest) {
      const note = `“${k.changeRequest.note}”${k.changeRequest.proposedRate ? ` Proposed rate: ${U.rate(k.changeRequest.proposedRate, k.paymentType)}.` : ''}`;
      out.push(isW
        ? panel('amber', 'message-square-diff', 'You requested changes', note, btn('Message Contractor', { icon: 'message-circle', action: 'contract-message', id: k.id }))
        : panel('amber', 'message-square-diff', `${w.name} requested changes`, note, `${btn('Revise Offer', { variant: 'primary', action: 'offer-edit', id: k.id })}${btn('Message Worker', { action: 'contract-message', id: k.id })}${btn('Withdraw Offer', { variant: 'dangerOutline', action: 'withdraw-offer', id: k.id })}`));
    }
    if (LIVE_CONTRACT.includes(k.status)) {
      const submitted = k.milestones.filter((m) => m.status === 'Submitted');
      const allDone = k.milestones.every((m) => m.status === 'Approved');
      if (k.amendment) {
        out.push(isW
          ? panel('amber', 'rotate-ccw', 'Contract revision requested', `“${k.amendment.note}”`)
          : panel('amber', 'rotate-ccw', `${w.name} requested a contract revision`, `“${k.amendment.note}”`, btn('Respond', { variant: 'primary', action: 'resolve-amend', id: k.id })));
      }
      if (allDone) {
        out.push(isW
          ? panel('green', 'badge-check', 'All milestones approved', '')
          : panel('green', 'badge-check', 'All milestones approved', '', btn('Complete Contract', { variant: 'primary', icon: 'badge-check', action: 'complete-contract', id: k.id })));
      } else if (submitted.length) {
        out.push(isW
          ? panel('indigo', 'clock', 'Work submitted for review', submitted[0].title)
          : panel('indigo', 'clipboard-check', 'Work is ready for review', `${w.name} · ${submitted[0].title}`, btn('Review Work', { variant: 'primary', action: 'review-work', id: k.id })));
      } else if (k.status === 'Revision Requested') {
        const m = k.milestones.find((x) => x.status === 'Revision Requested');
        out.push(isW
          ? panel('amber', 'rotate-ccw', 'Revision requested', m.title, btn('Resubmit Work', { variant: 'primary', action: 'submit-work', id: k.id, data: { ms: m.id } }))
          : panel('amber', 'clock', 'Waiting for the revision', m.title));
      }
    }
    if (k.status === 'Completed') out.push(panel('green', 'badge-check', 'Contract completed', `${U.date(k.completedAt)} · ${U.money(approvedSum(k))}`));
    if (k.status === 'Cancelled') out.push(panel('gray', 'ban', 'Contract cancelled', k.cancelReason || ''));
    return out.join('');
  }

  function detail(role, id) {
    const me = S.me();
    const k = S.contract(id);
    const mine = k && (role === 'worker' ? k.workerId === me.id && k.status !== 'Draft' : k.contractorId === me.id);
    if (!mine) return WB.notFound('That contract was not found.', `#/${path()}/contracts`, 'Back to My Contracts');
    const other = role === 'worker' ? S.contractor(k.contractorId) : S.worker(k.workerId);
    const live = LIVE_CONTRACT.includes(k.status);
    const done = approvedCount(k);
    const html = `
      ${U.back(`#/${path()}/contracts`, 'Back to My Contracts')}
      ${U.pageHeader(k.title, `${other.company || other.name} · ${U.rate(k.rate, k.paymentType)}`, `<span class="self-start sm:self-center">${U.badge(k.status)}</span>`, { show: true })}
      <div class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div class="space-y-5 min-w-0">
          ${statusPanel(k, role)}
          <section class="${c.card}">
            <div class="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-3 border-b border-slate-100"><h2 class="font-bold">Milestones</h2><span class="text-xs font-semibold text-slate-500">${done} of ${k.milestones.length} approved</span></div>
            <ol class="divide-y divide-slate-100">${k.milestones.map((m, i) => milestoneCard(k, m, i, role)).join('')}</ol>
          </section>
          <details class="${c.card} group" ${['Offer Sent', 'Changes Requested', 'Draft'].includes(k.status) ? 'open' : ''}><summary class="flex items-center justify-between gap-3 p-4 sm:px-5 cursor-pointer list-none font-bold">Agreement<span class="text-slate-400 transition-transform group-open:rotate-180">${icon('chevron-down')}</span></summary><div class="px-4 sm:px-5 pb-4 sm:pb-5 space-y-4">${agreement(k)}${finePrint()}</div></details>
        </div>
        <aside class="space-y-5">
          ${U.section('Summary', `${U.dl([['Payment type', k.paymentType], [k.paymentType === 'Fixed price' ? 'Contract value' : 'Estimated value', U.money(total(k))], [role === 'worker' ? 'Approved earnings' : 'Approved to date', U.money(approvedSum(k))], ['Completion', U.date(k.endDate)]])}
            <div class="mt-4">${U.meter(Math.round((done / k.milestones.length) * 100), 'Milestones approved')}</div>
            <div class="mt-4 flex flex-col gap-2">
              ${btn('Message', { icon: 'message-circle', action: 'contract-message', id: k.id })}
              ${role === 'worker' && live ? btn('Request Revision', { variant: 'ghost', icon: 'rotate-ccw', action: 'amend', id: k.id }) : ''}
              ${btn('View Job', { variant: 'ghost', icon: 'briefcase', href: `#/${path()}/jobs/${k.jobId}` })}
            </div>`)}
          ${U.section('Activity', `<ol class="space-y-3">${k.history.slice().reverse().map((h) => `<li class="flex gap-3"><span class="mt-1.5 w-2 h-2 rounded-full bg-brand-500 shrink-0"></span><div><div class="text-sm">${esc(h.text)}</div><div class="text-xs text-slate-500">${U.dateTime(h.at)}</div></div></li>`).join('')}</ol>`)}
        </aside>
      </div>`;
    return { title: 'Contract Details', nav: 'contracts', html };
  }
  WB.page('w/contracts/:id', ({ id }) => detail('worker', id));
  WB.page('c/contracts/:id', ({ id }) => detail('contractor', id));

  /* ================= Contract actions ================= */
  const finish = (r, message, type) => { WB.refresh(); U.toast(r.ok ? message : r.error, r.ok ? type || 'success' : 'error'); };

  WB.action('contract-message', (el) => {
    const k = S.contract(el.dataset.id);
    const conv = S.findConversation(k.workerId, k.contractorId, k.jobId) || A.openConversation({ workerId: k.workerId, contractorId: k.contractorId, jobId: k.jobId, contractId: k.id });
    WB.nav(`#/${path()}/messages/${conv.id}`);
  });

  WB.action('accept-offer', (el) => {
    const k = S.contract(el.dataset.id);
    U.confirm({ title: 'Accept this offer?', message: `${k.title} at ${U.rate(k.rate, k.paymentType)}. ${DISCLAIMER}`, confirmLabel: 'Accept Offer', onConfirm: () => finish(A.acceptOffer(k.id), 'Offer accepted') });
  });

  /* Small modal with one form; submit() returns true when it handled the data. */
  function formModal({ title, subtitle, body, label, danger, submit }) {
    const m = U.modal({
      title, subtitle, body: `<form novalidate class="space-y-4">${body}<button type="submit" class="hidden">${esc(label)}</button></form>`,
      footer: `${btn('Cancel', { data: { close: '1' } })}${btn(label, { variant: danger ? 'danger' : 'primary', data: { ok: '1' } })}`
    });
    const form = m.body.querySelector('form');
    const go = () => { if (submit(U.formData(form), form)) m.close(); };
    form.addEventListener('submit', (e) => { e.preventDefault(); go(); });
    m.footer.querySelector('[data-ok]').addEventListener('click', go);
    return m;
  }

  WB.action('request-changes', (el) => {
    const k = S.contract(el.dataset.id);
    formModal({
      title: 'Request changes', subtitle: k.title, label: 'Send Request',
      body: `${U.field('note', 'What should change?', U.textarea('note', '', { rows: 4, maxlength: 600, placeholder: 'e.g. Could we move the start date and adjust the rate?' }), { required: true })}${U.field('rate', 'Proposed rate or budget (USD)', U.input('rate', '', { type: 'number', min: 1, step: 'any', placeholder: String(k.rate) }), { optional: true })}`,
      submit(v, form) {
        const e = {};
        if (v.note.length < 10) e.note = 'Explain the change in at least 10 characters.';
        if (v.rate && !(Number(v.rate) > 0)) e.rate = 'Enter a rate greater than 0.';
        if (!U.showErrors(form, e)) return false;
        finish(A.requestChanges(k.id, v.note, v.rate), 'Request sent');
        return true;
      }
    });
  });

  WB.action('decline-offer', (el) => {
    const k = S.contract(el.dataset.id);
    formModal({
      title: 'Decline this offer?', subtitle: k.title, label: 'Decline Offer', danger: true,
      body: `<p class="text-sm text-slate-600">This cannot be undone.</p>${U.field('reason', 'Reason', U.textarea('reason', '', { rows: 3, maxlength: 300 }), { optional: true })}`,
      submit(v) { finish(A.declineOffer(k.id, v.reason), 'Offer declined', 'info'); return true; }
    });
  });

  WB.action('withdraw-offer', (el) => {
    const k = S.contract(el.dataset.id);
    const draft = k.status === 'Draft';
    U.confirm({ title: draft ? 'Discard this draft?' : 'Withdraw this offer?', message: draft ? k.title : `${S.worker(k.workerId).name} will no longer be able to accept.`, confirmLabel: draft ? 'Discard Draft' : 'Withdraw Offer', danger: true, onConfirm: () => finish(A.withdrawOffer(k.id), draft ? 'Draft discarded' : 'Offer withdrawn', 'info') });
  });

  WB.action('submit-work', (el) => {
    const k = S.contract(el.dataset.id);
    const open = k.milestones.filter((m) => ['Pending', 'Revision Requested'].includes(m.status));
    if (!open.length) return U.toast('Nothing left to submit', 'info');
    const chosen = open.find((m) => m.id === el.dataset.ms) || open.find((m) => m.status === 'Revision Requested') || open[0];
    return formModal({
      title: 'Submit work', subtitle: k.title, label: 'Submit for Review',
      body: `${U.field('ms', 'Milestone', U.select('ms', open.map((m) => [m.id, `${m.title} — ${U.money(m.amount)}`]), chosen.id), { required: true })}${U.field('note', 'What did you complete?', U.textarea('note', '', { rows: 4, maxlength: 800, placeholder: 'Short summary' }), { required: true })}${U.field('link', 'File name or link', U.input('link', '', { placeholder: 'e.g. site-photos.zip', maxlength: 160 }), { optional: true })}`,
      submit(v, form) {
        if (!U.showErrors(form, v.note.length < 10 ? { note: 'Describe the completed work in at least 10 characters.' } : {})) return false;
        finish(A.submitMilestone(k.id, v.ms, v.note, v.link), 'Work submitted');
        return true;
      }
    });
  });

  function approve(contractId, msId) {
    const k = S.contract(contractId);
    const m = k.milestones.find((x) => x.id === msId);
    U.confirm({
      title: 'Approve this work?', message: `${m.title} · ${U.money(m.amount)}`, confirmLabel: 'Approve Work',
      onConfirm: () => { const r = A.approveMilestone(contractId, msId); finish(r, 'Milestone approved'); }
    });
  }
  function revise(contractId, msId) {
    const m = S.contract(contractId).milestones.find((x) => x.id === msId);
    formModal({
      title: 'Request a revision', subtitle: m.title, label: 'Request Revision',
      body: U.field('note', 'What needs to be revised?', U.textarea('note', '', { rows: 4, maxlength: 600 }), { required: true }),
      submit(v, form) {
        if (!U.showErrors(form, v.note.length < 10 ? { note: 'Explain the revision in at least 10 characters.' } : {})) return false;
        finish(A.requestRevision(contractId, msId, v.note), 'Revision requested', 'info');
        return true;
      }
    });
  }
  WB.action('approve-work', (el) => approve(el.dataset.id, el.dataset.ms));
  WB.action('revise-work', (el) => revise(el.dataset.id, el.dataset.ms));
  WB.action('review-work', (el) => {
    const k = S.contract(el.dataset.id);
    const m = k.milestones.find((x) => x.status === 'Submitted');
    if (!m) return U.toast('Nothing to review', 'info');
    const modal = U.modal({
      title: 'Review submitted work', subtitle: `${S.worker(k.workerId).name} · ${k.title}`,
      body: `<div class="rounded-xl bg-slate-50 border border-slate-200 p-4">${U.dl([['Milestone', m.title], ['Value', U.money(m.amount)], ['Due', U.date(m.dueDate)], ['Submitted', U.dateTime(m.submission.at)]])}</div><h3 class="mt-4 text-xs font-semibold text-slate-500">Worker’s notes</h3><p class="mt-1 text-sm whitespace-pre-line break-words">${esc(m.submission.note)}</p>${m.submission.link ? `<p class="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-600 break-all">${icon('paperclip')}${esc(m.submission.link)}</p>` : ''}`,
      footer: `${btn('Close', { variant: 'ghost', data: { close: '1' } })}${btn('Request Revision', { icon: 'rotate-ccw', data: { rev: '1' } })}${btn('Approve Work', { variant: 'primary', icon: 'check', data: { ok: '1' } })}`
    });
    modal.footer.querySelector('[data-rev]').addEventListener('click', () => { modal.close(); revise(k.id, m.id); });
    modal.footer.querySelector('[data-ok]').addEventListener('click', () => { modal.close(); finish(A.approveMilestone(k.id, m.id), 'Milestone approved'); });
    return modal;
  });

  WB.action('complete-contract', (el) => {
    const k = S.contract(el.dataset.id);
    U.confirm({ title: 'Complete this contract?', message: k.title, confirmLabel: 'Complete Contract', onConfirm: () => finish(A.completeContract(k.id), 'Contract completed') });
  });

  WB.action('amend', (el) => {
    const k = S.contract(el.dataset.id);
    if (k.amendment) return U.toast('A revision request is already waiting for a response.', 'info');
    return formModal({
      title: 'Request a contract revision', subtitle: k.title, label: 'Send Request',
      body: U.field('note', 'What would you like to revise?', U.textarea('note', '', { rows: 4, maxlength: 600, placeholder: 'e.g. Extend the completion date by one week.' }), { required: true }),
      submit(v, form) {
        if (!U.showErrors(form, v.note.length < 10 ? { note: 'Explain the revision in at least 10 characters.' } : {})) return false;
        finish(A.requestAmendment(k.id, v.note), 'Request sent');
        return true;
      }
    });
  });

  WB.action('resolve-amend', (el) => {
    const k = S.contract(el.dataset.id);
    formModal({
      title: 'Respond to revision request', subtitle: k.amendment.note, label: 'Send Response',
      body: `${U.field('reply', 'Your response', U.textarea('reply', '', { rows: 3, maxlength: 600 }), { required: true })}${U.field('endDate', 'Completion date', U.input('endDate', k.endDate, { type: 'date', min: k.startDate }), {})}`,
      submit(v, form) {
        const e = {};
        if (v.reply.length < 5) e.reply = 'Write a short response.';
        if (v.endDate && v.endDate < k.startDate) e.endDate = 'Completion cannot be before the start date.';
        if (!U.showErrors(form, e)) return false;
        finish(A.resolveAmendment(k.id, v.reply, v.endDate !== k.endDate ? v.endDate : ''), 'Response sent');
        return true;
      }
    });
  });
})();
