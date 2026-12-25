import {WaiverDesk,ChangeLog,waiverLabels} from "./WaiverDesk";
import {useCheckinQueue} from "../../lib/checkinQueue";
import {signedIn} from "../../lib/usage";
import React,{useEffect,useRef,useState} from "react";
import {checkinRequest,disableAutoSelect,sheetAccess,sheetRows,sheetTabs,signInButton,sheetDownloadUrl,SheetTab} from "../../lib/checkinApi";
import {Entry,Row,EventConfig,Round,rounds,emptyEntry,parseRoster,parseDelimited,shirtStatus,wristbandPolicy,googleSheetId,eligibleToCheckIn,needsAge} from "../../lib/checkinLogic";
import "../../styles/checkin.css";
type Role="admin"|"staff"|"pending"|"none"|"revoked";
type Access={google_sub:string;email:string;status:string;requested_at:string};
const err=(e:unknown)=>e instanceof TypeError||e instanceof DOMException?"Connection interrupted. Save status unknown. Refresh the roster before retrying or issuing items again.":e instanceof Error?e.message:"Request failed. Try again.";
const waiverURL="https://app.rockgympro.com/waiver/esign/sportclimbingcenterco/fc31702e-7c9a-481c-9c61-2a46b825a6b2";
const money=(n:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n);
function arrivalInfo(r:Row,event:EventConfig){
 const status=shirtStatus(r,event);
 const size=(r.shirt_size||"").trim();
 const sized=!!size&&!/^(n\/?a|none|no|unknown|-+)$/i.test(size);
 const free=r.round!=="ASCL Only"||event.ascl_finals==="free";
 const shirt=status==="Eligible"&&sized;
 const flags:string[]=[];
 if(r.desk_status==="Hold")flags.push("Check-in on hold. "+(r.desk_note||"Ask the lead before continuing."));
 if(r.waiver!=="Verified")flags.push(waiverLabels[r.waiver]+" · Ask Desk 2 to verify the "+(r.age_group==="Under 18"?"guardian ":"")+"waiver in RGP.");
 if(r.round==="Citizens"&&!r.division.trim())flags.push("Confirm the bracket.");
 if(r.round==="Citizens"&&!r.session.trim())flags.push("Confirm the wave.");
 if(needsAge(r)&&r.age_group==="Unknown")flags.push("Confirm the age group.");
 if(r.age_group==="Under 18"&&r.round!=="ASCL Only"&&r.ascl==="Unknown")flags.push("Ask if they’re also competing in ASCL.");
 if(!r.checked_in_at&&(r.shirt_received||r.wristband))flags.push("Check previous handouts before giving anything else.");
 if(!r.checked_in_at&&!r.shirt_received&&status==="Review")flags.push("Shirt eligibility is unclear. Confirm with the lead or leave the shirt unchecked.");
 if(!r.checked_in_at&&!r.shirt_received&&!sized&&status!=="Not Eligible"&&r.round!=="ASCL Only")flags.push("Ask for a shirt size or leave the shirt unchecked.");
 if(!free&&!r.wristband&&event.ascl_finals==="confirm")flags.push("Ask the lead about finals admission before giving a band.");
 const kit=[r.shirt_received?"Shirt already given":status==="Not Eligible"?"No shirt":(sized?"Shirt "+size:"Shirt size unknown")+(status==="Review"?" · confirm eligibility":""),r.wristband?"Band already given":free?"Free wristband":event.ascl_finals==="paid"?"No free band":"Confirm band"].join(" · ");
 return {flags,kit,shirt,free};
}
function isHere(r:Row){return !!(r.arrived_at||r.checked_in_at)}
function nameKey(r:Row){return r.name.trim().replace(/\s+/g," ").toLowerCase()}
function ArrivalReview({row,event,duplicates,onExit,onCommit,offline}:{row:Row;event:EventConfig;duplicates:Row[];onExit:(details:boolean)=>void;onCommit:(r:Row,clear:boolean,details:boolean)=>Promise<void>;offline:boolean}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=dialog.current! as HTMLDialogElement & {showModal():void;close():void};el.showModal();return ()=>el.close()},[]);
 const {flags,shirt,free}=arrivalInfo(row,event);
 const [note,setNote]=useState(row.desk_note||"");
 const [status,setStatus]=useState(row.desk_status||"None");
 const [giveShirt,setShirt]=useState(shirt&&!row.shirt_received&&!row.checked_in_at);
 const [giveBand,setBand]=useState(free&&!row.wristband&&!row.checked_in_at);
 const [saving,setSaving]=useState(false),[error,setError]=useState("");
 const [initial]=useState(row);
 const changed=initial.revision!==row.revision&&Object.keys(initial).some(k=>!["revision","updated_at","waiver"].includes(k)&&initial[k as keyof Row]!==row[k as keyof Row]);
 const duplicate=duplicates.length>0&&!row.checked_in_at;
 const hold=duplicate||status==="Hold"||row.desk_status==="Hold";
 const clear=!!row.checked_in_at||(!hold&&eligibleToCheckIn(row)&&!flags.some(f=>!f.startsWith("Check previous handouts")));
 const dirty=note!==(row.desk_note||"")||status!==(row.desk_status||"None");
 const leave=(details:boolean)=>{if(!saving&&(!dirty||window.confirm("Discard unsaved note changes? The arrival stays recorded.")))onExit(details)};
 async function commit(details:boolean){
  if(saving||changed||offline)return;
  setSaving(true);setError("");
  try{await onCommit({...row,desk_note:note,desk_status:status,shirt_received:row.shirt_received||(!hold&&shirt&&giveShirt),wristband:row.wristband||(!hold&&free&&giveBand)},clear,details)}
  catch(e){setError(err(e));setSaving(false)}
 }
 return <dialog className="arrival-review" ref={dialog} aria-labelledby="review-title" onCancel={e=>{e.preventDefault();leave(false)}}>
 <div className="checkin-toolbar"><strong>{row.checked_in_at?"Checked in":offline&&!isHere(row)?"Arrival queued":"Here"} · {row.name}</strong><button className="btn" disabled={saving} onClick={()=>leave(false)}>Close</button></div>
 <p>{[row.round,row.division,row.session].filter(Boolean).join(" · ")}</p>
 <p aria-live="polite"><strong>Waiver · {waiverLabels[row.waiver]}</strong></p><h2 id="review-title">Handouts</h2>
 <div className="here-kit">
 <label><input type="checkbox" checked={row.shirt_received||(!hold&&shirt&&giveShirt)} disabled={saving||hold||!shirt||row.shirt_received||offline||changed} onChange={e=>setShirt(e.target.checked)}/>Shirt {row.shirt_size||"· no size"}<small>{row.shirt_received?"Already given":!shirt?"Check details":hold?"Wait":"Given"}</small></label>
 <label><input type="checkbox" checked={row.wristband||(!hold&&free&&giveBand)} disabled={saving||hold||!free||row.wristband||offline||changed} onChange={e=>setBand(e.target.checked)}/>Wristband<small>{row.wristband?"Already given":!free?"Check admission":hold?"Wait":"Given"}</small></label></div>
 <div className="here-warning" role="status">
 {offline&&<p>Offline. Keep this tab open for sync. Notes and handout changes need a connection.</p>}
 {!clear&&<strong>Here · Not cleared to climb</strong>}
 {duplicate&&<p>Possible duplicate. Compare the other registration before handing out items · {duplicates.map(r=>[r.round,r.session,r.division,isHere(r)?"Here":""].filter(Boolean).join(" · ")).join(", ")}</p>}
 {flags.map(v=><p key={v}>{v}</p>)}
 {status==="Follow Up"&&<p>Follow-up needed</p>}
 {changed&&<p>Another desk edited this entry. Close and reopen to review the latest details.</p>}
 {error&&<p role="alert">{error}</p>}</div>
 {!hold&&!offline&&<small>Uncheck anything you didn’t give. Save to record handouts.</small>}
 <label className="score-field">Staff Note<textarea disabled={offline||saving||changed} rows={2} maxLength={300} placeholder="What needs attention? No contact or payment details." value={note} onChange={e=>{setNote(e.target.value);if(status==="None"||status==="Resolved")setStatus("Follow Up")}}/></label>
 <label className="score-field">Next Step<select value={status} disabled={saving||offline||changed} onChange={e=>setStatus(e.target.value as NonNullable<Row["desk_status"]>)}><option value="None">No follow-up</option><option value="Follow Up">Follow up later</option>{!row.checked_in_at&&<option value="Hold">Hold check-in</option>}<option value="Resolved">Resolved</option></select></label>
 <div className="desk-actions"><button className="btn primary" disabled={saving||offline||changed} onClick={()=>void commit(false)}>{saving?"Saving…":clear&&!row.checked_in_at?"Finish Check-In":"Save & Close"}</button>
 <button className="btn" disabled={saving||offline} onClick={()=>dirty&&!changed?void commit(true):leave(true)}>{dirty&&!changed?"Save & Open Details":"Open Details"}</button></div>
 <small>Close keeps the arrival only. Open Details to edit the registration or see the change log.</small></dialog>
}
function Header(){return <header className="directory-header"><h1>Competitor Check-In</h1><p>Select They’re Here when a climber arrives. Desk 2 verifies waivers in Rock Gym Pro (RGP).</p></header>}
export default function CheckIn(){
 const [token,setToken]=useState(""),[role,setRole]=useState<Role>("none"),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);const google=useRef<HTMLDivElement>(null);
 async function authenticate(t:string){setBusy(true);setNotice("");try{const a=await checkinRequest<{role:Role}>(t,{action:"status"});setToken(t);setRole(a.role);if(a.role==="admin"||a.role==="staff")signedIn("check-in")}catch(e){setNotice(err(e))}finally{setBusy(false)}}
 useEffect(()=>{if(!token&&google.current)void signInButton(google.current,t=>void authenticate(t)).catch(e=>setNotice(err(e)))},[token]);
 async function status(request=false){setBusy(true);setNotice("");try{const a=await checkinRequest<{role:Role}>(token,{action:request?"request":"status"});setRole(a.role)}catch(e){setNotice(err(e))}finally{setBusy(false)}}
 return <div className="directory checkin"><Header/>{!token?<section className="score-panel checkin-auth"><h2>Staff Sign-In</h2><p>Sign in with your Google account. Approved SCC accounts can access competition rosters.</p><div ref={google}/>{busy&&<p>Verifying Account…</p>}</section>:<><div className="checkin-toolbar"><span className="checkin-tag">{role==="admin"?"Administrator":role==="staff"?"Approved Staff":role==="pending"?"Pending Approval":role==="revoked"?"Access Revoked":"Access Required"}</span><button className="btn" onClick={()=>{disableAutoSelect();setToken("");setRole("none");setNotice("")}}>Sign Out</button></div>{role==="admin"||role==="staff"?<Board token={token} admin={role==="admin"}/>:<section className="score-panel checkin-auth"><h2>{role==="pending"?"Access Requested":role==="revoked"?"Access Revoked":"Request Check-In Access"}</h2><p>{role==="pending"?"An administrator can approve your request from this page. Refresh your access after approval.":role==="revoked"?"Contact an administrator if you need access restored.":"Only approved SCC staff may view or modify competitor information."}</p><div className="link-row">{role==="none"&&<button className="btn primary" disabled={busy} onClick={()=>void status(true)}>Request Access</button>}<button className="btn" disabled={busy} onClick={()=>void status()}>Refresh Access</button></div></section>}</>}{notice&&<p role="status" className="guide-note">{notice}</p>}</div>
}
const defaultConfig={title:"Battle of Brawn 2027",shirt_cutoff:"",spectator_fee:5,ascl_finals:"confirm" as const};
function Board({token,admin}:{token:string;admin:boolean}){
 const [events,setEvents]=useState<EventConfig[]>([]),[event,setEvent]=useState<EventConfig|null>(null),[rows,setRows]=useState<Row[]>([]),[requests,setRequests]=useState<Access[]>([]);
 const [filter,setFilter]=useState(""),[round,setRound]=useState("All"),[wave,setWave]=useState("All"),[arrival,setArrival]=useState("All"),[selected,setSelected]=useState<Row|null>(null),[showAdd,setShowAdd]=useState(false);
 const [config,setConfig]=useState<Omit<EventConfig,"id">>(defaultConfig),[creating,setCreating]=useState(false),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
 const [view,setView]=useState<"roster"|"setup"|"access"|"waivers">("roster"),[filtersOpen,setFiltersOpen]=useState(false);
 const searchRef=useRef<HTMLInputElement>(null);
 const [lastSync,setLastSync]=useState("");
 const queue=useCheckinQueue(token,updated=>setRows(prev=>prev.map(r=>r.event_id===updated.event_id&&r.id===updated.id&&r.revision<updated.revision?updated:r)));
 const pendingIds=new Set(queue.tickets.filter(t=>t.event===event?.id).map(t=>t.id));
 const [offline,setOffline]=useState(!navigator.onLine);
 useEffect(()=>{
  const network=()=>setOffline(!navigator.onLine);
  window.addEventListener("online",network);window.addEventListener("offline",network);
  return ()=>{window.removeEventListener("online",network);window.removeEventListener("offline",network)};
 },[]);
 useEffect(()=>{
  if(view!=="roster"||!loaded||selected||showAdd)return;
  searchRef.current?.focus({preventScroll:true});
  const key=(e:KeyboardEvent)=>{
   if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!(e.target instanceof HTMLInputElement)&&!(e.target instanceof HTMLTextAreaElement)&&!document.querySelector("dialog[open]")){
    e.preventDefault();searchRef.current?.focus();searchRef.current?.select();
   }
  };
  document.addEventListener("keydown",key);return ()=>document.removeEventListener("keydown",key);
 },[loaded,view,selected,showAdd]);
 const request=<T,>(p:Record<string,unknown>)=>checkinRequest<T>(token,p);
 async function run(f:()=>Promise<void>){setBusy(true);setNotice("");try{await f();return true}catch(e){setNotice(err(e));return false}finally{setBusy(false)}}
 async function open(id:string){const x=await request<{event:EventConfig;rows:Row[]}>({action:"roster",event:id});setLastSync("");setEvent(x.event);setConfig({...x.event,shirt_cutoff:x.event.shirt_cutoff||""});setRows(old=>{const latest=new Map(old.map(r=>[r.id,r] as const));return x.rows.map(r=>{const prev=latest.get(r.id);return prev&&prev.revision>r.revision?prev:r})});setSelected(null);setShowAdd(false);setRound("All");setWave("All");setArrival("All");setFilter("");setCreating(false)}
 async function list(){const x=await request<{events:EventConfig[]}>({action:"events"});setEvents(x.events);return x.events}
 async function access(){const x=await request<{requests:Access[]}>({action:"access-list"});setRequests(x.requests)}
 useEffect(()=>{void run(async()=>{const evs=await list();if(evs.length)await open(evs[0].id);else if(admin){setCreating(true);setView("setup")}if(admin)await access();setLoaded(true)})
 },[token]);
 async function refreshRows(){if(!event)return;const x=await request<{event:EventConfig;rows:Row[]}>({action:"roster",event:event.id});setRows(old=>{const latest=new Map(old.map(r=>[r.id,r] as const));return x.rows.map(r=>{const prev=latest.get(r.id);return prev&&prev.revision>r.revision?prev:r})});setEvent(x.event);setSelected(null);setShowAdd(false)}
 function closePerson(){setSelected(null);setShowAdd(false);requestAnimationFrame(()=>{searchRef.current?.focus({preventScroll:true});searchRef.current?.scrollIntoView({block:"center"})})}
 async function saveRow(row:Row,checked:boolean){
  if(!event||pendingIds.has(row.id))return;
  if(!navigator.onLine&&!queue.ready){setNotice("Offline storage unavailable. Wait for a connection before issuing items.");return}
  await run(async()=>{
   const base=rows.find(r=>r.id===row.id);
   const queueArrival=async()=>{
    if(!checked||!base||base.checked_in_at)throw Error("Refresh the roster online to confirm this change.");
    await queue.enqueue(row,base);closePerson();setFilter("");setNotice(row.name+" pending sync on this device. Do not issue items again.");
   };
   if(!navigator.onLine){await queueArrival();return}
   try{
    const x=await request<{row:Row}>({action:"save",event:event.id,row:{...row,checked_in:checked}});
    setRows(prev=>prev.map(r=>r.id===x.row.id?x.row:r));
    if(checked){closePerson();setFilter("")}else setSelected(x.row);
    setNotice(checked?x.row.name+" checked in.":"Competitor details saved.");
   }catch(e){
    if((e instanceof TypeError||e instanceof DOMException)&&checked&&base&&!base.checked_in_at){await queueArrival();return}
    throw e;
   }
  })
 }
 async function add(row:Entry){if(!event)return;await run(async()=>{await request({action:"add",event:event.id,rows:[{...row,source_key:"manual:"+Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,"0")).join("")}]});await refreshRows();setWave("All");setRound("All");setArrival("All");setFilter(row.name);closePerson();setNotice("Added "+row.name+". Verify the waiver in RGP before check-in.")})}
 async function saveEvent(){await run(async()=>{const x=await request<{event:EventConfig}>({action:creating||!event?"create-event":"settings",event:event?.id,...config});await list();await open(x.event.id);setView("setup");setNotice("Competition saved.")})}
 const waveOptions=Array.from(new Set(rows.filter(r=>round==="All"||r.round===round).map(r=>r.session).filter(Boolean))).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 const needsFollow=(r:Row)=>r.desk_status==="Follow Up"||r.desk_status==="Hold";
 const counts=new Map<string,number>();
 for(const r of rows)counts.set(nameKey(r),(counts.get(nameKey(r))||0)+1);
 const possibleDuplicate=(r:Row)=>(counts.get(nameKey(r))||0)>1;
 const needsAction=(r:Row)=>needsFollow(r)||(!r.checked_in_at&&(isHere(r)||possibleDuplicate(r)||arrivalInfo(r,event!).flags.length>0));
 const matches=rows.filter(r=>filter.trim().toLowerCase().split(/\s+/).every(term=>[r.name,r.division,r.gender,r.session,r.round,r.desk_note,r.round!=="ASCL Only"&&r.ascl==="Yes"?"ASCL + Brawn":""].join(" ").toLowerCase().includes(term))&&(round==="All"||r.round===round)&&(wave==="All"||r.session===wave)&&(arrival==="All"||(arrival==="Here · Review"?isHere(r)&&!r.checked_in_at:arrival==="Needs Action"?needsAction(r):arrival==="Follow Up"?needsFollow(r):arrival==="Manual Adds"?r.source_key.startsWith("manual:"):arrival==="ASCL + Brawn"?r.ascl==="Yes"&&r.round!=="ASCL Only":arrival==="Resolved"?r.desk_status==="Resolved":arrival==="Not Checked In"?!r.checked_in_at:arrival==="Waiver Review"?r.waiver!=="Verified":!!r.checked_in_at)));
 function pick(r:Row){
  searchRef.current?.blur();setShowAdd(false);setSelected(r);setNotice("");
  requestAnimationFrame(()=>document.querySelector(".checkin-editor")?.scrollIntoView({block:"start"}));
 }
 const [reviewId,setReviewId]=useState<string|null>(null);
 const review=rows.find(r=>r.id===reviewId);
 const lock=useRef(false);
 async function arrive(r:Row){
  if(!event||busy||lock.current||pendingIds.has(r.id)||selected||showAdd)return;
  if(isHere(r)){setReviewId(r.id);return}
  lock.current=true;
  try{
   await run(async()=>{
    if(!navigator.onLine){
     const ready=eligibleToCheckIn(r)&&!arrivalInfo(r,event).flags.length&&!possibleDuplicate(r);
     if(ready){pick(r);setNotice("Offline. Confirm handouts and select Save Offline.");return}
     await queue.enqueue(r,r,true);setNotice("Arrival queued. Review after reconnecting.");setReviewId(r.id);return
    }
    const x=await request<{row:Row}>({action:"arrive",event:event.id,id:r.id,revision:r.revision});
    setRows(prev=>prev.map(item=>item.id===r.id?x.row:item));setReviewId(r.id);
   })
  }finally{lock.current=false}
 }
 async function commitReview(row:Row,checked:boolean,details:boolean){
  if(!event||lock.current)return;
  lock.current=true;setBusy(true);
  try{
   const x=await request<{row:Row}>({action:"save",event:event.id,row:{...row,checked_in:checked}});
   setRows(prev=>prev.map(item=>item.id===row.id?x.row:item));setReviewId(null);
   if(details)pick(x.row);
   else{setFilter("");closePerson();setNotice(row.name+(checked?" checked in.":" is here. Review still needed."))}
  }finally{lock.current=false;setBusy(false)}
 }
 const arrived=rows.filter(isHere).length;
 const hereReview=rows.filter(r=>isHere(r)&&!r.checked_in_at).length;
 const pending=requests.filter(r=>r.status==="pending").length;
 function newEvent(){setCreating(true);setConfig({...defaultConfig});setView("setup");setSelected(null);setShowAdd(false);setNotice("")}
 const [syncIssue,setSyncIssue]=useState(false);
 const version=rows.reduce((n,r)=>n+r.revision+1,0);
 const eventId=event?.id;
 useEffect(()=>{
  if(!eventId||offline||!loaded||busy||(view!=="roster"&&view!=="waivers"))return;
  let active=true,running=false;
  async function poll(){
   if(!active||running||document.hidden)return;
   running=true;
   try{
    const x=await checkinRequest<{rows?:Row[];unchanged?:boolean}>(token,{action:"poll",event:eventId,version});
    if(!active)return;
    setSyncIssue(!x.unchanged&&!x.rows);
    if(x.rows){const latest=x.rows;setRows(old=>{const prev=new Map(old.map(r=>[r.id,r] as const));return latest.map(r=>{const local=prev.get(r.id);return local&&local.revision>=r.revision?local:r})})}
   }catch{if(active)setSyncIssue(true)}finally{running=false}
  }
  const timer=window.setInterval(()=>void poll(),5000);
  document.addEventListener("visibilitychange",poll);
  return ()=>{active=false;window.clearInterval(timer);document.removeEventListener("visibilitychange",poll)};
 },[token,offline,loaded,eventId,version,view,busy]);
 function chooseView(v:"roster"|"setup"|"access"|"waivers"){setView(v);setNotice("");setSelected(null);setShowAdd(false);if(v==="access")void run(access)}
 return <div className="checkin-board">
 {event&&view==="roster"&&<div className="here-top"><strong>Desk 1 · Arrivals</strong><button className="btn primary" disabled={busy||offline||showAdd} onClick={()=>{if(selected&&!window.confirm("Leave details and discard unsaved edits?"))return;setSelected(null);setShowAdd(true);requestAnimationFrame(()=>document.querySelector(".checkin-editor")?.scrollIntoView({block:"start"}))}}>Add Competitor</button></div>}
 <section className="checkin-eventbar"><label className="score-field">Competition<select value={event?.id||""} disabled={busy} onChange={e=>void run(async()=>{await open(e.target.value);setView("roster")})}><option value="" disabled>Select a Competition</option>{events.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>{admin&&<button className="btn checkin-new" disabled={busy} onClick={newEvent}>New Event</button>}</section>
 <nav className="checkin-nav" aria-label="Check-in sections"><button type="button" className={"btn "+(view==="roster"?"active":"")} aria-pressed={view==="roster"} onClick={()=>chooseView("roster")}>Desk 1 · Check-In</button><button type="button" disabled={!event||busy} className={"btn "+(view==="waivers"?"active":"")} aria-pressed={view==="waivers"} onClick={()=>chooseView("waivers")}>Desk 2 · Waivers</button>{admin&&<><button type="button" className={"btn "+(view==="setup"?"active":"")} aria-pressed={view==="setup"} onClick={()=>chooseView("setup")}>Setup & Import</button><button type="button" className={"btn "+(view==="access"?"active":"")} aria-pressed={view==="access"} onClick={()=>chooseView("access")}>Staff Access{pending?" ("+pending+")":""}</button></>}</nav>
 {notice&&(!event||view!=="roster")&&<p role="status" className="checkin-notice">{notice}</p>}{busy&&<p role="status" className="small checkin-loading">Working…</p>}
 {!loaded&&!busy&&<button className="btn" onClick={()=>void run(async()=>{const evs=await list();if(evs.length)await open(evs[0].id);if(admin)await access();setLoaded(true)})}>Retry Loading</button>}
 {event?.title.toLowerCase().includes("(test)")&&<p className="checkin-test">Test event · Practice only. Do not use as official check-in.</p>}
 {view==="access"&&admin&&<section className="score-panel"><div className="checkin-toolbar"><h2>Staff Access</h2><button className="btn" disabled={busy} onClick={()=>void run(access)}>Refresh</button></div><p className="small">Approve or revoke SCC check-in access.</p>{requests.length?requests.map(r=><div className="checkin-access" key={r.google_sub}><div><strong>{r.email}</strong><span className="small">{r.status}</span></div><button className="btn" disabled={busy} onClick={()=>void run(async()=>{const x=await request<{requests:Access[]}>({action:"access-set",subject:r.google_sub,status:r.status==="approved"?"revoked":"approved"});setRequests(x.requests)})}>{r.status==="approved"?"Revoke":"Approve"}</button></div>):<p className="small">No staff listed.</p>}</section>}
 {admin&&<div hidden={view!=="setup"} className="checkin-setup">
 {creating||!event?<section className="score-panel"><h2>New Competition</h2><form className="checkin-form" onSubmit={e=>{e.preventDefault();void saveEvent()}}><EventFields config={config} setConfig={setConfig}/><div className="checkin-actions"><button className="btn primary" disabled={busy} type="submit">Create Competition</button>{event&&<button className="btn" type="button" onClick={()=>{setCreating(false);setConfig({...event,shirt_cutoff:event.shirt_cutoff||""})}}>Cancel</button>}</div></form></section>:<>
 {pendingIds.size>0&&<p role="alert">Finish pending check-ins before importing this roster.</p>}<ImportPanel key={event.id} busy={busy||pendingIds.size>0} event={event} rows={rows} token={token} onImport={async entries=>{const ok=await run(async()=>{const x=await request<{added:number;changed:number;skipped:number}>({action:"import",event:event.id,rows:entries});await refreshRows();setLastSync(new Date().toLocaleTimeString());setNotice(x.added+" added, "+x.changed+" updated, and "+x.skipped+" skipped."+(x.skipped?" Review changed rows before retrying.":""))});if(ok)setView("roster");return ok}}/>
 <details className="score-panel checkin-details"><summary>Competition Settings</summary><form className="checkin-form" onSubmit={e=>{e.preventDefault();void saveEvent()}}><EventFields config={config} setConfig={setConfig}/><button type="submit" className="btn primary" disabled={busy}>Save Settings</button></form></details>
 <WaiverBatch rows={rows} busy={busy} onVerify={async list=>{await run(async()=>{const x=await request<{added:number;skipped:number}>({action:"waiver-batch",event:event.id,rows:list.map(r=>({id:r.id,revision:r.revision}))});await refreshRows();setNotice("Verified "+x.added+" waivers; "+x.skipped+" unchanged or changed elsewhere.")})}}/>
 </>}</div>}
 {queue.issue&&<p className="checkin-notice" role="alert">{queue.issue}</p>}
 {queue.tickets.length>0&&<section className="score-panel"><strong role="status">{queue.tickets.length} Pending on This Device</strong>
 <p>Keep this page open. Sync resumes automatically online. After closing, reopen Check-In with the same Google account and browser. Do not repeat handouts.</p>
 <button className="btn" disabled={offline} onClick={queue.retry}>Retry Sync</button>
 <details open={queue.review.length>0}><summary>{queue.review.length?queue.review.length+" Need Review":"View Pending Check-Ins"}</summary>
 {queue.tickets.map(t=>{
  const local=rows.find(r=>r.id===t.id&&r.event_id===t.event);
  return <div key={t.key} className="small">{events.find(e=>e.id===t.event)?.title} · {local?.name||"Open this event to view the name"} · {new Date(t.at).toLocaleTimeString()} · {t.shirt?t.size+" shirt":"No shirt"} · {t.band?"Band":"No band"}
  {queue.review.includes(t.key)&&<p role="alert">Review required. The record changed, is unavailable, or is over a day old. Confirm the actual handouts before clearing this local copy. {local&&<>Server record · {local.checked_in_at?"Checked in":"Not checked in"} · {local.shirt_received?local.shirt_size+" shirt":"No shirt"} · {local.wristband?"Band":"No band"}</>} <button className="btn" disabled={offline||event?.id!==t.event} onClick={()=>void queue.dismiss(t)}>Clear Local Copy</button></p>}</div>
 })}</details></section>}
 {event&&(view==="roster"||view==="waivers")&&syncIssue&&!offline&&<p role="alert" className="score-warning">Desk updates paused. Check your connection or sign in again before relying on waiver status.</p>}
 {view==="waivers"&&event&&<>
 {offline&&<p className="score-warning">Reconnect to save waivers. Use one desk while offline.</p>}
 <WaiverDesk key={event.id} rows={rows} disabled={busy||offline} onStatus={(r,w)=>run(async()=>{
  const x=await request<{row:Row}>({action:"waiver",event:event.id,id:r.id,revision:r.revision,waiver:w});
  setRows(prev=>prev.map(item=>item.id===r.id?x.row:item));setNotice(r.name+" · "+waiverLabels[w]+" saved. Desk 1 updates automatically.");
 })}/>
 </>}
 {view==="roster"&&event&&<>
 <section className="score-panel checkin-controls">
 <div className="checkin-progress"><div><strong>{arrived}<small> / {rows.length}</small></strong><span>Here</span></div><div><strong>{rows.length-arrived}</strong><span>Remaining</span></div><div><strong>{arrived-hereReview}</strong><span>Checked In</span></div></div>
 <progress aria-label="Check-in progress" value={arrived} max={Math.max(rows.length,1)}/>
 {offline&&<p className="checkin-notice" role="alert">Offline. Use one desk. Ready competitors can be saved on this device. Registration edits and waiver changes need a connection. Keep this page open until all pending items sync.</p>}
 <div className="checkin-searchline"><label className="score-field">Find Competitor<input ref={searchRef} type="search" autoComplete="off" value={filter} onChange={e=>{setFilter(e.target.value);setSelected(null);setNotice("")}} onKeyDown={e=>{if(e.key==="ArrowDown"&&matches.length){e.preventDefault();document.querySelector<HTMLButtonElement>(".checkin-person:not(:disabled)")?.focus()}if(e.key==="Enter"&&!e.repeat&&!e.nativeEvent.isComposing&&filter.trim()&&matches.length===1&&!pendingIds.has(matches[0].id)&&!busy){e.preventDefault();if((e.ctrlKey||e.metaKey)&&!selected&&!showAdd)void arrive(matches[0]);else pick(matches[0])}}} placeholder="Search name, category, or wave"/></label><button className="btn" type="button" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(v=>!v)}>Filters{round!=="All"||wave!=="All"||arrival!=="All"?" •":""}</button></div>
 {!selected&&!showAdd&&<div className="desk-actions">
 {(["Here · Review","Needs Action","Follow Up","Manual Adds"] as const).map(status=><button type="button" key={status} className="btn" aria-pressed={arrival===status} onClick={()=>{setFilter("");setWave("All");setRound("All");setArrival(arrival===status?"All":status)}}>{status} ({rows.filter(r=>status==="Here · Review"?isHere(r)&&!r.checked_in_at:status==="Needs Action"?needsAction(r):status==="Follow Up"?needsFollow(r):r.source_key.startsWith("manual:")).length})</button>)}</div>}
 {filtersOpen&&<div className="checkin-filters"><label className="score-field">Round<select value={round} onChange={e=>{setRound(e.target.value);setWave("All")}}>{["All",...rounds].map(v=><option key={v}>{v}</option>)}</select></label><label className="score-field">Session / Wave<select value={wave} onChange={e=>setWave(e.target.value)}>{["All",...waveOptions].map(v=><option key={v}>{v}</option>)}</select></label><label className="score-field">Status<select value={arrival} onChange={e=>setArrival(e.target.value)}>{["All","Not Checked In","Checked In","Waiver Review","Here · Review","Needs Action","Follow Up","Manual Adds","ASCL + Brawn","Resolved"].map(v=><option key={v}>{v}</option>)}</select></label><button type="button" className="btn" onClick={()=>{setRound("All");setWave("All");setArrival("All");setFilter("")}}>Clear Filters</button></div>}
 {notice&&!selected&&<p role="status" className="checkin-notice">{notice}</p>}
 {!selected&&!showAdd&&<p className="quick-hint">Select <b>They’re Here</b> first. Check handouts and yellow warnings, then save. Use <b>Here · Review</b> to come back later.</p>}
 {!selected&&!showAdd&&<small>/ Search · Up or Down Choose · Enter Details · Ctrl or Cmd + Enter Arrival (one match)</small>}
 {lastSync&&<small>Last import this session · {lastSync}</small>}
 <div className="checkin-roster-actions"><span className="small">{matches.length} competitors</span><button className="btn" disabled={busy} onClick={()=>void run(refreshRows)}>Refresh Roster</button>{admin&&<button className="btn" disabled={busy||!!selected||showAdd||pendingIds.size>0} onClick={()=>{chooseView("setup");requestAnimationFrame(()=>document.querySelector(".checkin-import")?.scrollIntoView({block:"start"}))}}>Sync Sheet</button>}</div>
 </section>
 <div className={"checkin-workspace"+(selected||showAdd?" editing":"")}><section className="score-panel checkin-results" aria-label="Competitors" onKeyDown={e=>{
 if(e.target instanceof HTMLButtonElement){
  if(e.key==="Escape"){e.preventDefault();searchRef.current?.focus()}
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){
   e.preventDefault();
   const buttons=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>(e.target.matches(".arrival-action")?".arrival-action:not(:disabled)":".checkin-person:not(:disabled)"));
   const next=buttons[buttons.indexOf(e.target)+(e.key==="ArrowDown"?1:-1)];
   if(next)next.focus();else if(e.key==="ArrowUp")searchRef.current?.focus()
  }
 }
 }}>
 {matches.length?matches.map(r=>{
 const {flags,kit}=arrivalInfo(r,event);
 const waiting=pendingIds.has(r.id);
 const done=!!r.checked_in_at;
 return <div className="arrival-row" key={r.id}>
 <button type="button" className={"checkin-person"+(selected?.id===r.id?" selected":"")} disabled={busy||waiting} onClick={()=>pick(r)}>
 <div><strong>{r.name}</strong>{(needsFollow(r)||r.desk_note)&&<span className="desk-flag">{r.desk_status==="None"?"Note":r.desk_status} · {r.desk_note}</span>}<span>{[r.ascl==="Yes"&&r.round!=="ASCL Only"?"ASCL + Brawn":r.round,r.division,r.gender,r.session].filter(Boolean).join(" · ")}</span>
 {!done&&!waiting&&<span className="arrival-kit">{kit}</span>}</div>
 <div><span className={"checkin-tag "+(done||(!isHere(r)&&!possibleDuplicate(r)&&!flags.length)?"ok":"warn")}>{waiting?"Pending Sync":done?"Checked In":isHere(r)?"Here · Review":possibleDuplicate(r)?"Possible duplicate":flags.length?(r.waiver==="Verified"?"Review":waiverLabels[r.waiver]):"Ready"}</span><span className="small">Details</span></div></button>
 {!waiting&&!selected&&!showAdd&&<button type="button" className="btn primary arrival-action" aria-label={(isHere(r)?"Review":"They’re Here")+" · "+r.name} onClick={e=>{if(e.detail<2)void arrive(r)}} disabled={busy}>{isHere(r)?"Review":"They’re Here"}</button>}
 </div>}):<div className="checkin-empty"><p>{rows.length?"No matching competitors.":"No competitors yet."}</p>{!rows.length&&admin&&<button className="btn primary" onClick={()=>chooseView("setup")}>Import Registration Sheet</button>}</div>}
 </section>
 {(selected||showAdd)&&<section className="score-panel checkin-editor" aria-label="Competitor details">{selected&&notice&&<p role="status" className="checkin-notice">{notice}</p>}{showAdd?<ManualAdd rows={rows} seed={filter.trim()} busy={busy||offline} onSave={add} onClose={closePerson}/>:selected?<Person token={token} latest={rows.find(r=>r.id===selected.id)||selected} key={selected.id+":"+selected.revision} row={selected} event={event} offline={offline} busy={busy||pendingIds.has(selected.id)} onSave={saveRow} onClose={closePerson}/>:null}</section>}</div>
 {review&&<ArrivalReview key={review.id} row={review} event={event} offline={offline} duplicates={rows.filter(r=>r.id!==review.id&&nameKey(r)===nameKey(review))} onExit={details=>{setReviewId(null);if(details)pick(review);else{setFilter("");closePerson()}}} onCommit={commitReview}/>}
 <p className="small checkin-policyline">Finals spectator fee: {money(event.spectator_fee)}. Brawn competitors receive a free finals wristband. <a href={waiverURL} target="_blank" rel="noreferrer">Waiver</a> (valid 2 years).</p>
 </>}
 {view==="roster"&&loaded&&!event&&<section className="score-panel checkin-empty"><p>No competition selected.</p>{admin&&<button className="btn primary" onClick={newEvent}>Create Competition</button>}</section>}
 </div>;
}
function EventFields({config,setConfig}:{config:Omit<EventConfig,"id">;setConfig:React.Dispatch<React.SetStateAction<Omit<EventConfig,"id">>>}){
 return <div className="checkin-fields"><label className="score-field wide">Event Name<input required maxLength={100} value={config.title} onChange={e=>setConfig(c=>({...c,title:e.target.value}))}/></label><label className="score-field">Shirt Registration Cutoff<input type="date" value={config.shirt_cutoff||""} onChange={e=>setConfig(c=>({...c,shirt_cutoff:e.target.value}))}/><span className="small">Registrations on or before this date qualify unless overridden.</span></label><label className="score-field">Finals Spectator Fee ($)<input type="number" required min={0} max={1000} step="0.01" value={config.spectator_fee} onChange={e=>setConfig(c=>({...c,spectator_fee:Number(e.target.value)}))}/></label><label className="score-field wide">ASCL-Only Finals Admission<select value={config.ascl_finals} onChange={e=>setConfig(c=>({...c,ascl_finals:e.target.value as EventConfig["ascl_finals"]}))}><option value="confirm">Confirm With Lead</option><option value="free">Free With Wristband</option><option value="paid">Spectator Fee Applies</option></select></label></div>
}
function EntryFields({entry,onChange}:{entry:Entry;onChange:(p:Partial<Entry>)=>void}){
 return <div className="checkin-fields"><label className="score-field wide">Competitor Name<input required maxLength={120} value={entry.name} onChange={e=>onChange({name:e.target.value})}/></label><label className="score-field">Round<select value={entry.round} onChange={e=>{const round=e.target.value as Round;onChange({round,...(round==="ASCL Only"?{ascl:"Yes",session:"Wave 1 (ASCL)"}:round==="Open"?{session:"Open Qualifiers"}:{session:""})})}}>{rounds.map(v=><option key={v}>{v}</option>)}</select></label><label className="score-field">Session / Wave<input list="checkin-sessions" value={entry.session} maxLength={80} onChange={e=>onChange({session:e.target.value})} placeholder={entry.round==="Open"?"Open Qualifiers":"Wave 1, 2, or 3"}/><datalist id="checkin-sessions">{["Wave 1","Wave 2","Wave 3","Open Qualifiers","Open Finals","Wave 1 (ASCL)"].map(v=><option key={v} value={v}/>)}</datalist></label><label className="score-field">Division<input list="checkin-divisions" maxLength={80} value={entry.division} onChange={e=>onChange({division:e.target.value})}/><datalist id="checkin-divisions">{["Recreational","Beginner","Intermediate","Advanced","Open","Master's","Youth 9 & Under","Youth 10–14","Youth"].map(v=><option key={v} value={v}/>)}</datalist></label><label className="score-field">Gender Category<input maxLength={40} value={entry.gender} onChange={e=>onChange({gender:e.target.value})} list="checkin-gender"/><datalist id="checkin-gender">{["Men","Women","Combined","Boys","Girls"].map(v=><option key={v} value={v}/>)}</datalist></label><label className="score-field">Age Group<select value={entry.age_group} onChange={e=>onChange({age_group:e.target.value as Entry["age_group"]})}>{["Unknown","Under 18","18+"].map(v=><option key={v}>{v}</option>)}</select></label>{entry.round!=="ASCL Only"&&<label className="score-field">ASCL in Addition to Brawn<select value={entry.ascl} onChange={e=>onChange({ascl:e.target.value as Entry["ascl"]})}>{["Unknown","No","Yes"].map(v=><option key={v}>{v}</option>)}</select></label>}<label className="score-field">Date Registered<input type="date" value={entry.registered_on||""} onChange={e=>onChange({registered_on:e.target.value})}/></label><label className="score-field">Shirt Size<input maxLength={30} value={entry.shirt_size} onChange={e=>onChange({shirt_size:e.target.value})} placeholder="S, M, L, XL, etc."/></label><label className="score-field wide">Shirt Eligibility<select value={entry.shirt_eligibility} onChange={e=>onChange({shirt_eligibility:e.target.value as Entry["shirt_eligibility"]})}>{["By Date","Eligible","Not Eligible"].map(v=><option key={v}>{v}</option>)}</select></label></div>
}
function DeskNote({entry,change,checked=false}:{entry:Entry;change:(v:Partial<Entry>)=>void;checked?:boolean}){
 const note=entry.desk_note||"";
 return <div className="desk-note"><label className="score-field">Staff Note<textarea rows={2} maxLength={300} placeholder="What happened? What still needs doing?" value={note} onChange={e=>change({desk_note:e.target.value,...(!entry.desk_status||entry.desk_status==="None"?{desk_status:"Follow Up" as const}:{})})}/></label>
 <div className="desk-actions">{["Missing from Squarespace","Confirmation emailed","Parent’s name on order","Day before","Day of","Payment unclear"].map(tag=><button className="btn" type="button" key={tag} disabled={note.includes(tag)||note.length+tag.length+2>300} onClick={()=>change({desk_note:[note,tag].filter(Boolean).join(". "),desk_status:!checked&&(entry.desk_status==="Hold"||tag==="Payment unclear"||tag==="Parent’s name on order")?"Hold":"Follow Up"})}>{tag}</button>)}</div>
 <small>Keep contact information, receipts, and payment details out of notes.</small>
 <label className="score-field">Next Step<select value={entry.desk_status||"None"} onChange={e=>change({desk_status:e.target.value as Entry["desk_status"]})}><option value="None">No action needed</option><option value="Follow Up">Follow up later</option>{!checked&&<option value="Hold">Hold check-in</option>}<option value="Resolved">Resolved</option></select></label>
 <small>Hold for unclear payment or identity. Follow up later lets a cleared climber check in.</small></div>
}
function ManualAdd({busy,onSave,onClose,rows,seed}:{busy:boolean;rows:Row[];seed:string;onSave:(r:Entry)=>Promise<void>;onClose:()=>void}){
 const [entry,setEntry]=useState<Entry>({...emptyEntry(),name:seed.slice(0,120),desk_status:"Follow Up"});
 const change=(patch:Partial<Entry>)=>setEntry(v=>({...v,...patch}));
 const duplicates=rows.filter(r=>r.name.trim().toLowerCase()===entry.name.trim().toLowerCase());
 const kind=entry.round==="Citizens"&&entry.ascl==="Yes"?"ASCL + Brawn":entry.round;
 return <form className="checkin-form" onSubmit={e=>{e.preventDefault();void onSave(entry)}}><div className="checkin-toolbar"><h2>Add Competitor</h2><button className="btn" type="button" onClick={onClose}>Cancel</button></div>
 <label className="score-field">Climber’s Name<input required maxLength={120} value={entry.name} onChange={e=>change({name:e.target.value,distinct_climber:false})}/></label>
 <small>Use the child’s name. If the order is under a parent, search for that order first and correct the existing entry.</small>
 {!!duplicates.length&&<div className="score-warning">Already listed · {duplicates.map(r=>[r.round,r.session,r.division].join(" ")).join(", ")}<label className="checkin-checkbox"><input type="checkbox" checked={!!entry.distinct_climber} onChange={e=>change({distinct_climber:e.target.checked})}/>I confirmed this is a separate registration.</label></div>}
 <div className="desk-actions">{(["Citizens","ASCL Only","ASCL + Brawn","Open"] as const).map(k=><button type="button" className="btn" key={k} aria-pressed={kind===k} onClick={()=>change({round:k==="ASCL + Brawn"?"Citizens":k,ascl:k.startsWith("ASCL")?"Yes":"No",session:k==="ASCL Only"?"Wave 1 (ASCL)":k==="ASCL + Brawn"?"Wave 1":k==="Open"?"Open Qualifiers":"",division:k==="Open"?"Open":"",age_group:"Unknown"})}>{k}</button>)}</div>
 <div className="checkin-fields">
 {entry.round==="Citizens"&&<><label className="score-field">Wave<select value={entry.session} onChange={e=>change({session:e.target.value})}><option value="">Check later</option>{["Wave 1","Wave 2","Wave 3"].map(v=><option key={v}>{v}</option>)}</select></label>
 <label className="score-field">Bracket<select value={entry.division} onChange={e=>change({division:e.target.value})}><option value="">Check later</option>{["Youth 9 & Under","Youth 10–14","Youth","Beginner","Intermediate","Advanced","Master’s","Recreational"].map(v=><option key={v}>{v}</option>)}</select></label></>}
 {entry.round!=="ASCL Only"&&<label className="score-field">Kid / Adult{!needsAge(entry)?" (optional)":""}<select value={entry.age_group} onChange={e=>change({age_group:e.target.value as Entry["age_group"]})}><option value="Unknown">Unknown</option><option value="Under 18">Kid (under 18)</option><option value="18+">Adult</option></select></label>}
 <label className="score-field">Shirt Size<input maxLength={30} value={entry.shirt_size} onChange={e=>change({shirt_size:e.target.value})}/></label>
 <label className="score-field">Gender Category<input maxLength={40} value={entry.gender} onChange={e=>change({gender:e.target.value})}/></label>
 <label className="score-field">Registration Date<input type="date" value={entry.registered_on} onChange={e=>change({registered_on:e.target.value})}/></label></div>
 <DeskNote entry={entry} change={change}/>
 <button className="btn primary" type="submit" disabled={busy||!entry.name.trim()||!!duplicates.length&&!entry.distinct_climber}>Save to Roster</button></form>
}
function Person({row,event,busy,onSave,onClose,offline,token,latest}:{token:string;latest:Row;offline:boolean;row:Row;event:EventConfig;busy:boolean;onSave:(r:Row,checked:boolean)=>Promise<void>;onClose:()=>void}){
 const [draft,setDraft]=useState<Row>({...row,registered_on:row.registered_on||""});const status=shirtStatus(draft,event);const checked=!!row.checked_in_at;
 const [edit,setEdit]=useState(false);const [undo,setUndo]=useState(false);
 const update=(p:Partial<Row>)=>setDraft(v=>({...v,...p,...(p.name!==undefined&&p.name!==v.name?{waiver:"Unverified" as const}:{})}));
 const waiverOnly=(Object.keys(row) as (keyof Row)[]).every(k=>["waiver","updated_at","revision"].includes(k)||row[k]===latest[k]);
 const stale=latest.revision>draft.revision&&!waiverOnly;
 useEffect(()=>{
  if(waiverOnly&&latest.revision>draft.revision)setDraft(old=>({...old,waiver:latest.waiver,revision:latest.revision,updated_at:latest.updated_at}));
 },[latest,waiverOnly,draft.revision]);
 const renamed=draft.name.trim()!==row.name;
 const can=!renamed&&eligibleToCheckIn(draft)&&(checked||draft.round!=="Citizens"||!!draft.division.trim())&&!stale&&draft.revision===latest.revision;
 const [giveShirt,setGiveShirt]=useState<boolean|null>(null);
 const [giveBand,setGiveBand]=useState<boolean|null>(null);
 const panel=useRef<HTMLFormElement>(null);
 useEffect(()=>{panel.current?.focus({preventScroll:true})},[]);
 const validSize=!!draft.shirt_size?.trim()&&!/^(n\/?a|none|no|unknown|-+)$/i.test(draft.shirt_size.trim());
 const shirtAllowed=validSize&&status==="Eligible";
 const freeBand=draft.round!=="ASCL Only"||event.ascl_finals==="free";
 const shirt=giveShirt??(row.shirt_received||(!checked&&!row.arrived_at&&shirtAllowed));
 const band=giveBand??(row.wristband||(!checked&&!row.arrived_at&&freeBand));
 const issueShirt=shirt&&(shirtAllowed||row.shirt_received);
 const issueBand=band;
 const pending=busy||offline||stale;
 const problems=[
  renamed?"Save the corrected name, then verify the climber’s waiver":false,
  draft.desk_status==="Hold"?"Resolve the hold in Staff Notes":false,
  draft.waiver!=="Verified"?"Verify "+(draft.age_group==="Under 18"?"the guardian waiver":"the waiver")+" in RGP":false,
  needsAge(draft)&&draft.age_group==="Unknown"?"confirm age group":false,
  draft.age_group==="Under 18"&&draft.round!=="ASCL Only"&&draft.ascl==="Unknown"?"confirm ASCL participation":false,
  draft.round==="Citizens"&&!draft.division.trim()?"confirm the bracket":false,
  draft.round==="Citizens"&&!draft.session.trim()?"enter the wave":false
 ].filter(Boolean);
 const submit=()=>{
  if(busy||checked||!can)return;
  void onSave({...draft,shirt_received:issueShirt,wristband:issueBand},true);
 };
 return <form tabIndex={-1} ref={panel} className="checkin-form quick-desk" onSubmit={e=>e.preventDefault()} onKeyDown={e=>{
  if(e.repeat||e.nativeEvent.isComposing||busy)return;
  if(e.key==="Escape"){e.preventDefault();onClose();return}
  if((e.ctrlKey||e.metaKey||e.target===panel.current)&&e.key==="Enter"){e.preventDefault();submit();return}
  if(e.altKey||e.metaKey||e.ctrlKey||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement||(e.target instanceof HTMLInputElement&&e.target.type!=="checkbox"))return;
  if(e.key.toLowerCase()==="s"&&!checked&&!row.shirt_received&&shirtAllowed){e.preventDefault();setGiveShirt(!issueShirt)}
  if(e.key.toLowerCase()==="w"&&!checked&&!row.wristband&&freeBand){e.preventDefault();setGiveBand(!band)}
 }}>
 <div className="checkin-toolbar"><h2>{row.name}</h2><button className="btn" type="button" onClick={onClose} disabled={busy}>Back to Roster</button></div>
 <p className="small">{[draft.round,draft.division,draft.gender,draft.session].filter(Boolean).join(" · ")}</p>
 <details className="quick-more" open={row.desk_status==="Hold"||undefined}><summary>Staff Notes &amp; Name Correction{row.desk_status&&row.desk_status!=="None"?" · "+row.desk_status:""}</summary>
 {!checked&&<label className="score-field">Climber’s Name (if the order lists a parent)<input value={draft.name} maxLength={120} onChange={e=>update({name:e.target.value,waiver:"Unverified"})}/><small>Saving a different name requires a new waiver check in RGP.</small></label>}
 <DeskNote entry={draft} change={update} checked={checked}/>
 <button type="button" className="btn" disabled={pending||!draft.name.trim()||checked&&!can} onClick={()=>void onSave({...draft,waiver:renamed?"Unverified":draft.waiver,shirt_received:row.shirt_received,wristband:row.wristband},checked)}>Save Details &amp; Note</button></details>
 <div className="desk-waiver" role="status"><strong>Waiver · {waiverLabels[draft.waiver]}</strong>{draft.waiver!=="Verified"&&<span>Desk 2 can confirm in RGP. This updates automatically online.</span>}</div>
 <div className="quick-kit">
 <div><label className="quick-size">T-Shirt Size<input aria-label="T-Shirt Size" maxLength={30} value={draft.shirt_size} placeholder="Size?" disabled={busy} onChange={e=>update({shirt_size:e.target.value})}/></label>
 <label className="checkin-checkbox"><input type="checkbox" checked={issueShirt} disabled={busy||(!shirtAllowed&&!row.shirt_received)||(!checked&&row.shirt_received)} onChange={e=>setGiveShirt(e.target.checked)}/> Shirt Given</label>
 {!row.shirt_received&&!shirtAllowed&&(status==="Review"?<label className="score-field">Shirt Eligibility<select value={draft.shirt_eligibility} onChange={e=>update({shirt_eligibility:e.target.value as Row["shirt_eligibility"]})}>{["By Date","Eligible","Not Eligible"].map(v=><option key={v}>{v}</option>)}</select></label>:<small>{status==="Not Eligible"?"Not eligible":"Enter a size"}</small>)}</div>
 <div><span>Finals Wristband</span><strong>{freeBand?"Free entry":event.ascl_finals==="paid"?money(event.spectator_fee)+" entry":"Ask lead"}</strong>
 <label className="checkin-checkbox"><input type="checkbox" checked={band} disabled={busy||(!checked&&row.wristband)} onChange={e=>setGiveBand(e.target.checked)}/> Band Given</label>
 {!freeBand&&!row.wristband&&<small>Confirm admission first</small>}</div></div>
 {stale?<p role="alert" className="score-warning">Another desk changed this registration. Return to the roster and reopen the name before saving.</p>:checked?<strong className="checkin-tag ok">Already checked in at {new Date(row.checked_in_at!).toLocaleTimeString("en-US",{timeZone:"America/Denver",hour:"numeric",minute:"2-digit"})}</strong>:<>
 {!can?<div className="score-warning">Hold check-in. {problems.join(" • ")}. {draft.waiver!=="Verified"&&<a href={waiverURL} target="_blank" rel="noopener noreferrer">Open Waiver</a>}</div>:
 <p className="small">Uncheck anything you didn’t give.</p>}
 <button className="btn primary quick-submit" type="button" disabled={busy||!can} onClick={submit}>{busy?"Saving…":offline?"Save Offline":"Check In"}</button>
 <p className="quick-hint"><b>S</b> shirt · <b>W</b> free band · <b>Enter</b> check in · <b>Ctrl / Cmd + Enter</b> after edits · <b>Esc</b> back</p>
 <p className="quick-hint">Missing payment or sign-up question? Hold check-in and handouts. Ask the event lead to verify the order.</p>
 </>}
 {checked&&<button className="btn primary" type="button" disabled={pending||!can||undo} onClick={()=>void onSave({...draft,shirt_received:issueShirt,wristband:issueBand},true)}>Save Corrections</button>}
 <label className="score-field">Bracket / Division<input maxLength={80} value={draft.division} disabled={pending} onChange={e=>update({division:e.target.value})} list="desk-brackets"/></label><datalist id="desk-brackets">{["Recreational","Beginner","Intermediate","Advanced","Open","Master's","Youth 9 & Under","Youth 10–14","Youth"].map(v=><option key={v} value={v}/>)}</datalist>
 <ChangeLog row={latest} token={token}/>
 <details open={!can} className="quick-more"><summary>{can?"Edit Registration & Waiver":"Resolve Check-In Requirements"}</summary>
 <div className="checkin-checklist"><div><h3>Waiver</h3><label className="score-field">Waiver Status<select value={draft.waiver} onChange={e=>update({waiver:e.target.value as Row["waiver"]})}>{(Object.keys(waiverLabels) as Row["waiver"][]).map(v=><option key={v} value={v}>{waiverLabels[v]}</option>)}</select></label><p className="small">Verify in RGP, including guardian waiver for minors. <a href={waiverURL} target="_blank" rel="noreferrer">Waiver Link</a></p></div>
 <div><h3>Registration</h3><div className="checkin-fields"><label className="score-field">Age Group{!needsAge(draft)?" (optional)":""}<select value={draft.age_group} onChange={e=>update({age_group:e.target.value as Row["age_group"]})}>{["Unknown","Under 18","18+"].map(v=><option key={v}>{v}</option>)}</select></label>{draft.round!=="ASCL Only"&&draft.age_group!=="18+"&&<label className="score-field">Also ASCL?<select value={draft.ascl} onChange={e=>update({ascl:e.target.value as Row["ascl"]})}>{["Unknown","No","Yes"].map(v=><option key={v}>{v}</option>)}</select></label>}{draft.round==="Citizens"&&<label className="score-field wide">Wave<input maxLength={80} value={draft.session} onChange={e=>update({session:e.target.value})} placeholder="Wave 1, 2, or 3" list="checkin-wave-choices"/><datalist id="checkin-wave-choices">{["Wave 1","Wave 2","Wave 3"].map(v=><option key={v} value={v}/>)}</datalist></label>}</div><button type="button" className="btn" onClick={()=>setEdit(v=>!v)}>{edit?"Hide Registration Details":"Edit Registration Details"}</button>{edit&&<EntryFields entry={draft} onChange={update}/>}</div>
 <div>{status!=="Review"&&<label className="score-field">Shirt Eligibility<select value={draft.shirt_eligibility} onChange={e=>update({shirt_eligibility:e.target.value as Row["shirt_eligibility"]})}>{["By Date","Eligible","Not Eligible"].map(v=><option key={v}>{v}</option>)}</select></label>}<p>{draft.registered_on||"No registration date"} · {status}. Confirm exceptions with the lead.</p><p>{wristbandPolicy(draft,event)}</p></div></div>
 {checked&&<label className="checkin-checkbox"><input type="checkbox" checked={undo} onChange={e=>setUndo(e.target.checked)}/> Undo Check-In</label>}
 <button className="btn" type="button" disabled={pending||(checked&&!undo&&!can)} onClick={()=>void onSave({...draft,shirt_received:checked?issueShirt:row.shirt_received,wristband:checked?issueBand:row.wristband},checked&&!undo)}>{undo?"Confirm Undo":"Save Details"}</button>
 </details></form>
}
function ImportPanel({event,rows,busy,onImport,token}:{event:EventConfig;rows:Row[];busy:boolean;onImport:(e:Entry[])=>Promise<boolean>;token:string}){
 const [url,setUrl]=useState(""),[paste,setPaste]=useState(""),[fallback,setFallback]=useState<Round>("Citizens"),[tabData,setTabData]=useState<SheetTab[]>([]),[tab,setTab]=useState(""),[notice,setNotice]=useState(""),[working,setWorking]=useState(false),[preview,setPreview]=useState<ReturnType<typeof parseRoster>|null>(null),[method,setMethod]=useState<"link"|"file"|"paste">("link"),[review,setReview]=useState(false);
 const googleToken=useRef("");
 const existing=new Map(rows.map(r=>[r.source_key,r] as const));
 const [includeChanges,setIncludeChanges]=useState(false);
 const names=new Set(rows.map(r=>r.name.toLowerCase().trim()));
 const entries=preview?.rows||[];
 const additions=entries.filter(e=>!existing.has(e.source_key)&&!names.has(e.name.toLowerCase().trim()));
 const conflicts=entries.filter(e=>!existing.has(e.source_key)&&names.has(e.name.toLowerCase().trim()));
 const changes:(Entry&{sync_revision:number})[]=[];
 for(const e of entries){
  const old=existing.get(e.source_key);
  if(!old||old.arrived_at||old.checked_in_at||old.shirt_received||old.wristband||old.round!==e.round||old.name.trim().toLowerCase()!==e.name.trim().toLowerCase())continue;
  const diff=(["session","division","shirt_size","registered_on"] as const).some(k=>!!e[k]&&e[k]!==old[k]);
  if(diff||(old.age_group==="Unknown"&&e.age_group!=="Unknown")||(old.ascl==="Unknown"&&e.ascl!=="Unknown")||(old.shirt_eligibility==="By Date"&&e.shirt_eligibility!=="By Date"))changes.push({...e,sync_revision:old.revision});
 }
 const candidates=includeChanges?[...additions,...changes]:additions;
 const [readAt,setReadAt]=useState("");
 const [sourceGrid,setSourceGrid]=useState<unknown[][]|null>(null);
 const [source,setSource]=useState("");
 function showGrid(grid:unknown[][],label:string){const result=parseRoster(grid,fallback);setReadAt(new Date().toLocaleTimeString());setSourceGrid(grid);setIncludeChanges(false);setPreview(result);setSource(label);setReview(false);setNotice("")}
 async function process(f:()=>Promise<void>){setWorking(true);setNotice("");setPreview(null);setSourceGrid(null);try{await f()}catch(e){setNotice(err(e))}finally{setWorking(false)}}
 async function readTab(id:string,t:SheetTab,accessToken:string){const grid=await sheetRows(id,t.title,accessToken,t.gridProperties.rowCount,t.gridProperties.columnCount);showGrid(grid,t.title)}
 async function connect(){await process(async()=>{const id=googleSheetId(url);setPreview(null);setSourceGrid(null);setTabData([]);let hint="";try{hint=JSON.parse(atob(token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).email||""}catch{}googleToken.current=await sheetAccess(hint);const tabs=await sheetTabs(id,googleToken.current);if(!tabs.length)throw new Error("No visible tabs in this spreadsheet.");setTabData(tabs);const gid=new URL(url).searchParams.get("gid")||new URLSearchParams(new URL(url).hash.slice(1)).get("gid");const selected=tabs.find(t=>t.title===tab)||tabs.find(t=>String(t.sheetId)===gid)||tabs[0];setTab(selected.title);await readTab(id,selected,googleToken.current)})}
 async function load(value:string){setTab(value);await process(async()=>{const t=tabData.find(t=>t.title===value);if(!t)throw new Error("Select a sheet tab.");setPreview(null);setSourceGrid(null);await readTab(googleSheetId(url),t,googleToken.current)})}
 async function resync(){
  const chosen=tabData.find(t=>t.title===tab);
  if(!chosen||!googleToken.current){await connect();return}
  await process(async()=>{
   const id=googleSheetId(url),tabs=await sheetTabs(id,googleToken.current);
   const current=tabs.find(t=>t.sheetId===chosen.sheetId);
   if(!current)throw new Error("The selected tab is unavailable. Reconnect and verify the sheet.");
   setTabData(tabs);setTab(current.title);await readTab(id,current,googleToken.current);
  });
 }
 function changeFallback(value:Round){setIncludeChanges(false);setFallback(value);if(sourceGrid)try{setPreview(parseRoster(sourceGrid,value));setReview(false);setNotice("")}catch(e){setNotice(err(e))}}
 function pastePreview(){setPreview(null);setSourceGrid(null);try{showGrid(parseDelimited(paste),"Pasted Cells");setPaste("")}catch(e){setNotice(err(e))}}
 async function filePreview(file:File|undefined){if(!file)return;await process(async()=>{if(file.size>5_000_000)throw new Error("Choose a CSV or TSV file under 5 MB.");showGrid(parseDelimited(await file.text()),file.name)})}
 let download="";try{download=sheetDownloadUrl(url)}catch{}
 return <section className="score-panel checkin-import"><div className="checkin-toolbar"><h2>Import Registration Sheet</h2><span className="checkin-tag">{rows.length} On Roster</span></div>
 <p className="small">Read the latest registration tab, review the changes, and apply them to the Hub. Checked-in competitors, handouts, and waivers are preserved. Other desks should select Refresh Roster. If Sheets is unavailable, use a recent CSV or paste cells.</p>
 <div className="checkin-methods" aria-label="Import methods">{([["link","Google Sheets"],["file","CSV / TSV File"],["paste","Paste Cells"]] as const).map(([value,label])=><button type="button" key={value} className={"btn "+(method===value?"active":"")} aria-pressed={method===value} onClick={()=>{setMethod(value);setNotice("");setPreview(null);setSourceGrid(null)}}>{label}</button>)}</div>
 {method==="link"&&<div className="checkin-form"><label className="score-field">Google Sheets Link<input type="url" disabled={working||busy} value={url} onChange={e=>{setUrl(e.target.value);setTab("");setTabData([]);setPreview(null);setSourceGrid(null);googleToken.current=""}} placeholder="Paste the registration sheet link"/></label><button className="btn primary" disabled={busy||working||!url.trim()} onClick={()=>void connect()}>{working?"Reading Sheet…":tabData.length?"Reconnect Google":"Load Sheet"}</button>{tabData.length>0&&<button type="button" className="btn primary" disabled={working||busy} onClick={()=>void resync()}>Resync {tab}</button>}{tabData.length>1&&<label className="score-field">Sheet Tab<select disabled={working} value={tab} onChange={e=>void load(e.target.value)}>{tabData.map(t=><option key={t.sheetId}>{t.title}</option>)}</select></label>}</div>}
 {method==="file"&&<div className="checkin-form"><p className="small">In Google Sheets, use File, Download, then Comma-separated values (.csv). Then select that file here.</p>{download&&<a className="btn" href={download} target="_blank" rel="noreferrer">Download From Google Sheets</a>}<label className="score-field">Choose CSV or TSV<input type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" disabled={working||busy} onChange={e=>void filePreview(e.target.files?.[0])}/></label></div>}
 {method==="paste"&&<div className="checkin-form"><label className="score-field">Registration Cells<textarea rows={4} value={paste} onChange={e=>setPaste(e.target.value)} placeholder="Paste the header and competitor rows"/></label><button className="btn primary" disabled={busy||working||!paste.trim()} onClick={pastePreview}>Preview Cells</button></div>}
 {notice&&<div className="checkin-notice" role="alert"><p>{notice}</p>{notice.includes("API is disabled")&&<p><a href="https://console.cloud.google.com/apis/library/sheets.googleapis.com?project=65090405632" target="_blank" rel="noreferrer">Enable Sheets API in Google Cloud</a></p>}{method==="link"&&<div className="checkin-actions">{download&&<a className="btn" href={download} target="_blank" rel="noreferrer">Download CSV</a>}<button className="btn" onClick={()=>setMethod("file")}>Upload CSV Instead</button><button className="btn" onClick={()=>setMethod("paste")}>Paste Cells</button></div>}</div>}
 <details className="checkin-advanced"><summary>Import Options</summary><label className="score-field">Default Round (If Missing)<select value={fallback} onChange={e=>changeFallback(e.target.value as Round)}>{rounds.map(v=><option key={v}>{v}</option>)}</select></label></details>
 {preview&&<div className="checkin-preview"><h3>Preview · {source} · {readAt}</h3><div className="checkin-progress"><div><strong>{additions.length}</strong><span>New</span></div><div><strong>{changes.length}</strong><span>Updates</span></div><div><strong>{preview.duplicates}</strong><span>Duplicates</span></div></div><p className="small">{preview.layout} · {preview.rows.filter(r=>r.round==="Open").length} Open · {preview.rows.filter(r=>r.round==="Citizens").length} Citizens · {preview.rows.filter(r=>r.round==="ASCL Only").length} ASCL Only.</p>
 {conflicts.length>0&&<p className="score-warning">Review manually. Same name with different registration details, skipped for safety: {conflicts.map(r=>r.name).join(", ")}.</p>}
 {changes.length>0&&<><label className="checkin-checkbox"><input type="checkbox" checked={includeChanges} onChange={e=>setIncludeChanges(e.target.checked)}/> Also update matching registrations without handouts or check-ins. Leave unchecked to keep all existing entries unchanged.</label>
 <details><summary>Review {changes.length} Updates</summary>{changes.map(r=><p key={r.source_key}>{r.name} · {[r.division,r.session,r.shirt_size,r.registered_on,r.age_group,r.ascl].filter(Boolean).join(" · ")}</p>)}</details></>}
 <button className="btn" type="button" onClick={()=>setReview(v=>!v)}>{review?"Hide Preview":"Review Competitors"}</button>{review&&<div className="checkin-preview-list">{preview.rows.map(r=><div key={r.source_key}><strong>{r.name}</strong><span>{[r.round,r.division,r.gender,r.session,r.shirt_size].filter(Boolean).join(" · ")}</span></div>)}</div>}
 <p className="small">{preview.duplicates?"Resolve duplicate names in the same round and gender before applying.":"Blank cells do not erase roster values. Verify waivers separately in RGP."}</p><button className="btn primary" disabled={busy||working||!candidates.length||!!preview.duplicates} onClick={()=>{if(window.confirm("Apply "+additions.length+" additions and "+(includeChanges?changes.length:0)+" updates to "+event.title+"?"))void onImport(candidates).then(ok=>{if(ok){setPreview(null);setSourceGrid(null)}})}}>Apply {candidates.length} {candidates.length===1?"Change":"Changes"}</button></div>}
 </section>
}
function WaiverBatch({rows,busy,onVerify}:{rows:Row[];busy:boolean;onVerify:(rows:Row[])=>Promise<void>}){
 const [names,setNames]=useState(""),[reviewed,setReviewed]=useState(false);const list=Array.from(new Set(names.split(/\r?\n/).map(v=>v.trim().toLowerCase().replace(/\s+/g," ")).filter(Boolean)));
 const matches=list.map(name=>({name,people:rows.filter(r=>r.name.toLowerCase().trim().replace(/\s+/g," ")===name)}));const valid=matches.filter(m=>m.people.length===1&&m.people[0].waiver!=="Verified").map(m=>m.people[0]);const ambiguous=matches.filter(m=>m.people.length!==1);
 return <details className="score-panel checkin-details"><summary>Before the Event · Verify Waivers From RGP</summary><p className="small">A few days before the event, use a current RGP list containing only names with valid waivers. Paste one full name per line. Exact, unique names are matched; ambiguous or missing names require manual review. Do not paste birthdates, emails, or raw database rows.</p><label className="score-field">Verified Names<textarea rows={4} value={names} onChange={e=>{setNames(e.target.value);setReviewed(false)}} placeholder="One full name per line"/></label><button className="btn" disabled={!list.length||busy} onClick={()=>setReviewed(true)}>Review Matches</button>{reviewed&&<div className="checkin-preview"><p>{valid.length} new verifications · {ambiguous.length} unmatched or ambiguous.</p>{ambiguous.length>0&&<ul>{ambiguous.slice(0,20).map(m=><li key={m.name}>{m.name}: {m.people.length?"multiple entries":"not found"}</li>)}</ul>}<button className="btn primary" disabled={busy||!valid.length} onClick={()=>{if(window.confirm("Confirm "+valid.length+" currently valid waivers?"))void onVerify(valid)}}>Verify Matched Waivers</button></div>}</details>
}
