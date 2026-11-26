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

## Accounts

| Role | Name | Details |
| --- | --- | --- |
| Worker | Alex Morgan | Dallas, Texas · Electrical Work, Construction, General Maintenance |
| Contractor | Jordan Lee | BuildRight Services · Dallas, Texas |

Switch roles from the sidebar or the profile menu. Each role has its own theme
(Worker: teal, Contractor: blue). Both share one dataset saved in
`localStorage`. **Settings → Reset data** restores the samples.

## End-to-end script

1. Open the app and choose **Find Work**.
2. **Find Jobs** → search `Electrical Technician` → open the job → **Apply Now** → review → submit.
3. **Switch to Contractor** → **My Job Posts** → *Electrical Technician — Retail Retrofit* → **View Applicants**.
4. Open Alex's profile → **Shortlist** → **Message** → send a message.
5. **Send Offer** → review → **Submit Offer**.
6. **Switch to Worker** → **View Offer** on the dashboard → **Accept Offer**.
7. **My Contracts** → the new contract → **Submit Work** on a milestone.
8. **Switch to Contractor** → the contract → **Approve Work**. Repeat steps 7–8 for each milestone.
9. **Complete Contract**.

## Structure

```
index.html
css/styles.css        role themes and motion
js/data.js            seed data (dates are relative to today)
js/store.js           shared state, selectors and every workflow action
js/ui.js              components, forms, modals, toasts
js/app.js             router, layout shell, global events
js/pages/*.js         screens, grouped by feature
```

Agreements are simulated and not legally binding. No payments or escrow.
