import {signedIn} from "../../lib/usage";
import React,{useCallback,useEffect,useRef,useState} from "react";
import CopyButton from "../CopyButton";
import {GoogleIcon} from "./GoogleIcon";
import {CONTACT} from "../../config/constants";
import {ADULTS,STUDENTS,COACHES,CalendarEvent,Change,Session,addDays,dateLabel,nextFriday,fridayDate,defaultSessions,standardSessions,timeRange,names,offForSessions,history,validation,changesFor,slackText} from "../../lib/fridayTeam";
import {CLIENT_ID,SCOPES,gis,loadGIS,verifyGoogle,calendars,listEvents,publishChange,GoogleError} from "../../lib/fridayGoogle";
import "../../styles/friday-team.css";

const CAL="https://calendar.google.com/calendar/";
type Connection={token:string;expiry:number;team:string;off:string|null};
type Week={friday:string;events:CalendarEvent[];off:CalendarEvent[];offAvailable:boolean};
const emptyWeek:Week={friday:"",events:[],off:[],offAvailable:false};
const sessionLabel=(s:Session)=>s.kind==="combined"?"Combined Make-Up Practice":"Session "+s.kind;
function makeCombined(friday:string,events:CalendarEvent[]):Session[]{
  const actual=defaultSessions(events,friday);
  if(actual.length===1)return actual;
  return [{kind:"combined",date:addDays(friday,1),start:friday==="2026-12-25"?"10:00":"16:30",end:friday==="2026-12-25"?"11:00":"17:30",coaches:[]}];
}
export default function FridayTeamScheduler(){
  const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[connection,setConnection]=useState<Connection|null>(null);
  const [date,setDate]=useState(nextFriday),[week,setWeek]=useState<Week>(emptyWeek),[sessions,setSessions]=useState<Session[]>([]);
  const [off,setOff]=useState<string[]>([]),[note,setNote]=useState(""),[overlap,setOverlap]=useState(false),[preview,setPreview]=useState<Change[]|null>(null);
  const [error,setError]=useState(""),[status,setStatus]=useState(""),[saved,setSaved]=useState<string[]>([]);
  const generation=useRef(0),mounted=useRef(false);
  const busyRef=useRef(false);
  const setWorking=useCallback((v:boolean)=>{busyRef.current=v;setBusy(v);},[]);
  useEffect(()=>{mounted.current=true;loadGIS().then(()=>{if(mounted.current)setReady(true);}).catch(e=>{if(mounted.current)setError(e.message);});return()=>{mounted.current=false;generation.current++;};},[]);
  const clearPrivate=useCallback(()=>{
    setWeek(emptyWeek);setSessions([]);setOff([]);setNote("");setOverlap(false);setPreview(null);setSaved([]);setStatus("");
  },[]);
  const disconnect=useCallback((message="")=>{
    generation.current++;setConnection(null);clearPrivate();setWorking(false);setError(message);
  },[clearPrivate,setWorking]);
  useEffect(()=>{
    if(!connection)return;
    const timer=window.setTimeout(()=>disconnect("Google access expired. Sign in again to continue."),Math.max(0,connection.expiry-Date.now()));
    return()=>window.clearTimeout(timer);
  },[connection,disconnect]);
  function failure(e:unknown){
    const msg=e instanceof Error?e.message:"The request could not be completed.";
    if(e instanceof GoogleError&&e.status===401){disconnect(msg);return;}
    setError(msg);
  }
  async function readWeek(c:Connection,friday:string,g:number,keepDraft=false){
    const events=await listEvents(c.token,c.team,friday);
    let unavailable:CalendarEvent[]=[],offAvailable=false;
    if(c.off){try{unavailable=await listEvents(c.token,c.off,friday,true);offAvailable=true;}catch(e){if(e instanceof GoogleError&&e.status===401)throw e;}}
    if(!mounted.current||g!==generation.current)return;
    const target={friday,events,off:unavailable,offAvailable};
    setWeek(target);
    if(!keepDraft){
      let defaults=defaultSessions(events,friday);
      if(defaults.length===2&&["2026-12-25","2027-01-01"].includes(friday))defaults=makeCombined(friday,events);
      setSessions(defaults);setOff(offForSessions(unavailable,defaults));setNote("");setOverlap(false);
    }
    setPreview(null);
  }
  function signIn(){
    if(!ready||busyRef.current)return;
    setError("");setWorking(true);const g=++generation.current;
    const auth=gis();
    if(!auth){setWorking(false);setError("Google sign-in is unavailable. Refresh the page.");return;}
    try{
      auth.initTokenClient({client_id:CLIENT_ID,scope:SCOPES,include_granted_scopes:false,callback:async r=>{
        if(!mounted.current||g!==generation.current)return;
        if(r.error||!r.access_token){setError("Google sign-in was not completed. Try again.");setWorking(false);return;}
        try{
          if(!auth.hasGrantedAllScopes(r,"https://www.googleapis.com/auth/calendar.events","https://www.googleapis.com/auth/calendar.calendarlist.readonly"))throw new Error("Allow both Calendar permissions to use the scheduler.");
          const identity=await verifyGoogle(r.access_token);
          if(identity.email_verified!==true||identity.email?.toLowerCase()!==CONTACT.email.toLowerCase())throw new Error("This scheduler is for Ti’s authorized Google account. Choose that account to continue.");
          const found=await calendars(r.access_token);
          if(!mounted.current||g!==generation.current)return;
          const c={token:r.access_token,expiry:Date.now()+Math.max(1,Number(r.expires_in)||3600)*1000-15000,team:found.team,off:found.off};
          setConnection(c);signedIn("friday-team");await readWeek(c,fridayDate(date)?date:nextFriday(),g);
        }catch(e){if(mounted.current&&g===generation.current)failure(e);}
        finally{if(mounted.current&&g===generation.current)setWorking(false);}
      },error_callback:()=>{if(mounted.current&&g===generation.current){setError("Google sign-in was closed or blocked. Allow the popup, or try another browser.");setWorking(false);}}}).requestAccessToken({prompt:"select_account"});
    }catch(e){setWorking(false);failure(e);}
  }
  async function loadWeek(){
    if(!connection||busyRef.current||!fridayDate(date))return;
    setWorking(true);setError("");clearPrivate();const g=++generation.current;
    try{await readWeek(connection,date,g);}catch(e){if(mounted.current&&g===generation.current)failure(e);}
    finally{if(mounted.current&&g===generation.current)setWorking(false);}
  }
  function edit(next:Session[]){setSessions(next);setPreview(null);setSaved([]);setStatus("");setOverlap(false);}
  function changeSession(i:number,patch:Partial<Session>){edit(sessions.map((s,j)=>i===j?{...s,...patch}:s));}
  function toggleCoach(i:number,name:string){const s=sessions[i];changeSession(i,{coaches:COACHES.filter(n=>n===name?!s.coaches.includes(name):s.coaches.includes(n))});}
  function switchMode(combined:boolean){const next=combined?makeCombined(week.friday,week.events):standardSessions(week.friday).map(s=>defaultSessions(week.events,week.friday).find(a=>a.kind===s.kind)||s);edit(next);setOff(offForSessions(week.off,next));}
  const last=week.friday?history(week.events,week.off,week.friday):[];
  const recorded=week.friday?offForSessions(week.off,sessions):[];
  const errors=week.friday&&sessions.length?validation(sessions,off,week.friday,week.events,overlap):[];
  const dateChanged=date!==week.friday;
  const shared= sessions.length===2&&sessions[0].start<sessions[1].end&&sessions[1].start<sessions[0].end&&sessions[0].coaches.some(n=>sessions[1].coaches.includes(n));
  const needsOffReview=recorded.some(n=>!off.includes(n));
  function makePreview(){if(errors.length||dateChanged||busyRef.current)return;setPreview(changesFor(sessions,week.events,off,note));setSaved([]);setError("");setStatus("");}
  async function publish(){
    if(!connection||!preview||errors.length||dateChanged||busyRef.current)return;
    const c=connection,g=generation.current,planned=preview;
    setWorking(true);setError("");setSaved([]);const results:string[]=[];
    try{
      // Re-read the exact dated events before any writes; changes must be reviewed again.
      const fresh=await listEvents(c.token,c.team,week.friday);
      if(!mounted.current||g!==generation.current)return;
      const freshErrors=validation(sessions,off,week.friday,fresh,overlap);
      if(freshErrors.length)throw new Error(freshErrors.join(" "));
      const now=changesFor(sessions,fresh,off,note);
      if(now.some((n,i)=>n.previous?.id!==planned[i].previous?.id||n.previous?.etag!==planned[i].previous?.etag||n.description!==planned[i].description))throw new Error("The calendar changed after preview. Reload the week and review again.");
      for(const change of planned){
        if(!mounted.current||g!==generation.current)return;
        const result=await publishChange(c.token,c.team,change);
        results.push(change.summary);if(mounted.current&&g===generation.current)setSaved([...results]);
        if(!result.id)throw new Error("Google returned an incomplete response. Refresh the Calendar to verify.");
      }
      if(mounted.current&&g===generation.current){setStatus("Calendar updated. Copy the Slack message below, and check 7Shifts after Denver mirrors the schedule.");setPreview(null);
        try{await readWeek(c,week.friday,g,true);}catch{setStatus("Calendar changes were saved. Reload the week to refresh the event list.");}}
    }catch(e){if(mounted.current&&g===generation.current){if(results.length)setStatus(results.length+" event(s) saved before the interruption. Reload the week to verify the remaining event before retrying.");setPreview(null);failure(e);}}
    finally{if(mounted.current&&g===generation.current)setWorking(false);}
  }
  const copyLast=()=>{
    if(!last[0]||last[0].sessions.length!==sessions.length||sessions.some(s=>last[0].sessions.filter(p=>p.kind===s.kind).length!==1))return;
    edit(sessions.map(s=>({...s,coaches:last[0].sessions.find(p=>p.kind===s.kind)!.coaches.filter(n=>!off.includes(n))})));
  };
  const canCopyLast=!!last[0]&&last[0].sessions.length===sessions.length&&sessions.every(s=>last[0].sessions.filter(p=>p.kind===s.kind).length===1);
  return <div className="directory friday-scheduler">
    <header className="directory-header"><a className="small" href="#staff/overview">Staff Guide</a><h1>Friday Team Scheduler</h1><p>Assign coaches, check requested time off, update the Friday Team Google Calendar, and prepare the weekly Slack message.</p></header>
    {error&&<p className="friday-alert" role="alert">{error}</p>}
    {!connection?<section className="friday-card friday-signin"><h2>Coach Sign-In</h2><p>Sign in with Ti’s authorized Google account. Staff schedules and availability are read directly from Google Calendar and are not stored on this public site.</p><button type="button" className="btn primary" onClick={signIn} disabled={!ready||busy}><GoogleIcon kind="calendar"/>{busy?"Connecting…":ready?"Sign In with Google":"Loading Google Sign-In…"}</button><a className="btn" href={CAL} target="_blank" rel="noopener noreferrer">Open Google Calendar</a></section>:<>
      <div className="friday-top"><span className="friday-connected">Google Calendar Connected</span><span className="small">Friday Team</span><button className="btn tiny" onClick={()=>disconnect()} disabled={busy}>Sign Out</button></div>
      <section className="friday-card"><div className="friday-heading"><h2>Scheduling Week</h2><a href={CAL} target="_blank" rel="noopener noreferrer">Open Calendar</a></div><div className="friday-date-controls"><label>Friday Date<input type="date" value={date} onChange={e=>{setDate(e.target.value);setPreview(null);}} disabled={busy}/></label><button className="btn" onClick={()=>setDate(nextFriday())} disabled={busy}>Next Friday</button><button className="btn primary" onClick={loadWeek} disabled={!fridayDate(date)||busy}>{busy?"Loading…":"Load Week"}</button></div>{!fridayDate(date)&&<p className="small friday-alert">Choose a Friday, even if practice takes place on Saturday.</p>}{week.friday&&dateChanged&&<p className="small">Load the selected week before making changes.</p>}</section>
      {week.friday&&!dateChanged&&sessions.length>0&&<>
        <section className="friday-card"><div className="friday-heading"><h2>Last Week: {dateLabel(last[0].day)}</h2><button className="btn tiny" disabled={!canCopyLast||busy} onClick={copyLast}>Use Last Week’s Coaches</button></div>
          {last[0].sessions.length?last[0].sessions.map((s,i)=><div className="friday-history-row" key={i}><strong>{sessionLabel(s)}</strong><span>{timeRange(s)}</span><span>{names(s.coaches)}</span></div>):<p className="small">No staffing event found. Check Google Calendar if practice was moved or cancelled.</p>}
          {!canCopyLast&&last[0].sessions.length>0&&<p className="small">Last week has a different session format or duplicate staffing entries; select coaches manually.</p>}
          <details className="source-details"><summary>Previous Four Weeks and Requested Time Off</summary><p className="small">Counts reflect recorded time-off requests overlapping practice, not attendance or management approval. An unassigned coach is not necessarily off.</p>{!week.offAvailable&&<p className="friday-alert">Staff Requested Time Off calendar is unavailable. Confirm availability manually.</p>}
            <div className="friday-history-grid">{COACHES.map(n=><div key={n}><strong>{n}</strong><span>{last.filter(w=>w.sessions.some(s=>s.coaches.includes(n))).length}/4 weeks assigned</span><span>{week.offAvailable?last.filter(w=>w.off.includes(n)).length+"/4 weeks with requested time off":"Time off unknown"}</span></div>)}</div>
            {last.slice(1).map(w=><div key={w.day} className="friday-history-row"><strong>{dateLabel(w.day)}</strong><span>{w.sessions.length?w.sessions.map(s=>sessionLabel(s)+": "+names(s.coaches)).join(" | "):"No events found"}</span><span>{w.off.length?"Requested off: "+names(w.off):week.offAvailable?"No matching requests":"Time off unknown"}</span></div>)}
          </details>
        </section>
        <section className="friday-card"><div className="friday-heading"><h2>Assign Coaches</h2><span className="small">{dateLabel(week.friday)}</span></div><fieldset className="friday-mode" disabled={busy}><legend>Practice Format</legend><label><input type="radio" name="friday-format" checked={sessions.length===2} onChange={()=>switchMode(false)}/>Two Friday Sessions</label><label><input type="radio" name="friday-format" checked={sessions.length===1} onChange={()=>switchMode(true)}/>Combined Make-Up</label></fieldset>
        <div className="friday-session-grid">{sessions.map((s,i)=><article className="friday-session" key={s.kind}><h3>{sessionLabel(s)}</h3><div className="friday-times">{s.kind==="combined"&&<label>Practice Date<input type="date" min={week.friday} max={addDays(week.friday,2)} value={s.date} onChange={e=>changeSession(i,{date:e.target.value})} disabled={busy}/></label>}<label>Start<input type="time" value={s.start} onChange={e=>changeSession(i,{start:e.target.value})} disabled={busy}/></label><label>End<input type="time" value={s.end} onChange={e=>changeSession(i,{end:e.target.value})} disabled={busy}/></label></div>
          {[{label:"Adult Coaches",options:ADULTS},{label:"Student Coaches",options:STUDENTS}].map(group=><fieldset className="friday-coaches" key={group.label} disabled={busy}><legend>{group.label}</legend>{group.options.map(n=><label className={s.coaches.includes(n)?"selected":""} key={n}><input type="checkbox" checked={s.coaches.includes(n)} onChange={()=>toggleCoach(i,n)}/>{n}{off.includes(n)&&<small>Off</small>}</label>)}</fieldset>)}
          <p className="small">Selected: {names(s.coaches)}</p>
        </article>)}</div>
        {shared&&<label className="friday-overlap"><input type="checkbox" checked={overlap} disabled={busy} onChange={e=>{setOverlap(e.target.checked);setPreview(null);}}/>I have confirmed shared coach coverage during overlapping sessions.</label>}
        </section>
        <section className="friday-card"><div className="friday-heading"><h2>Availability</h2><span className="small">{week.offAvailable?"Staff Requested Time Off":"Manual Review"}</span></div><p className="small">{week.offAvailable?recorded.length?"Calendar requests overlapping selected practice: "+names(recorded)+".":"No matching time-off requests found for these sessions.":"Could not read the time-off calendar. Check staff availability before publishing."} Staff off requests still need Denver’s approval in 7Shifts.</p>
          <fieldset className="friday-coaches" disabled={busy}><legend>Coaches Off This Week</legend>{COACHES.map(n=><label className={off.includes(n)?"selected":""} key={n}><input type="checkbox" checked={off.includes(n)} onChange={()=>{setOff(COACHES.filter(x=>x===n?!off.includes(n):off.includes(x)));setPreview(null);setSaved([]);setStatus("");}}/>{n}{recorded.includes(n)&&<small>Requested</small>}</label>)}</fieldset>
          {needsOffReview&&<p className="small friday-alert">A coach with requested time off is not marked off. Confirm availability before scheduling them.</p>}
          <label className="friday-note">Availability Note (Shared with Coaches)<textarea value={note} maxLength={300} rows={2} disabled={busy} placeholder="Optional: e.g., coverage confirmed for Session 2" onChange={e=>{setNote(e.target.value);setPreview(null);setSaved([]);setStatus("");}}/></label><p className="small">Do not include personal reasons, contact information, or youth details. This note appears in the Calendar and Slack draft.</p>
        </section>
        <section className="friday-card"><h2>Review and Update Calendar</h2><p className="small">Only the selected dated staffing events are updated. The recurring series and protected general Friday Team event are not modified.</p>
        {errors.length>0&&<ul className="friday-alert">{errors.map(e=><li key={e}>{e}</li>)}</ul>}
        <button className="btn primary" disabled={busy||!!errors.length} onClick={makePreview}>Preview Calendar Changes</button>
        {preview&&<div className="friday-preview"><p><strong>Review before saving.</strong> No changes have been sent to Google yet.</p>{preview.map(c=><article key={c.session.kind}><strong>{c.previous?"Update This Occurrence":"Create New Event"}</strong><p>{c.previous?.summary&&"Currently: "+c.previous.summary}</p><p>{c.summary}</p><p className="small">{dateLabel(c.session.date)} · {timeRange(c.session)}</p><details><summary>Preview Event Description</summary><pre>{c.description}</pre></details></article>)}<button className="btn primary" disabled={busy} onClick={()=>void publish()}>{busy?"Updating…":"Confirm and Update Calendar"}</button><button className="btn" disabled={busy} onClick={()=>setPreview(null)}>Cancel Preview</button></div>}
        {status&&<p role="status" className="friday-status">{status}</p>}{saved.length>0&&<ul className="small">{saved.map(s=><li key={s}>Saved: {s}</li>)}</ul>}
        </section>
        <section className="friday-card"><div className="friday-heading"><h2>Friday Coaching Slack Message</h2><span className="small">{status.startsWith("Calendar updated")?"Calendar updated":"Draft"}</span></div><p className="small">Copy after checking the assignments, then paste into the Friday coaching Slack channel.</p><pre className="friday-slack">{slackText(sessions,off,note)}</pre><CopyButton text={slackText(sessions,off,note)} label="Copy Slack Message"/></section>
      </>}
    </>}
  </div>;
}
