/* Offers, agreements, milestones and contract management for both roles. */
(function () {
  const WB = window.WB;
  const U = WB.ui;
  const K = WB.constants;
  const { state, get: S, do: A, LIVE_CONTRACT } = WB.store;
  const { esc, btn, icon, c } = U;

  const DISCLAIMER = 'Not legally binding. No payment is processed.';
  /* Hires live under "My Jobs" for workers and "My Workers" for contractors. */
  const listName = () => (state.session.role === 'worker' ? 'My Jobs' : 'My Workers');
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
      ['Start', 'Site ready and materials checked.', 0.1],
      ['Half done', 'About half of the work is done.', 0.55],
      ['All done', 'All work done and ready to check.', 1]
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
      if (k) { if (k.status === 'Draft') existing = k; else return WB.nav(`#/contractor/contracts/${k.id}`); }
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
      return U.modal({ title: 'Send Offer', body: U.notice(S.activeJobsOf(me.id).length ? `${w.name} is already covered on all your active jobs.` : 'Publish a job first.', 'amber', 'briefcase'), footer: `${btn('Close', { data: { close: '1' } })}${btn('Post a New Job', { variant: 'primary', href: '#/contractor/post-job' })}` });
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

    let moreOpen = false;
    const msRow = (x, i) => `<div class="rounded-xl border border-slate-200 p-3" data-ms>
      <div class="flex items-center justify-between mb-2"><span class="text-xs font-semibold text-slate-500">Step ${i + 1}</span><button type="button" data-ms-remove="${i}" class="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline">${icon('trash-2', 'w-3.5 h-3.5')}Remove</button></div>
      <div class="grid sm:grid-cols-[1fr_160px_130px] gap-2">
        <input class="${c.input}" data-k="title" value="${esc(x.title)}" placeholder="Title" aria-label="Step ${i + 1} title" maxlength="80">
        <input class="${c.input}" data-k="dueDate" type="date" value="${esc(x.dueDate)}" aria-label="Step ${i + 1} due date">
        <input class="${c.input}" data-k="amount" type="number" min="0" step="any" value="${esc(x.amount || '')}" placeholder="Amount ₹" aria-label="Step ${i + 1} amount in US dollars">
        <input class="${c.input} sm:col-span-3" data-k="description" value="${esc(x.description)}" placeholder="What is done in this step?" aria-label="Step ${i + 1} description" maxlength="200">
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
        el.textContent = diff === 0 ? `Total ${U.money(sum)} · matches the pay` : `Total ${U.money(sum)} · ${U.money(Math.abs(diff))} ${diff > 0 ? 'left' : 'over'}`;
        el.className = `text-xs font-medium ${diff === 0 ? 'text-emerald-700' : 'text-amber-700'}`;
      } else {
        el.textContent = data.milestones.length ? `Estimated ${U.money(sum)}` : '';
        el.className = 'text-xs text-slate-500';
      }
    }

    function form() {
      const prev = m.body.querySelector('#offer-more');
      if (prev) moreOpen = prev.open;
      const per = { Hourly: 'per hour', Daily: 'per day', 'Fixed price': 'total' }[data.paymentType];
      const fixed = data.paymentType === 'Fixed price';
      const steps = `<fieldset data-field="milestones">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2"><legend class="text-sm font-semibold">Work steps${fixed ? '' : ' <span class="font-normal text-slate-400">(optional)</span>'}</legend>
              <div class="flex gap-2">${fixed && data.milestones.length ? btn('Split evenly', { size: 'sm', variant: 'ghost', data: { 'ms-split': '1' } }) : ''}${btn('Add step', { size: 'sm', icon: 'plus', data: { 'ms-add': '1' } })}</div></div>
            <div class="space-y-2">${data.milestones.map(msRow).join('')}</div>
            <p id="ms-sum" class="mt-2"></p>
            <p class="mt-1 text-xs font-medium text-red-600 hidden" data-error="milestones" role="alert"></p>
          </fieldset>`;
      m.set({
        title: revising ? 'Change Offer' : 'Send Offer', subtitle: w.name,
        body: `<form id="offer-form" novalidate class="space-y-4">
          ${revising && existing.changeRequest ? U.notice(`${w.name} asked: ${existing.changeRequest.note}${existing.changeRequest.proposedRate ? ` (asks ${U.rate(existing.changeRequest.proposedRate, existing.paymentType)})` : ''}`, 'violet', 'message-square-diff') : ''}
          <div class="grid sm:grid-cols-2 gap-4">
            ${lockJob ? `<div class="sm:col-span-2 rounded-xl bg-slate-50 px-4 py-3"><div class="text-xs font-medium text-slate-500">Job</div><div class="font-semibold">${esc(S.job(data.jobId).title)}</div></div>` : U.field('jobSelect', 'Job', U.select('jobSelect', eligible.map((j) => [j.id, j.title]), data.jobId), { required: true, cls: 'sm:col-span-2' })}
            ${U.field('paymentType', 'Paid by', U.select('paymentType', K.PAYMENT_TYPES, data.paymentType), { required: true })}
            ${U.field('rate', fixed ? 'Total pay (₹)' : `Pay (₹ ${per})`, U.input('rate', data.rate, { type: 'number', min: 1, step: 'any' }), { required: true, hint: data.suggested ? `${w.name.split(' ')[0]} asked for ${U.money(data.suggested)}` : '' })}
            ${U.field('startDate', 'Start', U.input('startDate', data.startDate, { type: 'date' }), { required: true })}
            ${U.field('endDate', 'Finish by', U.input('endDate', data.endDate, { type: 'date' }), { required: true })}
          </div>
          ${U.more('More details (optional)', `<div class="space-y-4">
            ${U.field('title', 'Title', U.input('title', data.title, { maxlength: 100 }), { required: true })}
            ${U.field('description', 'The work', U.textarea('description', data.description, { rows: 2 }), { required: true })}
            <div class="grid sm:grid-cols-2 gap-4">
              ${U.field('scope', 'Included', U.textarea('scope', data.scope, { rows: 3 }), { optional: true })}
              ${U.field('deliverables', 'Finished result', U.textarea('deliverables', (data.deliverables || []).join('\n'), { rows: 3, placeholder: 'One per line' }), { optional: true })}
            </div>
            ${steps}
            ${U.field('terms', 'Other terms', U.textarea('terms', data.terms, { rows: 2 }), { optional: true })}
          </div>`, { id: 'offer-more', icon: 'list', open: moreOpen })}
          ${finePrint()}
        </form>`,
        footer: `${btn('Cancel', { variant: 'ghost', data: { close: '1' } })}<span class="hidden sm:block flex-1"></span>${btn('Save Draft', { icon: 'save', data: { draft: '1' } })}${btn('Check Offer', { variant: 'primary', data: { review: '1' } })}`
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
      m.footer.querySelector('[data-review]').addEventListener('click', () => {
        read();
        data.milestones.forEach((x) => { if (x.dueDate && data.startDate && data.endDate && (x.dueDate < data.startDate || x.dueDate > data.endDate)) x.dueDate = x.dueDate < data.startDate ? data.startDate : data.endDate; });
        if (check()) review();
      });
      m.footer.querySelector('[data-draft]').addEventListener('click', () => {
        read();
        if (!data.title) return U.showErrors(f, { title: 'Add a title before saving.' });
        const r = A.saveOffer(payload(), false);
        if (!r.ok) return U.toast(r.error, 'error');
        m.close(); WB.refresh();
        return U.toast('Draft saved');
      });
    }

    function check() {
      const f = m.body.querySelector('#offer-form');
      const e = {};
      if (!(Number(data.rate) > 0)) e.rate = 'Enter the pay.';
      if (!data.startDate) e.startDate = 'Choose a start date.';
      if (!data.endDate) e.endDate = 'Choose a finish date.';
      else if (data.endDate < data.startDate) e.endDate = 'Finish cannot be before the start.';
      else if (data.endDate < U.todayStr()) e.endDate = 'Choose today or a later date.';
      if (!data.title) e.title = 'Add a title.';
      if (!data.description) e.description = 'Say what the work is.';
      const fixed = data.paymentType === 'Fixed price';
      if (fixed && !data.milestones.length) e.milestones = 'A fixed price needs at least one step.';
      else if (data.milestones.some((x) => !x.title || !x.dueDate)) e.milestones = 'Every step needs a name and a date.';
      else if (data.milestones.some((x) => x.dueDate < data.startDate || x.dueDate > data.endDate)) e.milestones = 'Step dates must be between the start and finish dates.';
      else if (fixed && data.milestones.some((x) => !(Number(x.amount) > 0))) e.milestones = 'Every step needs an amount.';
      else if (fixed && Math.abs(data.milestones.reduce((n, x) => n + Number(x.amount), 0) - Number(data.rate)) > 0.01) e.milestones = 'Step amounts must add up to the total pay.';
      return U.showErrors(f, e);
    }

    function payload() {
      const out = Object.assign({}, data, { id: existing ? existing.id : undefined, rate: Number(data.rate), workerId, contractorId: me.id });
      ['workerName', 'contractorName', 'suggested', 'history', 'createdAt', 'status', 'updatedAt'].forEach((k) => delete out[k]);
      let ms = data.milestones.map((x) => Object.assign({}, x, { amount: Number(x.amount) || 0 }));
      if (!ms.length) {
        const estimate = data.paymentType === 'Fixed price' ? Number(data.rate) : Number(data.rate) * (data.paymentType === 'Hourly' ? 8 : 1) * workdays(data.startDate || U.todayStr(), data.endDate || U.todayStr(7));
        ms = [{ title: 'Whole job', description: 'All the agreed work is done.', dueDate: data.endDate, amount: Math.round(estimate) || 0 }];
      }
      ms.forEach((x) => { if (x.dueDate < data.startDate || x.dueDate > data.endDate) x.dueDate = x.dueDate < data.startDate ? data.startDate : data.endDate; });
      ms.sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
      out.milestones = ms.map((x, i) => Object.assign(x, { id: `m${i + 1}` }));
      return out;
    }

    function review() {
      const p = payload();
      m.set({
        title: 'Check offer', subtitle: w.name,
        body: `<div class="space-y-4">${keyFacts(p)}${milestoneSummary(p)}${U.more('Full agreement', agreement(Object.assign({}, p, { workerId, contractorId: me.id })), { icon: 'file-text' })}${finePrint()}</div>`,
        footer: `${btn('Back', { data: { back: '1' } })}${btn(revising ? 'Send New Offer' : 'Send Offer', { variant: 'primary', icon: 'send', data: { send: '1' } })}`
      });
      m.footer.querySelector('[data-back]').addEventListener('click', form);
      m.footer.querySelector('[data-send]').addEventListener('click', (e) => U.busy(e.currentTarget, () => {
        const r = A.saveOffer(p, true);
        m.close();
        if (!r.ok) return U.toast(r.error, 'error');
        WB.nav(`#/contractor/contracts/${r.contract.id}`);
        return U.toast('Offer sent');
      }));
    }
    form();
    return m;
  }

  WB.action('offer', (el) => openOffer({ workerId: el.dataset.id, jobId: el.dataset.job || '' }));
  WB.action('offer-edit', (el) => openOffer({ contractId: el.dataset.id }));

  /* ================= Shared agreement view ================= */
  function keyFacts(k) {
    return `<div class="rounded-xl bg-slate-50 border border-slate-200 p-4">${U.dl([['Job', S.job(k.jobId).title], ['Worker', S.worker(k.workerId).name], ['Pay', U.rate(k.rate, k.paymentType)], ['Dates', `${U.date(k.startDate)} – ${U.date(k.endDate)}`]], 'grid-cols-2')}</div>`;
  }
  function agreement(k) {
    const block = (title, body) => `<section><h3 class="text-sm font-semibold mb-1.5">${title}</h3>${body}</section>`;
    const text = (t) => `<p class="text-sm text-slate-700 whitespace-pre-line break-words">${esc(t)}</p>`;
    return `<div class="space-y-4">
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-4">${U.dl([['Title', k.title], ['Company', S.contractor(k.contractorId).company], ['Worker', S.worker(k.workerId).name], ['Pay', U.rate(k.rate, k.paymentType)], ['Start', U.date(k.startDate)], ['Finish by', U.date(k.endDate)]], 'grid-cols-2')}</div>
      ${k.description ? block('The work', text(k.description)) : ''}
      ${k.scope && k.scope !== k.description ? block('Included', text(k.scope)) : ''}
      ${k.deliverables && k.deliverables.length ? block('Finished result', U.bullets(k.deliverables)) : ''}
      ${k.terms ? block('Other terms', text(k.terms)) : ''}
    </div>`;
  }
  function milestoneSummary(k) {
    return `<section><h3 class="text-sm font-semibold mb-1.5">Work steps</h3><ul class="rounded-xl border border-slate-200 divide-y divide-slate-100">${k.milestones.map((m) => `<li class="flex justify-between gap-3 p-3"><div class="min-w-0"><div class="text-sm font-medium">${esc(m.title)}</div><div class="text-xs text-slate-500">By ${U.date(m.dueDate)}</div></div><div class="text-sm font-semibold">${U.money(m.amount)}</div></li>`).join('')}</ul></section>`;
  }

  /* ================= Offers & work list ================= */
  const DONE = ['Completed', 'Cancelled'];
  const path = () => (state.session.role === 'worker' ? 'worker' : 'contractor');

  /* Card: the job, who with, status, pay, the next step, one button. */
  function contractTile(k, role) {
    const isW = role === 'worker';
    const other = isW ? S.contractor(k.contractorId) : S.worker(k.workerId);
    const href = `#/${path()}/contracts/${k.id}`;
    const next = S.nextDue(k); const done = approvedCount(k); const total_ = k.milestones.length;
    const live = LIVE_CONTRACT.includes(k.status);
    const action = (label, o) => btn(label, Object.assign({ variant: 'soft', cls: 'flex-1' }, o));
    let main = null;
    if (isW) {
      if (k.status === 'Offer Sent') main = action('View Offer', { href });
      else if (live && k.milestones.some((m) => ['Pending', 'Revision Requested'].includes(m.status))) main = action(k.milestones.some((m) => m.status === 'Revision Requested') ? 'Send Again' : 'Mark as Done', { icon: 'check', action: 'submit-work', id: k.id });
    } else if (k.status === 'Draft') main = action('Continue Draft', { action: 'offer-edit', id: k.id });
    else if (k.status === 'Changes Requested') main = action('Change Offer', { action: 'offer-edit', id: k.id });
    else if (live && k.milestones.some((m) => m.status === 'Submitted')) main = action('Check Work', { icon: 'clipboard-check', action: 'review-work', id: k.id });
    else if (live && done === total_) main = action('Finish Job', { icon: 'badge-check', action: 'complete-contract', id: k.id });
    const note = k.status === 'Cancelled' ? 'Cancelled'
      : k.status === 'Completed' ? `Finished ${U.date(k.completedAt)}`
        : ['Offer Sent', 'Draft', 'Changes Requested'].includes(k.status) ? `Starts ${U.date(k.startDate)}`
          : next ? `Next: ${esc(next.title)} · ${U.date(next.dueDate)}` : 'Ready to finish';
    return U.card({
      href, lead: U.avatar(other, 'md'), title: k.title, sub: esc(other.company || other.name),
      corner: U.badge(k.status),
      price: U.rate(k.rate, k.paymentType), note,
      extra: live ? U.steps(done, total_, `${done} of ${total_} steps done`) : '',
      actions: main || btn('View', { variant: 'secondary', href, cls: 'flex-1' })
    });
  }

  function listPage(role, query) {
    const me = S.me();
    const all = S.contractsFor(role, me.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const finished = ['Done', 'Completed', 'Cancelled'].includes(query.tab);
    const list = all.filter((k) => DONE.includes(k.status) === finished);
    const w = role === 'worker';
    const empty = finished
      ? U.emptyCard('badge-check', 'No finished jobs yet')
      : U.emptyCard('hard-hat', w ? 'No offers or work yet' : 'No one hired yet', '', btn(w ? 'Find Jobs' : 'Find Workers', { variant: 'primary', href: w ? '#/worker/jobs' : '#/contractor/workers' }));
    const html = `
      ${U.pageHeader(listName())}
      ${WB.hub(w ? 'worker' : 'hired', finished ? 'done' : 'working')}
      ${list.length ? U.grid(list.map((k) => contractTile(k, role))) : empty}`;
    return { title: listName(), nav: 'contracts', html };
  }
  WB.page('worker/contracts', (p, q) => listPage('worker', q));
  WB.page('contractor/contracts', (p, q) => listPage('contractor', q));

  /* ================= Contract detail ================= */
  function milestoneCard(k, m, i, role) {
    const live = LIVE_CONTRACT.includes(k.status);
    const actions = [];
    // Only the next open step gets a button, so the order of the work is clear. A fix always can.
    const next = k.milestones.find((x) => x.status === 'Pending');
    const mine = m.status === 'Revision Requested' || (m.status === 'Pending' && next && next.id === m.id);
    if (live && role === 'worker' && mine) actions.push(btn(m.status === 'Revision Requested' ? 'Send Again' : 'Mark as Done', { variant: 'primary', icon: 'check', action: 'submit-work', id: k.id, data: { ms: m.id } }));
    if (live && role === 'contractor' && m.status === 'Submitted') {
      actions.push(btn('Approve Work', { variant: 'primary', icon: 'check', action: 'approve-work', id: k.id, data: { ms: m.id } }));
      actions.push(btn('Ask for Fix', { icon: 'rotate-ccw', action: 'revise-work', id: k.id, data: { ms: m.id } }));
    }
    const shown = k.status === 'Draft' || k.status === 'Offer Sent' || k.status === 'Changes Requested' || k.status === 'Cancelled';
    return `<li class="p-4">
      <div class="flex items-start gap-3">
        <span class="w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${m.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}">${m.status === 'Approved' ? icon('check') : i + 1}</span>
        <div class="flex-1 min-w-0">
          <div class="flex flex-wrap items-start justify-between gap-2"><h3 class="text-sm font-semibold">${esc(m.title)}</h3>${shown ? '<span class="text-xs font-medium text-slate-500">Not started</span>' : U.badge(m.status, m.status === 'Pending' ? 'To do' : '')}</div>
          <p class="mt-1 text-sm text-slate-600">By <b class="text-ink">${U.date(m.dueDate)}</b> · <b class="text-ink">${U.money(m.amount)}</b>${k.paymentType === 'Fixed price' ? '' : ' (about)'}${m.approvedAt ? ` · Approved ${U.date(m.approvedAt)}` : ''}</p>
          ${m.submission ? `<div class="mt-2 rounded-[10px] bg-slate-50 border border-slate-100 p-3"><div class="text-xs font-medium text-slate-500">Sent ${U.ago(m.submission.at)}</div>${m.submission.note ? `<p class="mt-1 text-sm break-words">${esc(m.submission.note)}</p>` : ''}${m.submission.link ? `<p class="mt-1 inline-flex items-center gap-1 text-xs text-slate-600 break-all">${icon('paperclip', 'w-3.5 h-3.5')}${esc(m.submission.link)}</p>` : ''}</div>` : ''}
          ${m.status === 'Revision Requested' && m.revisionNote ? `<div class="mt-2">${U.notice(`Fix needed: ${m.revisionNote}`, 'amber', 'rotate-ccw')}</div>` : ''}
          ${actions.length ? `<div class="mt-3 flex flex-col sm:flex-row gap-2">${actions.join('')}</div>` : ''}
        </div>
      </div>
    </li>`;
  }

  function statusPanel(k, role) {
    const w = S.worker(k.workerId); const f = S.contractor(k.contractorId);
    const panel = (tone, ic, title, text, actions) => `<div class="rounded-xl border p-4 sm:p-5 ${tone === 'indigo' ? 'bg-brand-50 border-brand-200' : tone === 'amber' ? 'bg-amber-50 border-amber-200' : tone === 'green' ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-100 border-slate-200'}"><div class="flex gap-3"><span class="mt-0.5">${icon(ic, 'w-5 h-5')}</span><div class="flex-1 min-w-0"><h2 class="text-sm font-semibold">${esc(title)}</h2>${text ? `<p class="mt-0.5 text-sm text-slate-700 break-words">${esc(text)}</p>` : ''}${actions ? `<div class="mt-3 flex flex-col sm:flex-row sm:flex-wrap gap-2">${actions}</div>` : ''}</div></div></div>`;
    const out = [];
    const isW = role === 'worker';
    if (k.status === 'Draft') out.push(panel('gray', 'file-pen', 'Draft — not sent yet', '', `${btn('Continue', { variant: 'primary', action: 'offer-edit', id: k.id })}${btn('Delete Draft', { variant: 'dangerOutline', action: 'withdraw-offer', id: k.id })}`));
    if (k.status === 'Offer Sent') {
      out.push(isW
        ? panel('indigo', 'file-signature', `${f.company} sent you an offer`, `${U.rate(k.rate, k.paymentType)} · ${U.date(k.startDate)} – ${U.date(k.endDate)}`, `${btn('Accept Offer', { variant: 'primary', size: 'lg', icon: 'check', action: 'accept-offer', id: k.id })}${btn('Ask for Changes', { icon: 'message-square-diff', action: 'request-changes', id: k.id })}${btn('Say No', { variant: 'dangerOutline', icon: 'x', action: 'decline-offer', id: k.id })}`)
        : panel('indigo', 'clock', `Waiting for ${w.name.split(' ')[0]} to answer`, '', btn('Cancel Offer', { variant: 'dangerOutline', action: 'withdraw-offer', id: k.id })));
    }
    if (k.status === 'Changes Requested' && k.changeRequest) {
      const note = `“${k.changeRequest.note}”${k.changeRequest.proposedRate ? ` Asks for ${U.rate(k.changeRequest.proposedRate, k.paymentType)}.` : ''}`;
      out.push(isW
        ? panel('amber', 'message-square-diff', 'You asked for changes', note, btn('Message', { icon: 'message-circle', action: 'contract-message', id: k.id }))
        : panel('amber', 'message-square-diff', `${w.name} asked for changes`, note, `${btn('Change Offer', { variant: 'primary', action: 'offer-edit', id: k.id })}${btn('Message', { icon: 'message-circle', action: 'contract-message', id: k.id })}${btn('Cancel Offer', { variant: 'dangerOutline', action: 'withdraw-offer', id: k.id })}`));
    }
    if (LIVE_CONTRACT.includes(k.status)) {
      const submitted = k.milestones.filter((m) => m.status === 'Submitted');
      const allDone = k.milestones.every((m) => m.status === 'Approved');
      if (k.amendment) {
        out.push(isW
          ? panel('amber', 'calendar-clock', 'You asked to change the plan', `“${k.amendment.note}”`)
          : panel('amber', 'calendar-clock', `${w.name} wants to change the plan`, `“${k.amendment.note}”`, btn('Reply', { variant: 'primary', action: 'resolve-amend', id: k.id })));
      }
      if (allDone) {
        out.push(isW
          ? panel('green', 'badge-check', 'All work approved', 'Waiting for the company to finish the job.')
          : panel('green', 'badge-check', 'All work approved', '', btn('Finish Job', { variant: 'primary', icon: 'badge-check', action: 'complete-contract', id: k.id })));
      } else if (submitted.length) {
        out.push(isW
          ? panel('indigo', 'clock', 'Waiting for approval', submitted[0].title)
          : panel('indigo', 'clipboard-check', `${w.name.split(' ')[0]} finished work`, submitted[0].title, btn('Check Work', { variant: 'primary', action: 'review-work', id: k.id })));
      } else if (k.status === 'Revision Requested') {
        const m = k.milestones.find((x) => x.status === 'Revision Requested');
        out.push(isW
          ? panel('amber', 'rotate-ccw', 'Fix needed', m.revisionNote ? `${m.title}: ${m.revisionNote}` : m.title, btn('Send Again', { variant: 'primary', action: 'submit-work', id: k.id, data: { ms: m.id } }))
          : panel('amber', 'clock', 'Waiting for the fix', m.title));
      }
    }
    if (k.status === 'Completed') out.push(panel('green', 'badge-check', 'Job finished', `${U.date(k.completedAt)} · ${U.money(approvedSum(k))}`));
    if (k.status === 'Cancelled') out.push(panel('gray', 'ban', 'Cancelled', k.cancelReason || ''));
    return out.join('');
  }

  function detail(role, id) {
    const me = S.me();
    const k = S.contract(id);
    const mine = k && (role === 'worker' ? k.workerId === me.id && k.status !== 'Draft' : k.contractorId === me.id);
    if (!mine) return WB.notFound('That job was not found.', `#/${path()}/contracts`, `Back to ${listName()}`);
    const other = role === 'worker' ? S.contractor(k.contractorId) : S.worker(k.workerId);
    const live = LIVE_CONTRACT.includes(k.status);
    const done = approvedCount(k);
    const html = `
      ${U.back(`#/${path()}/contracts`, `Back to ${listName()}`)}
      ${U.pageHeader(k.title, `${other.company || other.name} · ${U.rate(k.rate, k.paymentType)}`, `<span class="self-start sm:self-center">${U.badge(k.status)}</span>`, { show: true })}
      <div class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div class="space-y-5 min-w-0">
          ${statusPanel(k, role)}
          <section class="${c.card}">
            <div class="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-3 border-b border-slate-100"><h2 class="font-semibold">Work steps</h2><span class="text-xs font-medium text-slate-500">${done} of ${k.milestones.length} done</span></div>
            <ol class="divide-y divide-slate-100">${k.milestones.map((m, i) => milestoneCard(k, m, i, role)).join('')}</ol>
          </section>
          <details class="${c.card} group" ${['Offer Sent', 'Changes Requested', 'Draft'].includes(k.status) ? 'open' : ''}><summary class="flex items-center justify-between gap-3 p-4 sm:px-5 cursor-pointer list-none font-semibold">Agreement details<span class="text-slate-400 transition-transform group-open:rotate-180">${icon('chevron-down')}</span></summary><div class="px-4 sm:px-5 pb-4 sm:pb-5 space-y-4">${agreement(k)}${finePrint()}</div></details>
        </div>
        <aside class="space-y-5">
          ${U.section('Money', `${U.dl([[k.paymentType === 'Fixed price' ? 'Total' : 'About', U.money(total(k))], [role === 'worker' ? 'Earned so far' : 'Approved so far', U.money(approvedSum(k))]])}
            <div class="mt-4">${U.meter(Math.round((done / k.milestones.length) * 100), 'Work steps done')}</div>
            <div class="mt-4 flex flex-col gap-2">
              ${btn('Message', { icon: 'message-circle', action: 'contract-message', id: k.id })}
              ${role === 'worker' && live ? btn('Ask to Change Plan', { variant: 'ghost', icon: 'calendar-clock', action: 'amend', id: k.id }) : ''}
              ${btn('View Job', { variant: 'ghost', icon: 'briefcase', href: `#/${path()}/jobs/${k.jobId}` })}
            </div>`)}
          ${U.more('History', `<ol class="space-y-3">${k.history.slice().reverse().map((h) => `<li class="flex gap-3"><span class="mt-1.5 w-2 h-2 rounded-full bg-brand-500 shrink-0"></span><div><div class="text-sm">${esc(h.text)}</div><div class="text-xs text-slate-500">${U.dateTime(h.at)}</div></div></li>`).join('')}</ol>`, { icon: 'history', cls: 'bg-white' })}
        </aside>
      </div>`;
    return { title: listName(), nav: 'contracts', html };
  }
  WB.page('worker/contracts/:id', ({ id }) => detail('worker', id));
  WB.page('contractor/contracts/:id', ({ id }) => detail('contractor', id));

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
      title: 'Ask for changes', subtitle: k.title, label: 'Send',
      body: `${U.field('note', 'What should change?', U.textarea('note', '', { rows: 3, maxlength: 600, placeholder: 'e.g. Start one week later' }), { required: true })}${U.field('rate', 'Pay you want (₹)', U.input('rate', '', { type: 'number', min: 1, step: 'any', placeholder: String(k.rate) }), { optional: true })}`,
      submit(v, form) {
        const e = {};
        if (v.note.length < 3) e.note = 'Write what should change.';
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
      title: 'Say no to this offer?', subtitle: k.title, label: 'Say No', danger: true,
      body: `<p class="text-sm text-slate-600">This cannot be undone.</p>${U.field('reason', 'Reason', U.textarea('reason', '', { rows: 2, maxlength: 300 }), { optional: true })}`,
      submit(v) { finish(A.declineOffer(k.id, v.reason), 'Offer declined', 'info'); return true; }
    });
  });

  WB.action('withdraw-offer', (el) => {
    const k = S.contract(el.dataset.id);
    const draft = k.status === 'Draft';
    U.confirm({ title: draft ? 'Delete this draft?' : 'Cancel this offer?', message: draft ? k.title : `${S.worker(k.workerId).name} will not be able to accept it.`, confirmLabel: draft ? 'Delete Draft' : 'Cancel Offer', cancelLabel: 'Keep', danger: true, onConfirm: () => finish(A.withdrawOffer(k.id), draft ? 'Draft deleted' : 'Offer cancelled', 'info') });
  });

  WB.action('submit-work', (el) => {
    const k = S.contract(el.dataset.id);
    const open = k.milestones.filter((m) => ['Pending', 'Revision Requested'].includes(m.status));
    if (!open.length) return U.toast('Nothing left to send', 'info');
    const chosen = open.find((m) => m.id === el.dataset.ms) || open.find((m) => m.status === 'Revision Requested') || open[0];
    const which = open.length > 1
      ? U.field('ms', 'Which step?', U.select('ms', open.map((m) => [m.id, `${m.title} — ${U.money(m.amount)}`]), chosen.id), { required: true })
      : `<input type="hidden" name="ms" value="${chosen.id}"><div class="rounded-xl bg-slate-50 px-4 py-3 flex items-center justify-between gap-3"><span class="font-semibold">${esc(chosen.title)}</span><span class="font-semibold">${U.money(chosen.amount)}</span></div>`;
    return formModal({
      title: 'Mark work as done', subtitle: k.title, label: 'Send for Approval',
      body: `${which}${U.field('note', 'Note', U.textarea('note', '', { rows: 3, maxlength: 800, placeholder: 'e.g. All lights installed and tested' }), { optional: true })}${U.field('link', 'Photo or file name', U.input('link', '', { placeholder: 'e.g. site-photos.zip', maxlength: 160 }), { optional: true })}`,
      submit(v) {
        finish(A.submitMilestone(k.id, v.ms, v.note || 'Work done.', v.link), 'Sent for approval');
        return true;
      }
    });
  });

  function approve(contractId, msId) {
    const k = S.contract(contractId);
    const m = k.milestones.find((x) => x.id === msId);
    U.confirm({
      title: 'Approve this work?', message: `${m.title} · ${U.money(m.amount)}`, confirmLabel: 'Approve Work',
      onConfirm: () => { const r = A.approveMilestone(contractId, msId); finish(r, 'Work approved'); }
    });
  }
  function revise(contractId, msId) {
    const m = S.contract(contractId).milestones.find((x) => x.id === msId);
    formModal({
      title: 'Ask for a fix', subtitle: m.title, label: 'Send',
      body: U.field('note', 'What needs fixing?', U.textarea('note', '', { rows: 3, maxlength: 600, placeholder: 'e.g. Two lights in the back room do not work' }), { required: true }),
      submit(v, form) {
        if (!U.showErrors(form, v.note.length < 3 ? { note: 'Write what needs fixing.' } : {})) return false;
        finish(A.requestRevision(contractId, msId, v.note), 'Fix asked', 'info');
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
      title: 'Check work', subtitle: `${S.worker(k.workerId).name} · ${k.title}`,
      body: `<div class="rounded-xl bg-slate-50 border border-slate-200 p-4">${U.dl([['Step', m.title], ['Amount', U.money(m.amount)], ['Sent', U.dateTime(m.submission.at)]])}</div>${m.submission.note ? `<h3 class="mt-4 text-xs font-medium text-slate-500">Note</h3><p class="mt-1 text-sm whitespace-pre-line break-words">${esc(m.submission.note)}</p>` : ''}${m.submission.link ? `<p class="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-600 break-all">${icon('paperclip')}${esc(m.submission.link)}</p>` : ''}`,
      footer: `${btn('Close', { variant: 'ghost', data: { close: '1' } })}${btn('Ask for Fix', { icon: 'rotate-ccw', data: { rev: '1' } })}${btn('Approve Work', { variant: 'primary', icon: 'check', data: { ok: '1' } })}`
    });
    modal.footer.querySelector('[data-rev]').addEventListener('click', () => { modal.close(); revise(k.id, m.id); });
    modal.footer.querySelector('[data-ok]').addEventListener('click', () => { modal.close(); finish(A.approveMilestone(k.id, m.id), 'Work approved'); });
    return modal;
  });

  WB.action('complete-contract', (el) => {
    const k = S.contract(el.dataset.id);
    U.confirm({ title: 'Finish this job?', message: k.title, confirmLabel: 'Finish Job', onConfirm: () => finish(A.completeContract(k.id), 'Job finished') });
  });

  WB.action('amend', (el) => {
    const k = S.contract(el.dataset.id);
    if (k.amendment) return U.toast('You already asked. Waiting for an answer.', 'info');
    return formModal({
      title: 'Ask to change the plan', subtitle: k.title, label: 'Send',
      body: U.field('note', 'What should change?', U.textarea('note', '', { rows: 3, maxlength: 600, placeholder: 'e.g. I need one more week' }), { required: true }),
      submit(v, form) {
        if (!U.showErrors(form, v.note.length < 3 ? { note: 'Write what should change.' } : {})) return false;
        finish(A.requestAmendment(k.id, v.note), 'Request sent');
        return true;
      }
    });
  });

  WB.action('resolve-amend', (el) => {
    const k = S.contract(el.dataset.id);
    formModal({
      title: 'Reply', subtitle: k.amendment.note, label: 'Send',
      body: `${U.field('reply', 'Your answer', U.textarea('reply', '', { rows: 3, maxlength: 600, placeholder: 'e.g. OK, one more week is fine' }), { required: true })}${U.field('endDate', 'Finish by', U.input('endDate', k.endDate, { type: 'date', min: k.startDate }), {})}`,
      submit(v, form) {
        const e = {};
        if (v.reply.length < 2) e.reply = 'Write a short answer.';
        if (v.endDate && v.endDate < k.startDate) e.endDate = 'Finish cannot be before the start.';
        if (!U.showErrors(form, e)) return false;
        finish(A.resolveAmendment(k.id, v.reply, v.endDate !== k.endDate ? v.endDate : ''), 'Answer sent');
        return true;
      }
    });
  });
})();
