# WorkBridge

Frontend-only two-sided workforce marketplace (HTML, CSS, vanilla JS, Tailwind).
No build step, backend, database or login.

## Run

Open `index.html` in a browser, or run this in the project folder and visit
`http://localhost:5195`:

```powershell
python -m http.server 5195 --bind 127.0.0.1
```

An internet connection is needed for the Tailwind, Lucide and Google Fonts CDNs.

### Addresses

| Who | Open | App pages |
| --- | --- | --- |
| Workers | `http://localhost:5195/worker/` | `#/worker/…` (e.g. `/worker/#/jobs`) |
| Contractors | `http://localhost:5195/contractor/` | `#/contractor/…` (e.g. `/contractor/#/workers`) |

The address picks the side, so a worker link always opens the worker view.
Old short links (`#/w/…`, `#/c/…`) are moved to the new addresses.

### Money

All amounts are in Indian rupees, written the Indian way (₹1,24,500). The sample
data was written in dollars and is converted once in `js/data.js` (₹83 = $1,
rounded); saved data from before is replaced (`workbridge.data.v2`).

## Language

The app opens in **Hindi** by default. Switch between हिन्दी and English with the
toggle in the top bar or in **Settings → Language**; the choice is remembered.
The interface is written in English and the Hindi comes from the Google Translate
website widget (`js/i18n.js`), so it needs an internet connection and the
translation is automatic, not hand-written. Mark text that must stay as-is (brand,
initials) with `class="notranslate" translate="no"`.

## Accounts

| Role | Name | Details |
| --- | --- | --- |
| Worker | Alex Morgan | Dallas, Texas · Electrical Work, Construction, General Maintenance |
| Contractor | Jordan Lee | BuildRight Services · Dallas, Texas |

Switch roles from the sidebar or the profile menu. Help (how it works, step by step) is in the profile menu. Each role has its own theme
(Worker: teal, Contractor: blue). Both share one dataset saved in
`localStorage`. **Settings → Reset data** restores the samples.

## Made for people on the job

The app is meant for tradespeople, not office users. The idea in one line:
**workers look at jobs and companies, contractors look at workers.**

| | Worker | Contractor |
| --- | --- | --- |
| Menu | Home · Find Jobs · Companies · My Jobs · Messages · Profile | **Post a Job** · Home · Find Workers · My Jobs · My Workers · Messages · Profile |
| "Mine" | **My Jobs** = Invited · Applied · Offers & Work · Done | **My Jobs** = Job posts · Applicants; **My Workers** = Offers & Work · Invited · Done |

- **Home → To do** lists only what needs doing now, each with one button.
- Every card (job, worker, company, applicant, invitation, hire) has the same
  shape (`U.card` in `js/ui.js`): who or what, one line under it, the money,
  rating or city, and one main button. Finished, closed or declined items are
  folded away under the list (`U.cardList`).
- One type scale inside the app: text 400, labels/buttons/menu/badges 500
  (`font-medium`), titles, prices and headings 600 (`font-semibold`); no 700.
  Card titles 15px, prices 16px, lines under them 13px. Hindi uses Noto Sans
  Devanagari with a little more line height. Prices are written by the app
  (`/घंटा`, `/दिन`, `कुल`) and marked `notranslate`, so they read the same everywhere.
- Plain words on statuses (*Sent*, *Seen*, *Needs fix*, *Check work*); the
  stored status values do not change (`U.say`).
- Short forms: apply, invite and "mark as done" are one step. Optional fields
  sit under **More details (optional)** (`U.more`).
- Searches show search, city and trade first; everything else is under
  **More filters**.

## End-to-end script

1. Open the app and choose **Find Work**.
2. **Find Jobs** → tap **Electrical Work** → open *Electrical Technician — Retail Retrofit* → **Apply Now** → **Send Application**.
3. **Switch to Contractor** → **Home → To do** → **See Applicants**.
4. **Shortlist** Alex → **Send Offer** → **Check Offer** → **Send Offer**.
5. **Switch to Worker** → **Home → To do** → **View Offer** → **Accept Offer**.
6. **My Jobs → Offers & Work** → **Mark as Done** → **Send for Approval**.
7. **Switch to Contractor** → **Home → To do** → **Check Work** → **Approve Work**. Repeat 6–7 for each step.
8. **Finish Job**.

## Structure

```
index.html
worker/index.html     short address for workers
contractor/index.html short address for contractors
css/styles.css        role themes and motion
js/data.js            seed data (dates are relative to today)
js/i18n.js            language switcher (Google Translate, Hindi default)
js/store.js           shared state, selectors and every workflow action
js/ui.js              components, forms, modals, toasts
js/app.js             router, layout shell, global events
js/pages/*.js         screens, grouped by feature
```

Agreements are simulated and not legally binding. No payments or escrow.
