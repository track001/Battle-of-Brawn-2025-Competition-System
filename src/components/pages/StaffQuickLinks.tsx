import React, { useState } from "react";
import CopyButton from "../CopyButton";
import { SCC_APP_LINKS } from "../../config/constants";
import {GoogleIcon} from "./GoogleIcon";

export const WAIVER = "https://app.rockgympro.com/waiver/esign/sportclimbingcenterco/fc31702e-7c9a-481c-9c61-2a46b825a6b2";
const waiverMessage = "Hello,\n\nPlease complete or renew your climbing waiver using the following link before your visit:\n"+WAIVER+"\n\nAs a reminder, waivers expire every two years.\n\nThank you!";
const BAND = SCC_APP_LINKS.band.href;
const YOUTH = "https://drive.google.com/drive/u/0/search?q=Youth%20Team";
const CALENDAR = "https://calendar.google.com/calendar/";
const availabilityText: Record<string,string> = {
  unchecked:"Please let us know your preferred session. We will confirm availability before enrollment.",
  both:"Both sessions currently have openings. Please let us know which session you prefer.",
  first:"Session 1 currently has openings. Please let us know if you would like to enroll in Session 1.",
  second:"Session 2 currently has openings. Please let us know if you would like to enroll in Session 2.",
  waitlist:"Both sessions are currently full. Please let us know if you would like to join the waitlist."
};
function parentMessage(availability:string) {
  return `Hi!

Thank you for your interest in the Friday Recreational Team! Our two Friday sessions are:

Session 1: 4:30 p.m. - 5:30 p.m.
Session 2: 5:15 p.m. - 6:15 p.m.

${availabilityText[availability]}

Please join our Friday Recreational Team BAND here: ${BAND}

BAND is a mobile group communication app where we share schedule updates, cancellations, announcements, and event information. Please message Coach Ti in advance if your athlete will be late or miss practice, either through BAND direct messaging (DM) or email.

We ask athletes to practice the following:
- Timeliness
- Coachability
- Participation and consistent effort

Thank you!
Coach Ti`;
}
export default function StaffQuickLinks() {
  const [availability,setAvailability] = useState("unchecked");
  const message=parentMessage(availability);
  return <section className="staff-quicklinks" id="share-resources" aria-labelledby="share-resources-heading">
    <h2 id="share-resources-heading">Links and Messages to Share</h2>
    <div className="share-grid">
      <article className="share-card">
        <h3>Climbing Waiver</h3>
        <p>Waivers expire every two years. Send the online waiver to guests and verify their waiver status in Rock Gym Pro.</p>
        <div className="link-row"><a className="btn primary" href={WAIVER} target="_blank" rel="noopener noreferrer">Open Waiver</a><CopyButton text={WAIVER} label="Copy Waiver Link"/></div>
        <details className="source-details"><summary>Copy an Email Message</summary><div className="share-preview">{waiverMessage}</div><CopyButton label="Copy Waiver Email" text={waiverMessage}/></details>
      </article>
      <article className="share-card">
        <h3 className="brand-heading"><img className="band-logo" src={process.env.PUBLIC_URL+"/band.webp"} alt="BAND app logo"/> Friday Recreational Team</h3>
        <p>BAND is the team's communication app for updates, cancellations, announcements, events, and direct messaging. The separate Competition Team BAND is managed by Alex Ford.</p>
        <div className="session-pair"><div><strong>Session 1</strong><span>4:30–5:30 p.m.</span></div><div><strong>Session 2</strong><span>5:15–6:15 p.m.</span></div></div>
        <p className="small">Check current openings in the Youth Team spreadsheet, and check Google Calendar for exceptions and assigned coaches. Do not confirm enrollment without reviewing availability.</p><p className="small"><a href="#home">View holiday hours and Friday Team exceptions</a></p>
        <div className="link-row"><a className="btn tiny" href={YOUTH} target="_blank" rel="noopener noreferrer"><GoogleIcon kind="sheets"/>Find Youth Team</a><a className="btn tiny" href={CALENDAR} target="_blank" rel="noopener noreferrer"><GoogleIcon kind="calendar"/>Google Calendar</a><a className="btn tiny" href="#friday-team/overview">Coach Scheduler</a></div>
        <label className="share-label">Availability confirmed by staff<select value={availability} onChange={e=>setAvailability(e.target.value)}><option value="unchecked">Not checked</option><option value="both">Both sessions open</option><option value="first">Session 1 open</option><option value="second">Session 2 open</option><option value="waitlist">Both full (waitlist)</option></select></label>
        <div className="link-row"><CopyButton label="Copy Parent Email" text={message}/><a className="btn" href={BAND} target="_blank" rel="noopener noreferrer">Open BAND Invite</a><CopyButton label="Copy BAND Link" text={BAND}/></div>
        <details className="source-details"><summary>Preview Parent Message</summary><div className="share-preview">{message}</div></details>
      </article>
    </div>
  </section>;
}
