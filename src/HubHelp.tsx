import React from "react";
import { CONTACT } from "./config/constants";
import "./styles/hub-help.css";

const version = "v2.12.0";

export default function HubHelp({route}:{route:string}) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const [opened,setOpened] = React.useState(false);
  function compose(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const description = String(data.get("description") || "").trim();
    if (!description) {
      event.currentTarget.querySelector("textarea")?.focus();
      return;
    }
    const employee = String(data.get("employee") || "").trim();
    // Include only the route name. Hash suffixes may contain invitation tokens.
    const page = /^[a-z0-9-]{1,40}$/.test(route) ? route : "Hub";
    const params = new URLSearchParams({
      view:"cm", fs:"1", to:CONTACT.email,
      su:"SCC SOP Hub · " + data.get("kind") + " · " + page,
      body:[description, "", employee && "Employee: " + employee, "Page: " + page, "Version: " + version].join("\n")
    });
    window.open("https://mail.google.com/mail/?" + params.toString(), "_blank", "noopener,noreferrer");
    setOpened(true);
  }
  return <>
    <details className="hub-release">
      <summary><strong>{version}</strong> What’s new &amp; where to find it</summary>
      <div>
        <p><b>December 2026</b> · Year 2, month 12, revision 0. Choose the SCC logo to return home. Dark and Light remember your choice in this browser.</p>
        <p><a href="#desk/overview">Front Desk</a> · Open All Procedures for shift instructions, Share Links &amp; Messages for reusable replies, or Drawer Count for closeout.</p>
        <p><a href="#staff/overview">Staff Guide</a> · Find onboarding, timekeeping, and policies. Use the SCC Google account for restricted files and calendars.</p>
        <p><a href="#brawn2026/overview">Battle of Brawn</a> · Switch between 2026 results and the 2025 archive. Scorecards, Scoring Desk, Check-In, and Staff Links each have their own tab. Event Tools contains the finals projector, timer, and raffle.</p>
        <p><b>Builder is in progress.</b> Plans stay in this browser. Export JSON before changing computers. Opening another page can reset a live tool.</p>
        <p><a href="#community/overview">Community</a> · Filter public events by date or status. Keep private information off the board.</p>
        <p><b>New Help button</b> · Choose Help at bottom right to report a bug or request a change without leaving your current tool. Review the draft and press Send in Gmail.</p>
      </div>
    </details>
    <button className="hub-assist" type="button" aria-haspopup="dialog" onClick={()=>{
      setOpened(false);
      (dialog.current as HTMLDialogElement & {showModal():void}).showModal();
    }}>? &nbsp;Help</button>
    <dialog ref={dialog} className="hub-dialog" aria-labelledby="hub-help-title" onClose={()=>{dialog.current?.querySelector("form")?.reset();dialog.current?.querySelector("textarea")?.setCustomValidity("");}}>
      <form onSubmit={compose} onChange={()=>setOpened(false)}>
        <div className="hub-row"><h2 id="hub-help-title">SCC Hub support</h2>
          <button type="button" onClick={()=> (dialog.current as HTMLDialogElement & {close():void}).close()}>Close</button>
        </div>
        <label>How can Ti help?<select name="kind"><option>Report a bug</option><option>Request a feature</option><option>Suggest an SOP correction</option></select></label>
        <label>Employee name (optional)<input name="employee" maxLength={60} autoComplete="off" placeholder="Helpful when using SCC’s Gmail"/></label>
        <label>Details<textarea name="description" rows={4} required maxLength={600} placeholder="What were you trying to do? What happened, or what would help?" onInput={e=>e.currentTarget.setCustomValidity(e.currentTarget.value.trim() ? "" : "Please enter details.")}/></label>
        <small>Page and version included. Leave out passwords, member details, and payment information. Draft text may appear in browser history.</small>
        <p>Sign in to Gmail with the shared SCC account or your own. Check the From address, then press Send to reach Ti.</p>
        <button className="hub-compose" type="submit">Open draft in Gmail ↗</button>
        {opened && <small role="status">Nothing sent yet. If Gmail didn’t open, allow pop-ups and try again.</small>}
      </form>
    </dialog>
  </>;
}
