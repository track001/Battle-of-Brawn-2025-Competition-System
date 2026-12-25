import React from "react";
import { CONTACT } from "./config/constants";
import "./styles/hub-help.css";

const version = "v2.23.1";

export default function HubHelp({route}:{route:string}) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const [draft,setDraft] = React.useState<{url:string;manual:string}|null>(null);
  React.useEffect(()=>{if(draft) dialog.current?.querySelector(".hub-next")?.scrollIntoView({block:"nearest"});},[draft]);
  async function compose(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const description = String(data.get("description") || "").trim();
    if (!description) {
      event.currentTarget.querySelector("textarea")?.focus();
      return;
    }
    const employee = String(data.get("employee") || "").trim();
    // Never send route fragments, notes, or employee names in a URL.
    const page = ["home","desk","staff","community","drawer","mysql","onboarding","competition","brawn2025","brawn2026","competition-builder","scorecard","scoring-desk","event-links","check-in","friday-team","routesetting"].includes(route) ? route : "Hub";
    const params = new URLSearchParams({
      view:"cm", fs:"1", to:CONTACT.email,
      su:"SCC SOP Hub · " + data.get("kind") + " · " + page + " · " + version
    });
    const report = [description, "", employee && "Employee: " + employee, "Page: " + page, "Version: " + version].join("\n");
    const url = "https://mail.google.com/mail/?" + params.toString();
    try {
      await navigator.clipboard.writeText(report);
      setDraft({url, manual:""});
    } catch {
      setDraft({url, manual:report});
    }
  }
  return <>
    <details className="hub-release">
      <summary><strong>{version}</strong> What’s New &amp; Staff Instructions</summary>
      <div className="shift-guide">
        <p className="guide-start"><b>Arrivals</b> · Select They’re Here to record arrival immediately. Review handouts and notes in the pop-up. Add Competitor is at the top of Desk 1.</p>
        <p className="guide-start"><b>Usage &amp; Privacy</b> · The owner can review IP addresses, pages, and visit times for seven days. Pause counts in the footer.</p>
        <section className="shift-steps" aria-label="Check-in instructions">
          <article>
            <h3>Before Doors Open</h3>
            <ol>
              <li>Sign in to <a href="#check-in/overview">Check-In</a> on both computers.</li>
              <li>Select the same event at both desks. Use a <b>Test</b> event only for practice.</li>
              <li>Review outstanding waivers in Rock Gym Pro (RGP).</li>
            </ol>
          </article>
          <article>
            <h3>Desk 1 · Check In Climbers</h3>
            <ol>
              <li>Ask for the climber’s name and confirm their wave.</li>
              <li>Select <b>They’re Here</b>. Confirm the handouts and read any yellow warnings.</li>
              <li>Save the handouts and notes, or select Close to keep just the arrival. Find unfinished entries in <b>Here · Review</b>. Wait for clearance before climbing.</li>
            </ol>
          </article>
          <article>
            <h3>Desk 2 · Check Waivers</h3>
            <ol>
              <li>Find the climber in RGP and the Hub. For minors, check the guardian waiver.</li>
              <li>No waiver? Select <b>Needs Waiver</b>. Once they start signing, select <b>Filling Out Today</b>.</li>
              <li>Once RGP shows a valid waiver, choose <b>Good</b>. Desk 1 updates automatically online. Desk 2 shows arrival times and staff notes next to the climber’s name.</li>
            </ol>
          </article>
        </section>
        <section className="shift-answers" aria-label="More staff instructions">
          <details><summary>Shirt, Bracket, or Payment Issue</summary>
            <p>Open the name and edit <b>T-Shirt Size</b> or <b>Bracket / Division</b>. For someone who already checked in, select <b>Save Corrections</b>. Open <b>Change Log</b> for saved edits.</p>
            <p>Missing payment or registration? Ask the event lead to check the order before charging again or creating a new entry.</p>
          </details>
          <details><summary>If Wi-Fi Drops</summary>
            <p>Use one desk. For climbers already cleared, choose <b>Save Offline</b>. Keep the tab open until the pending count clears.</p>
            <p>Wait for a connection to change waivers. If a record needs review, compare handouts with the other desk before clearing the local copy.</p>
          </details>
          <details><summary>Keyboard Shortcuts</summary>
            <p><b>Desk 1</b> · Press / to search. With one match, Ctrl or Cmd + Enter records arrival and opens review. Use the arrow keys and Enter to open a name. S toggles the shirt and W toggles a free band. Press Enter to check in, or Ctrl or Cmd + Enter after edits.</p>
            <p><b>Desk 2</b> · Open a name first. G confirms a valid waiver, F means filling it out today, and N means a waiver is needed. Esc goes back.</p>
          </details>
          <details><summary>Prepare the Roster</summary>
            <p><b>Admins</b> · A few days before the event, open Setup &amp; Import. Paste only the names you verified in RGP under <b>Before the Event</b>. Review matches before saving.</p>
            <p>On event day, <b>Sync Sheet</b> adds new registrations by default. Review proposed edits before you allow changes to existing registrations.</p>
          </details>
          <details><summary>Run a Round or Show Results</summary>
            <p>Open <a href="#scoring-desk/overview">Scoring Desk</a> on one computer. Select <b>Set Up New Round</b> for a fresh roster. To keep existing scores, use <b>Rename Timer</b>.</p>
            <p>Open the TV display and check the clock. Keep the scoring tab open. Use <a href="#competition/tools">Competition Tools</a> for scorecards, standalone timers, and past results.</p>
          </details>
          <details><summary>Front Desk, Staff Guide, and Help</summary>
            <p>Use <a href="#desk/share">Waiver Link</a> to send a waiver, <a href="#drawer/overview">Drawer Count</a> to close out, or <a href="#staff/overview">Staff Guide</a> for timekeeping and policies.</p>
            <p>Found an issue? Select <b>Help</b> in the bottom right. Copy your report into Gmail and send it without member or payment details.</p>
          </details>
        </section>
        <button type="button" className="btn" onClick={e=>{const panel=e.currentTarget.closest("details");if(panel){panel.open=false;panel.querySelector("summary")?.focus()}}}>Close Instructions</button>
      </div>
    </details>
    <button className="hub-assist" type="button" aria-haspopup="dialog" onClick={()=>{
      setDraft(null);
      (dialog.current as HTMLDialogElement & {showModal():void}).showModal();
    }}>? &nbsp;Help</button>
    <dialog ref={dialog} className="hub-dialog" aria-labelledby="hub-help-title" onClose={()=>{dialog.current?.querySelector("form")?.reset();dialog.current?.querySelector("textarea")?.setCustomValidity("");}}>
      <form onSubmit={compose} onChange={()=>setDraft(null)}>
        <div className="hub-row"><h2 id="hub-help-title">SCC Hub Support</h2>
          <button type="button" onClick={()=> (dialog.current as HTMLDialogElement & {close():void}).close()}>Close</button>
        </div>
        <label>How can Ti help?<select name="kind"><option>Report a Bug</option><option>Request a Feature</option><option>Suggest an SOP Correction</option></select></label>
        <label>Employee Name (optional)<input name="employee" maxLength={60} autoComplete="off" placeholder="Helpful when using SCC’s Gmail"/></label>
        <label>Details<textarea name="description" rows={4} required maxLength={600} placeholder="What were you trying to do? What happened, or what would help?" onInput={e=>e.currentTarget.setCustomValidity(e.currentTarget.value.trim() ? "" : "Please enter details.")}/></label>
        <small>Leave out passwords, member details, and payment information. Copied text may stay on the shared clipboard.</small>
        <button className="hub-compose" type="submit">Copy Report</button>
        {draft && <div className="hub-next" role="status">
          {draft.manual ? <label>Copy this report manually<textarea readOnly rows={4} value={draft.manual} onFocus={e=>e.target.select()}/></label> : <strong>Report copied</strong>}
          <p>Open Gmail, paste the report, and choose Send. Check that you’re using SCC’s account or your own.</p>
          <a href={draft.url} target="_blank" rel="noopener noreferrer">Open Draft in Gmail</a>
        </div>}
      </form>
    </dialog>
  </>;
}
