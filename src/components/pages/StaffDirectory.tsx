import React from "react";
import {GoogleIcon} from "./GoogleIcon";

type TeamRole = {role:string; names:string[]};
const fridayTeam:TeamRole[] = [
  {role:"Head Coach",names:["Ti Schwarz"]},
  {role:"Adult Coaches",names:["Rebecca G","Kai S","Carissa H"]},
  {role:"Student Coaches",names:["James P","Simeon P"]},
];
const compTeam:TeamRole[] = [
  {role:"Head Coaches",names:["Alex Ford","Denver Heinz"]},
  {role:"Adult Coaches",names:["Sonia G","Brit L","Carter P","Drew G","Avery R"]},
  {role:"Student Coaches",names:["Nate W"]},
];
const routesettingTeam:TeamRole[] = [
  {role:"Head Routesetter",names:["Denver Heinz"]},
  {role:"Owners",names:["Austin Geiman","Alex Ford"]},
  {role:"Routesetters",names:["Zane D","Ti Schwarz","Mel R","Ethan B","James P"]},
  {role:"Seasonal Routesetters",names:["Kendall M","Alex O","Jack H"]},
];

function TeamCard({title,roles}:{title:string;roles:TeamRole[]}) {
  const format = (names:string[]) => names.length===1 ? names[0] : names.length===2 ? names.join(" and ") : names.slice(0,-1).join(", ")+", and "+names[names.length-1];
  return <article className="ops-card team-card">
    <h3>{title}</h3>
    <dl>{roles.map(({role,names})=><div key={role}><dt>{role}</dt><dd>{format(names)}</dd></div>)}</dl>
  </article>;
}

export default function StaffDirectory({youthSheetUrl}:{youthSheetUrl:string}) {
  return <section className="staff-directory" aria-labelledby="team-directory-heading">
    <div className="ops-heading"><h2 id="team-directory-heading">2026–2027 Season Coaches &amp; Routesetting Team</h2></div>
    <div className="team-directory-grid">
      <TeamCard title="Friday Team" roles={fridayTeam}/>
      <TeamCard title="Competition Team" roles={compTeam}/>
      <TeamCard title="Routesetting Team" roles={routesettingTeam}/>
    </div>
    <div className="staff-directory-contact">
      <p className="small">For additional coach contact information, authorized SCC staff can open the <strong>Friday Team</strong> tab in the <strong>Youth Team</strong> Google Sheet. Personal contact details are not published here.</p>
      <a className="btn tiny" href={youthSheetUrl} target="_blank" rel="noopener noreferrer"><GoogleIcon kind="sheets"/>Find Youth Team Sheet</a>
    </div>
  </section>;
}
