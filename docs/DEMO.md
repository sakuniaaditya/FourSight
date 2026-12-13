# Demo walkthrough (about 5 minutes, local mode)

Run `npm run dev` and open http://localhost:5173.

1. **Log in as the incoming president.** On the landing page, click **Try the live demo**. You are signed in as Riya Kapoor, Vice President and incoming President of the fictional Aurora Society. The dashboard shows her transition countdown, the retention score, knowledge gaps and pending tasks.
2. **Open AI Society Memory.** Use the sidebar link or the top bar.
3. **Ask "Which vendor handled last year's annual fest?"**
4. **Check the answer.** It names Pulsewave Productions and cites *Spectra 2026 — Annual Fest Post-Event Report*. Click the citation chip to open the exact excerpt.
5. **Ask "What mistakes should we avoid this year?"**
6. **Check the lessons.** They come from the Spectra 2025, Spectra 2026 and HackNova reports, each cited.
   - *Optional:* ask "What is the capital of Mars?" to see the insufficient-information refusal.
7. **Generate a checklist.** Go to **Handover → Generate with AI → Role: Event Lead (or President)**. Every suggestion shows where it came from (a document lesson, a vendor relationship or a template). Pick the outgoing and incoming leaders, then click **Create**.
8. **Assign responsibilities.** On each task, use the assignee dropdown and due date. Tick a task to complete it and watch the progress bar move.
9. **Open the vendor directory.** Go to **Vendors & Sponsors** and filter by **Sponsors**.
10. **Open Novabyte Technologies.** You'll see the contact (Priya Nair), the agreement end date, notes and three engagements totalling ₹5.75L. Also open *Metro Wheels Travels*, which shows "contact lost when the previous secretary graduated" — the problem this product solves.
11. **Track the transition.** Go back to the **Dashboard**: the transition tracker, completion trend and activity feed have updated. **Analytics** shows coverage and the retention score.

## Security moments worth showing

- Sign in as **Neel Joshi (member)** and ask "How much did we spend on sound and lighting last year?" The finance-only budget document is never searched, and *Searched N documents you can access* shows a smaller N.
- As **Vikram Rao** (a different society), ask about Pulsewave. You get no Aurora data back.
- As **Arjun (President)**, open **Settings → Audit log** to see every upload, download, role change and AI query.
- As **Arjun**, click **Complete** on the Treasurer transition. Dev becomes Treasurer and Ananya becomes read-only alumni.
