import React from "react";
import { CONTACT } from "./config/constants";
import "./styles/hub-help.css";

const version = "v2.18.0";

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
      <summary><strong>{version}</strong> What’s New &amp; Where to Find It</summary>
      <div>
        <p><b>Staff Shortcuts</b> · Home now opens with scoring, check-in, waiver, and drawer shortcuts. Battle of Brawn opens Competition Tools. On phones, tap More Tools for results and archives.</p><p><b>Check-In</b> · Find the competitor, confirm the wave, and check the shirt size and wristband. Hand over the listed items before recording them. Uncheck missing items at the top. Use S for the shirt, W for the free band, and Ctrl or Cmd + Enter to check in. If Wi-Fi drops, use one desk, select Save Offline, and keep Check-In open until pending items sync. Resolve flagged conflicts before handing out anything twice. Sheet sync adds new names by default. Admins can opt in to updates after review.</p><p><b>About the Author</b> · Look for the moon portrait and gold contact links at the bottom of the page.</p><p><b>Scoring Desk</b> · Open the first tab under Battle of Brawn or select Open Scoring Desk in Competition Tools. Rename a timer without replacing the round. The progress line fills as time passes. Local time and the expected finish appear on the desk and TV. Open How to Run a Round for staff instructions.</p><p><b>December 2026</b> · Admin visits and testing tabs are excluded from totals. Find Usage &amp; Privacy in the footer. You can pause usage counts for this browser there. Choose the SCC logo to return home. Dark and Light remember your choice in this browser.</p>
        <p><a href="#desk/overview">Front Desk</a> · Open All Procedures for shift instructions, Share Links &amp; Messages for reusable replies, or Drawer Count for closeout.</p>
        <p><a href="#staff/overview">Staff Guide</a> · Find onboarding, timekeeping, and policies. Use the SCC Google account for restricted files and calendars.</p>
        <p><a href="#brawn2026/overview">Battle of Brawn</a> · Switch between 2026 results and the 2025 archive. Scorecards, Scoring Desk, Check-In, and Staff Links each have their own tab. Event Tools contains the finals projector, timer, and raffle.</p>
        <p><b>Builder is in progress.</b> Plans stay in this browser. Export JSON before changing computers. Opening another page can reset a live tool.</p>
        <p><a href="#community/overview">Community</a> · Filter public events by date or status. Keep private information off the board.</p>
        <p><b>New Help button</b> · Choose Help at bottom right to report a bug or request a change without leaving your current tool. Copy your report, open Gmail, and paste it into the draft. Your name and notes stay out of the link.</p>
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
