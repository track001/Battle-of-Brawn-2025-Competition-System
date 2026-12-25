import React,{useState,useEffect,useRef} from "react";
import {Row} from "../../lib/checkinLogic";
import {checkinRequest} from "../../lib/checkinApi";

export const waiverLabels:Record<Row["waiver"],string>={Verified:"Good",Unverified:"Check RGP",Missing:"Needs Waiver",Expired:"Expired","Filling Out":"Filling Out Today"};
const states:Row["waiver"][]=["Verified","Filling Out","Missing","Expired","Unverified"];
const keys=["G","F","N","E","U"];
function DeskUpdate({row}:{row:Row}){
 const at=row.arrived_at||row.checked_in_at;
 return <span className="desk-update">
 {at&&<b>{row.checked_in_at?"Checked in":"Here"} · {new Date(at).toLocaleTimeString("en-US",{timeZone:"America/Denver",hour:"numeric",minute:"2-digit"})} MT</b>}
 {((row.desk_status&&row.desk_status!=="None")||row.desk_note)&&<span className="desk-flag">{row.desk_status&&row.desk_status!=="None"?row.desk_status:"Staff note"}{row.desk_note?" · "+row.desk_note:""}</span>}
 </span>
}
export function WaiverDesk({rows,onStatus,disabled}:{rows:Row[];disabled:boolean;onStatus:(row:Row,w:Row["waiver"])=>Promise<boolean>}){
 const [query,setQuery]=useState("");
 const [all,setAll]=useState(false);
 const [highlight,setHighlight]=useState("");
 const search=useRef<HTMLInputElement>(null);
 const card=useRef<HTMLDivElement>(null);
 useEffect(()=>{search.current?.focus()},[]);
 const matches=rows.filter(r=>!r.checked_in_at&&(all||query.trim()||r.waiver!=="Verified")&&query.toLowerCase().trim().split(/\s+/).every(q=>[r.name,r.session,r.division].join(" ").toLowerCase().includes(q)));
 const current=rows.find(r=>r.id===highlight);
 function close(){setHighlight("");setQuery("");requestAnimationFrame(()=>search.current?.focus())}
 function choose(id:string){setHighlight(id);requestAnimationFrame(()=>{card.current?.focus();card.current?.scrollIntoView({block:"center"})})}
 async function save(w:Row["waiver"]){
  if(!current||current.checked_in_at||disabled||current.waiver===w)return;
  if(await onStatus(current,w))close();
 }
 return <section className="score-panel waiver-desk">
 <h2>Desk 2 · Waivers</h2>
 <p>Check the name and waiver in Rock Gym Pro (RGP). For minors, confirm the guardian waiver. Select Good only after verification. Desk 1 handles shirts, wristbands, and check-in.</p>
 {current?<div ref={card} tabIndex={-1} className="waiver-choice" onKeyDown={e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==="Escape"){close();return}
  const i=keys.indexOf(e.key.toUpperCase());
  if(i!==-1){e.preventDefault();void save(states[i])}
 }}>
 <h3>{current.name}</h3><p>{[current.round,current.division,current.session].filter(Boolean).join(" · ")}</p>
 <div aria-live="polite"><DeskUpdate row={current}/></div><p>Waiver · <strong>{waiverLabels[current.waiver]}</strong></p>
 {current.checked_in_at?<p>Already checked in.</p>:<div className="waiver-actions">{states.map((w,i)=><button className={"btn "+(i===0?"primary":"")} key={w} disabled={disabled||current.waiver===w} onClick={()=>void save(w)}><kbd>{keys[i]}</kbd> {w==="Verified"?"Good · Verified in RGP":waiverLabels[w]}</button>)}</div>}
 <button className="btn" onClick={close} disabled={disabled&&navigator.onLine}>Back to Search (Esc)</button>
 </div>:<>
 <label className="score-field">Find Competitor<input ref={search} type="search" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{
 if(e.key==="Enter"&&matches.length===1&&!e.repeat&&!e.nativeEvent.isComposing){e.preventDefault();choose(matches[0].id)}
 if(e.key==="ArrowDown"){e.preventDefault();document.querySelector<HTMLButtonElement>(".waiver-list button")?.focus()}
 }}/></label>
 <label className="checkin-checkbox"><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/> Include Good Waivers</label>
 <p className="small">{matches.length} matches. Search includes verified names. Press Enter for one match, then G for Good, F for Filling Out Today, or N for Needs Waiver.</p>
 <div className="waiver-list" onKeyDown={e=>{if(e.target instanceof HTMLButtonElement&&["ArrowUp","ArrowDown"].includes(e.key)){e.preventDefault();const next=e.key==="ArrowUp"?e.target.previousElementSibling:e.target.nextElementSibling;if(next instanceof HTMLButtonElement)next.focus();else if(e.key==="ArrowUp")search.current?.focus()}}}>
 {matches.map(r=><button key={r.id} className="checkin-person" onClick={()=>choose(r.id)}><div><strong>{r.name}</strong><span>{[r.division,r.session].filter(Boolean).join(" · ")}</span><DeskUpdate row={r}/></div><span>{waiverLabels[r.waiver]}</span></button>)}
 </div></>}
 </section>
}

type Change={at:string;changes:Record<string,[unknown,unknown]>};
const labels:Record<string,string>={arrived_at:"Arrival",desk_note:"Staff note",desk_status:"Follow-up status",shirt_size:"Shirt size",division:"Bracket",waiver:"Waiver",shirt_received:"Shirt given",wristband:"Band given",checked_in_at:"Check-in",session:"Wave",age_group:"Age group",registered_on:"Registered",ascl:"ASCL",shirt_eligibility:"Shirt eligibility",gender:"Gender category",name:"Name",round:"Round"};
function display(k:string,v:unknown){
 if(k==="arrived_at")return v?"Here":"Not here";
 if(k==="checked_in_at")return v?"Checked in":"Not checked in";
 if(k==="waiver")return waiverLabels[v as Row["waiver"]]||String(v);
 return v===true?"Yes":v===false?"No":String(v||"Blank");
}
export function ChangeLog({token,row}:{token:string;row:Row}){
 const [show,setShow]=useState(false);
 const [entries,setEntries]=useState<Change[]|null>(null);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  if(!show)return;
  let active=true;setEntries(null);setFailed(false);
  void checkinRequest<{history:Change[]}>(token,{action:"history",event:row.event_id,id:row.id}).then(x=>{if(active)setEntries(x.history)}).catch(()=>{if(active)setFailed(true)});
  return ()=>{active=false};
 },[show,row.event_id,row.id,row.revision,token]);
 return <details className="quick-more" onToggle={e=>setShow(e.currentTarget.open)}><summary>Change Log</summary>
 <p className="small">Saved times in Colorado. Offline entries show when they synced.</p>
 {failed?"Unable to load. Reconnect and reopen the log.":!entries?"Loading…":!entries.length?"No changes recorded since logging began.":entries.map((entry,i)=><div className="change-item" key={entry.at+i}><strong>{new Date(entry.at).toLocaleString("en-US",{timeZone:"America/Denver",weekday:"short",month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",second:"2-digit",timeZoneName:"short"})}</strong>
 {Object.entries(entry.changes).map(([k,[before,after]])=><div key={k}>{labels[k]||k} · {display(k,before)} to <b>{display(k,after)}</b></div>)}</div>)}
 </details>
}
