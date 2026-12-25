import React from "react";
import CopyButton from "../CopyButton";
import { SCC_APP_LINKS } from "../../config/constants";
import "../../styles/staff-apps.css";

const apps = [
  { name:"BAND", logo:"band.webp", links:SCC_APP_LINKS.band, action:"Join Friday Team BAND", description:"Friday Recreational Team announcements, schedule changes, and parent communication.", note:"The separate Competition Team BAND is managed by Alex Ford. Contact him for access." },
  { name:"Slack", logo:"slack-icon.png", links:SCC_APP_LINKS.slack, action:"Open SCC Slack", description:"Springs Climbing Center staff communication and announcements.", note:"Slack invitations come from Denver Heinz. A workspace link does not replace an invitation." },
  { name:"7Shifts", logo:"7shifts-icon.png", links:SCC_APP_LINKS.shifts, action:"Open 7Shifts", description:"View staff schedules, request time off, and trade shifts.", note:"Use your authorized SCC staff account." },
];

export default function StaffApps() {
  return <section className="staff-apps" aria-labelledby="staff-apps-heading">
    <h2 id="staff-apps-heading">Staff &amp; Team Apps</h2>
    <div className="staff-app-grid">
      {apps.map(app => <article className="staff-app-card" key={app.name} aria-label={app.name}>
        <h3><img className="staff-app-icon" src={process.env.PUBLIC_URL+"/"+app.logo} alt="" width="42" height="42"/>{app.name}</h3>
        <p>{app.description}</p>
        <p className="staff-app-note">{app.note}</p>
        <div className="staff-app-actions">
          <a className="btn primary" href={app.links.href} target="_blank" rel="noopener noreferrer">{app.action}</a>
          <CopyButton text={app.links.href} label="Share with…"/>
        </div>
        <div className="staff-app-downloads" aria-label={app.name+" downloads"}><span>Download:</span><a href={app.links.ios} target="_blank" rel="noopener noreferrer" aria-label={"Download "+app.name+" from the App Store"}>App Store</a><a href={app.links.android} target="_blank" rel="noopener noreferrer" aria-label={"Download "+app.name+" from Google Play"}>Google Play</a></div>
      </article>)}
    </div>
  </section>;
}
