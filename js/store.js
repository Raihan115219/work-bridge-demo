/* Single source of truth. Both roles read and write the same state; every
   workflow action lives here so the two sides can never drift apart. */
(function () {
  const WB = window.WB;
  const DATA_KEY = 'workbridge.data.v2'; // v2: amounts in rupees
  const SESSION_KEY = 'workbridge.session';
  const ACCOUNTS = { worker: 'w1', contractor: 'c1' };

  const now = () => new Date().toISOString();
  const uid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const ok = (extra) => Object.assign({ ok: true }, extra || {});
  const fail = (error) => ({ ok: false, error });

  const OPEN_CONTRACT = ['Draft', 'Offer Sent', 'Changes Requested', 'Active', 'Work Submitted', 'Revision Requested'];
  const LIVE_CONTRACT = ['Active', 'Work Submitted', 'Revision Requested'];

  function load() {
    try {
      const raw = localStorage.getItem(DATA_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data && data.version === 2) return data;
      }
    } catch (e) { console.warn('WorkBridge: saved data could not be read, reseeding.', e); }
    return WB.seed();
  }

  function loadSession() {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY) || 'null');
      if (s && ACCOUNTS[s.role]) return { role: s.role, userId: ACCOUNTS[s.role] };
    } catch (e) { /* ignore */ }
    return { role: null, userId: null };
  }

  const state = Object.assign(load(), { session: loadSession() });

  let storageWarned = false;
  function save() {
    try {
      const { session, ...data } = state;
      localStorage.setItem(DATA_KEY, JSON.stringify(data));
    } catch (e) {
      if (!storageWarned && WB.ui) WB.ui.toast('Your browser blocked saving. Changes will be lost on refresh.', 'error');
      storageWarned = true;
    }
  }

  /* ---------- selectors ---------- */
  const byId = (list, id) => list.find((x) => x.id === id) || null;
  const S = {
    worker: (id) => byId(state.workers, id),
    contractor: (id) => byId(state.contractors, id),
    job: (id) => byId(state.jobs, id),
    application: (id) => byId(state.applications, id),
    invitation: (id) => byId(state.invitations, id),
    conversation: (id) => byId(state.conversations, id),
    contract: (id) => byId(state.contracts, id),
    me() { return state.session.role === 'worker' ? S.worker(state.session.userId) : S.contractor(state.session.userId); },
    partyName(role, id) { return role === 'worker' ? (S.worker(id) || {}).name : (S.contractor(id) || {}).company; },
    applicationsFor: (jobId) => state.applications.filter((a) => a.jobId === jobId),
    applicationOf: (workerId, jobId) => state.applications.find((a) => a.workerId === workerId && a.jobId === jobId) || null,
    jobsOf: (contractorId) => state.jobs.filter((j) => j.contractorId === contractorId),
    activeJobsOf: (contractorId) => state.jobs.filter((j) => j.contractorId === contractorId && j.status === 'Active'),
    publicJobs: () => state.jobs.filter((j) => j.status === 'Active'),
    contractsFor(role, id) { return state.contracts.filter((k) => (role === 'worker' ? k.workerId === id && k.status !== 'Draft' : k.contractorId === id)); },
    contractFor: (workerId, jobId) => state.contracts.find((k) => k.workerId === workerId && k.jobId === jobId && k.status !== 'Cancelled') || null,
    hiredFor: (jobId) => state.contracts.filter((k) => k.jobId === jobId && (LIVE_CONTRACT.includes(k.status) || k.status === 'Completed')).length,
    conversationsFor(role, id) {
      return state.conversations
        .filter((c) => (role === 'worker' ? c.workerId === id : c.contractorId === id))
        .sort((a, b) => S.lastActivity(b).localeCompare(S.lastActivity(a)));
    },
    findConversation: (workerId, contractorId, jobId) => state.conversations.find((c) => c.workerId === workerId && c.contractorId === contractorId && c.jobId === jobId) || null,
    messagesFor: (convId) => state.messages.filter((m) => m.conversationId === convId),
    lastMessage(convId) { const l = S.messagesFor(convId); return l[l.length - 1] || null; },
    lastActivity(c) { const m = S.lastMessage(c.id); return m ? m.at : c.createdAt; },
    unreadMessages(role, id) { return S.conversationsFor(role, id).reduce((n, c) => n + (c.unread[role] || 0), 0); },
    notificationsFor(role, id) { return state.notifications.filter((n) => n.role === role && n.userId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); },
    unreadNotifications(role, id) { return S.notificationsFor(role, id).filter((n) => !n.read).length; },
    pendingInvitations: (workerId) => state.invitations.filter((i) => i.workerId === workerId && i.status === 'Pending').length,
    isSaved: (workerId, jobId) => (state.savedJobs[workerId] || []).includes(jobId),
    conversationStatus(c) {
      const k = c.contractId && S.contract(c.contractId);
      if (k && !(k.status === 'Draft' && state.session.role === 'worker')) {
        if (k.status === 'Completed') return { label: 'Contract completed', open: true };
        if (k.status === 'Cancelled') return { label: 'Closed', open: false, reason: 'This offer was cancelled, so the discussion is read-only.' };
        if (k.status === 'Offer Sent' || k.status === 'Changes Requested') return { label: k.status === 'Offer Sent' ? 'Offer pending' : 'Changes requested', open: true };
        if (k.status !== 'Draft') return { label: 'Active contract', open: true };
      }
      const a = c.applicationId && S.application(c.applicationId);
      if (a) {
        if (a.status === 'Declined') return { label: 'Closed', open: false, reason: 'This application was declined, so the discussion is read-only.' };
        return { label: a.status, open: true };
      }
      const i = c.invitationId && S.invitation(c.invitationId);
      if (i) {
        if (i.status === 'Declined' || i.status === 'Withdrawn') return { label: 'Closed', open: false, reason: `This invitation was ${i.status.toLowerCase()}, so the discussion is read-only.` };
        return { label: 'Invitation pending', open: true };
      }
      return { label: 'Job inquiry', open: true };
    },
    nextDue(contract) { return contract.milestones.filter((m) => m.status !== 'Approved').sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] || null; },
    earningsThisMonth(workerId) {
      const d = new Date();
      return state.contracts.filter((k) => k.workerId === workerId).flatMap((k) => k.milestones)
        .filter((m) => m.status === 'Approved' && m.approvedAt && new Date(m.approvedAt).getMonth() === d.getMonth() && new Date(m.approvedAt).getFullYear() === d.getFullYear())
        .reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
    },
    profileCompletion(w) {
      const checks = [
        ['Professional title', !!w.title], ['Bio of at least 80 characters', (w.bio || '').length >= 80], ['Three or more skills', w.skills.length >= 3],
        ['Hourly and daily rate', w.hourlyRate > 0 && w.dailyRate > 0], ['Work history', w.workHistory.length > 0], ['Two or more portfolio projects', w.portfolio.length >= 2],
        ['A certification', w.certifications.length > 0]
      ];
      const done = checks.filter((c) => c[1]).length;
      return { percent: Math.round((done / checks.length) * 100), missing: checks.filter((c) => !c[1]).map((c) => c[0]) };
    },
    distance(a, b) {
      const p = WB.constants.CITIES[a]; const q = WB.constants.CITIES[b];
      if (!p || !q) return 999;
      const dx = (p[1] - q[1]) * 58; const dy = (p[0] - q[0]) * 69;
      return Math.round(Math.sqrt(dx * dx + dy * dy));
    }
  };

  /* ---------- internal mutators ---------- */
  function notify(role, userId, type, title, body, link) {
    const pref = state.settings[role] || {};
    if (type === 'message' ? pref.messages === false : pref.updates === false) return;
    state.notifications.push({ id: uid('n'), role, userId, type, title, body, link, createdAt: now(), read: false });
  }

  function ensureConversation({ workerId, contractorId, jobId, applicationId, invitationId, contractId }) {
    let c = S.findConversation(workerId, contractorId, jobId);
    if (!c) {
      c = { id: uid('v'), workerId, contractorId, jobId, unread: { worker: 0, contractor: 0 }, createdAt: now() };
      state.conversations.push(c);
    }
    if (applicationId) c.applicationId = applicationId;
    if (invitationId) c.invitationId = invitationId;
    if (contractId) c.contractId = contractId;
    return c;
  }

  function post(conv, senderRole, text) {
    state.messages.push({ id: uid('msg'), conversationId: conv.id, senderRole, text, at: now() });
  }

  function setApp(app, status) {
    if (!app || app.status === status) return;
    app.status = status;
    app.updatedAt = now();
    app.history.push({ status, at: app.updatedAt });
  }

  function log(contract, text) {
    contract.updatedAt = now();
    contract.history.push({ at: contract.updatedAt, text });
  }

  function syncContractStatus(k) {
    if (!LIVE_CONTRACT.includes(k.status)) return;
    if (k.milestones.some((m) => m.status === 'Submitted')) k.status = 'Work Submitted';
    else if (k.milestones.some((m) => m.status === 'Revision Requested')) k.status = 'Revision Requested';
    else k.status = 'Active';
  }

  /* ---------- actions ---------- */
  const A = {
    setRole(role) {
      state.session = { role, userId: ACCOUNTS[role] || null };
      try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(state.session));
        localStorage.setItem(SESSION_KEY, JSON.stringify(state.session));
      } catch (e) { /* ignore */ }
    },
    reset() {
      Object.assign(state, WB.seed());
      save();
    },
    reload() { Object.assign(state, load()); },

    toggleSave(jobId) {
      const id = state.session.userId;
      const list = state.savedJobs[id] || (state.savedJobs[id] = []);
      const i = list.indexOf(jobId);
      if (i >= 0) list.splice(i, 1); else list.push(jobId);
      save();
      return i < 0;
    },

    apply(workerId, jobId, form) {
      const job = S.job(jobId);
      if (!job || job.status !== 'Active') return fail('This job is no longer accepting applications.');
      if (S.applicationOf(workerId, jobId)) return fail('You have already applied to this job.');
      const w = S.worker(workerId);
      const app = {
        id: uid('a'), workerId, jobId, contractorId: job.contractorId, status: 'Submitted', proposedRate: Number(form.proposedRate), rateType: job.paymentType,
        availability: form.availability, coverMessage: form.coverMessage, experience: form.experience, questions: form.questions || '', shortlisted: false,
        createdAt: now(), updatedAt: now(), history: [{ status: 'Submitted', at: now() }]
      };
      state.applications.push(app);
      state.invitations.filter((i) => i.workerId === workerId && i.jobId === jobId && i.status === 'Pending').forEach((i) => { i.status = 'Accepted'; i.applicationId = app.id; });
      const conv = ensureConversation({ workerId, contractorId: job.contractorId, jobId, applicationId: app.id });
      post(conv, 'system', `Application submitted for ${job.title}.`);
      if (form.coverMessage) post(conv, 'worker', form.coverMessage);
      conv.unread.contractor += 1;
      notify('contractor', job.contractorId, 'application', 'New job application', `${w.name} applied to ${job.title}.`, `#/contractor/jobs/${jobId}/applicants`);
      save();
      return ok({ application: app, conversation: conv });
    },

    saveJob(contractorId, data, publish) {
      const existing = data.id ? S.job(data.id) : null;
      const job = existing || { id: uid('j'), contractorId, status: 'Draft', postedAt: now() };
      const wasDraft = job.status === 'Draft';
      Object.assign(job, data, { id: job.id, contractorId, status: job.status, postedAt: job.postedAt });
      job.estHours = job.estHours || 40;
      if (publish && wasDraft) { job.status = 'Active'; job.postedAt = now(); }
      if (!existing) state.jobs.unshift(job);
      if (publish && wasDraft) notify('contractor', contractorId, 'application', 'Job published', `${job.title} is live and open for applications.`, `#/contractor/jobs/${job.id}`);
      save();
      return ok({ job, published: publish && wasDraft });
    },
    setJobStatus(jobId, status) {
      const job = S.job(jobId);
      if (!job) return fail('Job not found.');
      if (status === 'Active' && job.status === 'Draft') job.postedAt = now();
      job.status = status;
      save();
      return ok({ job });
    },
    deleteDraft(jobId) {
      const job = S.job(jobId);
      if (!job || job.status !== 'Draft') return fail('Only drafts can be deleted.');
      state.jobs.splice(state.jobs.indexOf(job), 1);
      save();
      return ok();
    },

    markReviewed(appId) {
      const app = S.application(appId);
      if (!app || app.status !== 'Submitted') return;
      setApp(app, 'Under Review');
      notify('worker', app.workerId, 'application', 'Application seen', `${S.contractor(app.contractorId).company} is looking at your application for ${S.job(app.jobId).title}.`, `#/worker/applications/${app.id}`);
      save();
    },
    shortlist(appId) {
      const app = S.application(appId);
      if (!app) return fail('Application not found.');
      if (!['Submitted', 'Under Review'].includes(app.status)) return fail(`This application is already at "${app.status}".`);
      setApp(app, 'Shortlisted');
      app.shortlisted = true;
      const job = S.job(app.jobId);
      const conv = ensureConversation({ workerId: app.workerId, contractorId: app.contractorId, jobId: app.jobId, applicationId: app.id });
      post(conv, 'system', 'You were shortlisted. You can talk about the job here.');
      conv.unread.worker += 1;
      notify('worker', app.workerId, 'application', 'You were shortlisted', `${S.contractor(app.contractorId).company} shortlisted you for ${job.title}.`, `#/worker/applications/${app.id}`);
      save();
      return ok({ conversation: conv });
    },
    declineApplication(appId) {
      const app = S.application(appId);
      if (!app || ['Accepted', 'Declined'].includes(app.status)) return fail('This application can no longer be declined.');
      const k = S.contractFor(app.workerId, app.jobId);
      if (k && ['Draft', 'Offer Sent', 'Changes Requested'].includes(k.status)) { k.status = 'Cancelled'; log(k, 'Offer cancelled because the application was declined'); }
      setApp(app, 'Declined');
      const conv = S.findConversation(app.workerId, app.contractorId, app.jobId);
      if (conv) post(conv, 'system', 'The application was declined.');
      notify('worker', app.workerId, 'application', 'Application update', `${S.contractor(app.contractorId).company} declined your application for ${S.job(app.jobId).title}.`, `#/worker/applications/${app.id}`);
      save();
      return ok();
    },

    sendInvitation({ contractorId, workerId, jobId, message, rate }) {
      const job = S.job(jobId);
      if (!job || job.status !== 'Active') return fail('Choose one of your active jobs.');
      if (S.applicationOf(workerId, jobId)) return fail('This worker has already applied to that job.');
      if (state.invitations.some((i) => i.workerId === workerId && i.jobId === jobId && i.status === 'Pending')) return fail('An invitation for this job is already pending.');
      const inv = { id: uid('i'), contractorId, workerId, jobId, message, rate: Number(rate) || job.rateMax, status: 'Pending', createdAt: now() };
      state.invitations.unshift(inv);
      const conv = ensureConversation({ workerId, contractorId, jobId, invitationId: inv.id });
      post(conv, 'system', `Invitation sent for ${job.title}.`);
      post(conv, 'contractor', message);
      conv.unread.worker += 1;
      notify('worker', workerId, 'invitation', 'New invitation', `${S.contractor(contractorId).company} invited you to ${job.title}.`, '#/worker/invitations');
      save();
      return ok({ invitation: inv, conversation: conv });
    },
    declineInvitation(id) {
      const inv = S.invitation(id);
      if (!inv || inv.status !== 'Pending') return fail('This invitation is no longer pending.');
      inv.status = 'Declined';
      const conv = S.findConversation(inv.workerId, inv.contractorId, inv.jobId);
      if (conv) post(conv, 'system', 'The invitation was declined.');
      notify('contractor', inv.contractorId, 'invitation', 'Invitation declined', `${S.worker(inv.workerId).name} declined your invitation to ${S.job(inv.jobId).title}.`, '#/contractor/invitations');
      save();
      return ok();
    },
    acceptExistingInvitation(id) {
      const inv = S.invitation(id);
      const app = inv && S.applicationOf(inv.workerId, inv.jobId);
      if (!inv || !app) return fail('Submit an application to accept this invitation.');
      inv.status = 'Accepted'; inv.applicationId = app.id; save();
      return ok({ application: app });
    },
    withdrawInvitation(id) {
      const inv = S.invitation(id);
      if (!inv || inv.status !== 'Pending') return fail('Only pending invitations can be withdrawn.');
      inv.status = 'Withdrawn';
      const conv = S.findConversation(inv.workerId, inv.contractorId, inv.jobId);
      if (conv) post(conv, 'system', 'The invitation was withdrawn.');
      notify('worker', inv.workerId, 'invitation', 'Invitation withdrawn', `${S.contractor(inv.contractorId).company} withdrew an invitation.`, '#/worker/invitations');
      save();
      return ok();
    },

    openConversation(links) { const c = ensureConversation(links); save(); return c; },
    sendMessage(convId, senderRole, text) {
      const conv = S.conversation(convId);
      const body = (text || '').trim();
      if (!conv) return fail('Conversation not found.');
      if (!body) return fail('Type a message before sending.');
      const status = S.conversationStatus(conv);
      if (!status.open) return fail(status.reason);
      post(conv, senderRole, body);
      const to = senderRole === 'worker' ? 'contractor' : 'worker';
      const toId = to === 'worker' ? conv.workerId : conv.contractorId;
      conv.unread[to] += 1;
      conv.unread[senderRole] = 0;
      // A contractor's first reply moves the application into discussion.
      const app = conv.applicationId && S.application(conv.applicationId);
      if (app && senderRole === 'contractor' && ['Submitted', 'Under Review', 'Shortlisted'].includes(app.status)) {
        setApp(app, 'Discussion');
        notify('worker', conv.workerId, 'application', 'New chat', `${S.contractor(conv.contractorId).company} wants to talk about ${S.job(conv.jobId).title}.`, `#/worker/applications/${app.id}`);
      }
      const link = `#/${to === 'worker' ? 'worker' : 'contractor'}/messages/${conv.id}`;
      state.notifications = state.notifications.filter((n) => !(n.type === 'message' && !n.read && n.link === link));
      notify(to, toId, 'message', `New message from ${S.partyName(senderRole, senderRole === 'worker' ? conv.workerId : conv.contractorId)}`, body.slice(0, 90), link);
      save();
      return ok();
    },
    markConversationRead(convId, role) {
      const conv = S.conversation(convId);
      if (!conv) return;
      const link = `#/${role === 'worker' ? 'worker' : 'contractor'}/messages/${convId}`;
      let changed = conv.unread[role] > 0;
      conv.unread[role] = 0;
      state.notifications.forEach((n) => { if (!n.read && n.role === role && n.link === link) { n.read = true; changed = true; } });
      if (changed) save();
    },

    saveOffer(data, send) {
      const existing = data.id ? S.contract(data.id) : null;
      if (existing && !['Draft', 'Changes Requested'].includes(existing.status)) return fail('This offer can no longer be edited.');
      const clash = S.contractFor(data.workerId, data.jobId);
      if (!existing && clash) return fail('There is already an open contract with this worker for this job.');
      const app = S.applicationOf(data.workerId, data.jobId);
      if (app && app.status === 'Declined' && send) return fail('This application was declined. Offers cannot be sent for it.');
      const k = existing || { id: uid('k'), history: [], createdAt: now(), status: 'Draft' };
      const wasChange = k.status === 'Changes Requested';
      Object.assign(k, data, { id: k.id, applicationId: app ? app.id : null });
      k.milestones = data.milestones.map((m, i) => Object.assign({}, m, { id: m.id || `m${i + 1}`, status: 'Pending' }));
      if (!existing) state.contracts.unshift(k);
      const conv = ensureConversation({ workerId: k.workerId, contractorId: k.contractorId, jobId: k.jobId, contractId: k.id, applicationId: app ? app.id : undefined });
      if (send) {
        k.status = 'Offer Sent';
        log(k, wasChange ? 'Revised offer sent' : `Offer sent by ${S.contractor(k.contractorId).company}`);
        if (app) { setApp(app, 'Offer Received'); app.shortlisted = true; }
        // A direct offer supersedes any pending invitation for the same job.
        state.invitations.filter((i) => i.workerId === k.workerId && i.jobId === k.jobId && i.status === 'Pending').forEach((i) => { i.status = 'Accepted'; });
        post(conv, 'system', `${wasChange ? 'Revised offer' : 'Offer'} sent: ${k.title}.`);
        conv.unread.worker += 1;
        notify('worker', k.workerId, 'offer', wasChange ? 'Revised offer received' : 'Offer received', `${S.contractor(k.contractorId).company} sent you an offer: ${k.title}.`, `#/worker/contracts/${k.id}`);
      } else {
        if (!wasChange) k.status = 'Draft';
        log(k, 'Draft saved');
      }
      save();
      return ok({ contract: k });
    },
    acceptOffer(id) {
      const k = S.contract(id);
      if (!k || k.status !== 'Offer Sent') return fail('This offer is no longer open.');
      k.status = 'Active';
      k.startedAt = now();
      log(k, 'Offer accepted — work started');
      const app = k.applicationId && S.application(k.applicationId);
      if (app) setApp(app, 'Accepted');
      const conv = ensureConversation({ workerId: k.workerId, contractorId: k.contractorId, jobId: k.jobId, contractId: k.id });
      post(conv, 'system', 'Offer accepted — work started.');
      conv.unread.contractor += 1;
      const name = S.worker(k.workerId).name;
      notify('contractor', k.contractorId, 'accepted', 'Offer accepted', `${name} accepted ${k.title}.`, `#/contractor/contracts/${k.id}`);
      notify('contractor', k.contractorId, 'started', 'Work started', `${k.title} has started.`, `#/contractor/contracts/${k.id}`);
      notify('worker', k.workerId, 'started', 'Work started', `${k.title} has started.`, `#/worker/contracts/${k.id}`);
      save();
      return ok({ contract: k });
    },
    requestChanges(id, note, proposedRate) {
      const k = S.contract(id);
      if (!k || k.status !== 'Offer Sent') return fail('This offer is no longer open.');
      k.status = 'Changes Requested';
      k.changeRequest = { note, proposedRate: proposedRate ? Number(proposedRate) : null, at: now() };
      log(k, 'Worker asked for changes');
      const conv = ensureConversation({ workerId: k.workerId, contractorId: k.contractorId, jobId: k.jobId, contractId: k.id });
      post(conv, 'worker', `Requested changes to the offer: ${note}${proposedRate ? ` (asks ${WB.ui.money(proposedRate)})` : ''}`);
      conv.unread.contractor += 1;
      notify('contractor', k.contractorId, 'revision', 'Changes asked', `${S.worker(k.workerId).name} asked for changes to ${k.title}.`, `#/contractor/contracts/${k.id}`);
      save();
      return ok();
    },
    declineOffer(id, reason) {
      const k = S.contract(id);
      if (!k || k.status !== 'Offer Sent') return fail('This offer is no longer open.');
      k.status = 'Cancelled';
      k.cancelReason = reason ? `Declined by worker: ${reason}` : 'Declined by worker';
      log(k, 'Offer declined');
      const app = k.applicationId && S.application(k.applicationId);
      if (app) setApp(app, 'Declined');
      const conv = S.findConversation(k.workerId, k.contractorId, k.jobId);
      if (conv) post(conv, 'system', 'The offer was declined.');
      notify('contractor', k.contractorId, 'offer', 'Offer declined', `${S.worker(k.workerId).name} declined ${k.title}.`, `#/contractor/contracts/${k.id}`);
      save();
      return ok();
    },
    withdrawOffer(id) {
      const k = S.contract(id);
      if (!k || !['Draft', 'Offer Sent', 'Changes Requested'].includes(k.status)) return fail('This offer cannot be withdrawn.');
      const wasSent = k.status !== 'Draft';
      k.status = 'Cancelled';
      k.cancelReason = wasSent ? 'Withdrawn by contractor' : 'Draft discarded';
      log(k, k.cancelReason);
      const app = k.applicationId && S.application(k.applicationId);
      if (app && app.status === 'Offer Received') setApp(app, 'Discussion');
      const conv = S.findConversation(k.workerId, k.contractorId, k.jobId);
      if (conv) {
        // Keep the discussion usable: detach the cancelled offer.
        if (conv.contractId === k.id) delete conv.contractId;
        if (wasSent) post(conv, 'system', 'The offer was cancelled.');
      }
      if (wasSent) notify('worker', k.workerId, 'offer', 'Offer cancelled', `${S.contractor(k.contractorId).company} cancelled ${k.title}.`, `#/worker/contracts/${k.id}`);
      save();
      return ok();
    },

    submitMilestone(contractId, milestoneId, note, link) {
      const k = S.contract(contractId);
      const m = k && k.milestones.find((x) => x.id === milestoneId);
      if (!k || !m || !LIVE_CONTRACT.includes(k.status)) return fail('Work can only be submitted on an active contract.');
      if (!['Pending', 'Revision Requested'].includes(m.status)) return fail('This step was already sent.');
      m.status = 'Submitted';
      m.submission = { note, link: link || '', at: now() };
      syncContractStatus(k);
      log(k, `${S.worker(k.workerId).name.split(' ')[0]} finished “${m.title}”`);
      const conv = S.findConversation(k.workerId, k.contractorId, k.jobId);
      if (conv) { post(conv, 'system', `Work done: ${m.title}. Waiting for approval.`); conv.unread.contractor += 1; }
      notify('contractor', k.contractorId, 'work', 'Work done', `${S.worker(k.workerId).name} finished “${m.title}”. Please check it.`, `#/contractor/contracts/${k.id}`);
      save();
      return ok();
    },
    approveMilestone(contractId, milestoneId) {
      const k = S.contract(contractId);
      const m = k && k.milestones.find((x) => x.id === milestoneId);
      if (!m || m.status !== 'Submitted') return fail('Only submitted work can be approved.');
      m.status = 'Approved';
      m.approvedAt = now();
      syncContractStatus(k);
      log(k, `“${m.title}” approved`);
      const conv = S.findConversation(k.workerId, k.contractorId, k.jobId);
      if (conv) { post(conv, 'system', `Work approved: ${m.title}.`); conv.unread.worker += 1; }
      const allDone = k.milestones.every((x) => x.status === 'Approved');
      notify('worker', k.workerId, 'approved', 'Work approved', `“${m.title}” was approved on ${k.title}.`, `#/worker/contracts/${k.id}`);
      save();
      return ok({ allDone });
    },
    requestRevision(contractId, milestoneId, note) {
      const k = S.contract(contractId);
      const m = k && k.milestones.find((x) => x.id === milestoneId);
      if (!m || m.status !== 'Submitted') return fail('Only submitted work can be sent back.');
      m.status = 'Revision Requested';
      m.revisionNote = note;
      syncContractStatus(k);
      log(k, `Fix asked on “${m.title}”`);
      const conv = S.findConversation(k.workerId, k.contractorId, k.jobId);
      if (conv) { post(conv, 'contractor', `Revision requested for “${m.title}”: ${note}`); conv.unread.worker += 1; }
      notify('worker', k.workerId, 'revision', 'Fix needed', `Please fix “${m.title}” on ${k.title}.`, `#/worker/contracts/${k.id}`);
      save();
      return ok();
    },
    completeContract(id) {
      const k = S.contract(id);
      if (!k || !LIVE_CONTRACT.includes(k.status)) return fail('Only active contracts can be completed.');
      const left = k.milestones.filter((m) => m.status !== 'Approved').length;
      if (left) return fail(`${left} work step${left > 1 ? 's' : ''} still need${left > 1 ? '' : 's'} approval.`);
      k.status = 'Completed';
      k.completedAt = now();
      delete k.amendment;
      log(k, 'Job finished');
      S.worker(k.workerId).completedJobs += 1;
      S.contractor(k.contractorId).completedJobs += 1;
      const conv = S.findConversation(k.workerId, k.contractorId, k.jobId);
      if (conv) { post(conv, 'system', 'Job finished.'); conv.unread.worker += 1; }
      notify('worker', k.workerId, 'completed', 'Job finished', `${k.title} is finished.`, `#/worker/contracts/${k.id}`);
      notify('contractor', k.contractorId, 'completed', 'Job finished', `${k.title} is finished.`, `#/contractor/contracts/${k.id}`);
      save();
      return ok();
    },
    requestAmendment(id, note) {
      const k = S.contract(id);
      if (!k || !LIVE_CONTRACT.includes(k.status)) return fail('Revisions can only be requested on an active contract.');
      k.amendment = { note, at: now() };
      log(k, 'Worker asked to change the plan');
      const conv = ensureConversation({ workerId: k.workerId, contractorId: k.contractorId, jobId: k.jobId, contractId: k.id });
      post(conv, 'worker', `Contract revision request: ${note}`);
      conv.unread.contractor += 1;
      notify('contractor', k.contractorId, 'revision', 'Plan change asked', `${S.worker(k.workerId).name} wants to change the plan for ${k.title}.`, `#/contractor/contracts/${k.id}`);
      save();
      return ok();
    },
    resolveAmendment(id, reply, newEndDate) {
      const k = S.contract(id);
      if (!k || !k.amendment) return fail('There is no open revision request.');
      if (newEndDate) k.endDate = newEndDate;
      delete k.amendment;
      log(k, newEndDate ? 'Plan change answered; finish date moved' : 'Plan change answered');
      const conv = ensureConversation({ workerId: k.workerId, contractorId: k.contractorId, jobId: k.jobId, contractId: k.id });
      post(conv, 'contractor', reply);
      conv.unread.worker += 1;
      notify('worker', k.workerId, 'revision', 'Answer to your request', `${S.contractor(k.contractorId).company} replied about ${k.title}.`, `#/worker/contracts/${k.id}`);
      save();
      return ok();
    },

    updateWorker(id, data) { Object.assign(S.worker(id), data); save(); return ok(); },
    updateContractor(id, data) { Object.assign(S.contractor(id), data); save(); return ok(); },
    updateSettings(role, data) { state.settings[role] = Object.assign({}, state.settings[role], data); save(); },
    readNotification(id) { const n = byId(state.notifications, id); if (n && !n.read) { n.read = true; save(); } return n; },
    toggleNotification(id) { const n = byId(state.notifications, id); if (n) { n.read = !n.read; save(); } },
    readAllNotifications(role, userId) { S.notificationsFor(role, userId).forEach((n) => { n.read = true; }); save(); }
  };

  WB.store = { state, get: S, do: A, save, ACCOUNTS, DATA_KEY, OPEN_CONTRACT, LIVE_CONTRACT };
})();
