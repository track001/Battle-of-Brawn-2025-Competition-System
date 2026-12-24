import RoundProgress,{remainingText} from "./RoundProgress";
import React,{useEffect,useMemo,useState} from "react";
import {Athlete,CardConfig,Session,Result,PRESETS,SESSION_KEY,readSession,readCard,newSession,blank,nextResult,rank,score,seconds,categories,csvResults,safeUrl,numberWithin,pointsTenths,durationLabel,categoryError,attemptLimit} from "../../lib/boulderScoring";
import {ConfigFields,QRImage} from "./ScorecardBuilder";

import {download} from "../../lib/competitionPlanning";
import LivePublisher from "./LivePublisher";
import {fetchLive} from "../../lib/liveScoreboard";

const publicHref=()=>window.location.href.split("#")[0]+"#tv/overview";
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(8))).map(n=>n.toString(16).padStart(2,"0")).join("");
const fields=(c:CardConfig):Array<{id:keyof Result;label:string}>=>
 c.format==="redpoint"?[{id:"top",label:"Top attempt"}]:[...(c.format==="modified"&&c.twoZones?[{id:"low" as const,label:"Low attempt"}]:[]),{id:"zone",label:"Zone attempt"},{id:"top",label:"Top attempt"}];
function useNow(){const [now,setNow]=useState(Date.now());useEffect(()=>{const t=window.setInterval(()=>setNow(Date.now()),200);return()=>clearInterval(t)},[]);return now}
function compactResult(c:CardConfig,r:Result){if(c.format==="redpoint")return r.top?"T"+r.top:"·";if(c.format==="ifsc2018")return [r.top?"T"+r.top:"",r.zone||r.top?"Z"+(r.top?Math.min(r.zone||r.top,r.top):r.zone):""].filter(Boolean).join(" ")||"·";return r.top||r.zone||(c.twoZones&&r.low)?(pointsTenths(r,c.format,c.twoZones)/10).toFixed(1):"·"}
function ClockView({s,now}:{s:Session;now:number}){const t=seconds(s.clock,now);return <div className={"audience-clock"+(t===0?" expired":"")}><div className="clock-phase">{s.clock.phase}</div><div className="clock-digits">{remainingText(t)}</div><RoundProgress now={now} left={t} duration={s.clock.duration} end={s.clock.end}/></div>}
function Board({s,page=0,pageSize=8}:{s:Session;page?:number;pageSize?:number}){
 const rows=rank(s.config,s.athletes).filter(r=>s.division==="All categories"||r.a.category===s.division);const showBoulders=s.config.count<=10;const sliced=rows.slice(page*pageSize,(page+1)*pageSize);
 return <div className="audience-board"><div className="audience-board-title"><h2>{s.division==="All categories"?"Standings by category":s.division}</h2><span>Preliminary · {PRESETS[s.config.format].label}</span></div>
 {sliced.length?<div className="standing-table"><table><thead><tr><th>Rank</th><th>Competitor</th>{s.division==="All categories"&&<th>Category</th>}{showBoulders&&Array.from({length:s.config.count},(_,i)=><th key={i}>B{i+1}</th>)}<th>Score</th></tr></thead><tbody>{sliced.map(r=><tr key={r.a.id}><td className="standing-rank">{r.rank??"Unranked"}</td><td className="standing-name">{r.a.name}</td>{s.division==="All categories"&&<td className="standing-category">{r.a.category}</td>}{showBoulders&&Array.from({length:s.config.count},(_,i)=>{const v=r.a.results[i]||blank();return <td key={i}><span className={"standing-boulder "+(v.top?"topped":v.zone||v.low?"zoned":"")}>{compactResult(s.config,v)}</span></td>})}<td className="standing-score">{r.a.started?r.display:"Not started"}</td></tr>)}</tbody></table></div>:<div className="audience-empty">No competitors entered yet.</div>}
 {rows.length>pageSize&&<p className="board-page">Page {page+1} of {Math.ceil(rows.length/pageSize)} · {rows.length} competitors</p>}</div>
}
export function AudienceDisplay({remote=false}:{remote?:boolean}){
 const [s,setS]=useState<Session|null>(()=>remote?null:readSession());const [connection,setConnection]=useState(remote?"Connecting to public broadcast":"Local display");const [page,setPage]=useState(0);const now=useNow();
 useEffect(()=>{if(remote)return;setS(readSession());const refresh=(e:StorageEvent)=>{if(e.key===SESSION_KEY||e.key===null){setS(readSession());setPage(0)}};window.addEventListener("storage",refresh);return()=>window.removeEventListener("storage",refresh)},[remote]);
 useEffect(()=>{if(!remote)return;let active=true;let pending=false;setS(null);const poll=async()=>{if(pending||document.hidden)return;pending=true;try{const result=await fetchLive();if(!active)return;setS(result.session);setConnection(result.session?"Public broadcast · updated "+new Date(result.at).toLocaleTimeString():"No active public broadcast");}catch{if(active)setConnection("Connection interrupted · showing last received scores");}finally{pending=false}};poll();const t=window.setInterval(poll,5000);document.addEventListener("visibilitychange",poll);return()=>{active=false;clearInterval(t);document.removeEventListener("visibilitychange",poll)}},[remote]);
 const total=s?rank(s.config,s.athletes).filter(r=>s.division==="All categories"||r.a.category===s.division).length:0;
 const pages=Math.max(1,Math.ceil(total/8));useEffect(()=>{if(pages<=1)return;const t=window.setInterval(()=>setPage(p=>(p+1)%pages),11000);return()=>clearInterval(t)},[pages]);const activePage=Math.min(page,pages-1);
 function fullscreen(){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else document.documentElement.requestFullscreen().catch(()=>{})}
 return <div className="scc-audience"><div className="audience-header"><div className="audience-brand"><img src={process.env.PUBLIC_URL+"/SCC_OldLogo.jpg"} alt="SCC"/><div><span>SPRINGS CLIMBING CENTER</span><h1>{s?.config.title||"Competition display"}</h1></div></div><div className="audience-round">{s?.config.round||"Awaiting scoring desk"}</div><button className="audience-full" onClick={fullscreen} aria-label="Toggle fullscreen">Fullscreen</button></div>
 {!s?<div className="audience-empty">{remote?"Awaiting a public broadcast. This screen refreshes automatically.":<>Open the scoring desk on this browser to start a round.<a className="btn" href="#scoring-desk/overview">Scoring Desk</a></>}</div>:<div className={"audience-content mode-"+s.mode}>{s.mode!=="clock"&&<Board s={s} page={activePage}/>}{s.mode!=="scores"&&<ClockView s={s} now={now}/>}</div>}
 {s?.showQR&&safeUrl(s.config.url)&&<div className="audience-qr"><QRImage url={s.config.url}/><strong>Scan to submit your scorecard</strong></div>}
 <div className="audience-footer"><span>{remote?connection:s?"Connected to local scoring desk · updates in this browser":"No active round"}</span><span>{s?.config.date||""}</span></div></div>
}
function jumpToPanel(id:string){
 requestAnimationFrame(()=>{
  const node=document.getElementById(id);
  node?.focus({preventScroll:true});
  node?.scrollIntoView({block:"start"});
 });
}
export default function CompetitionDesk(){
 const [s,setS]=useState(()=>readSession()||newSession(readCard()));const [setup,setSetup]=useState(false);const [name,setName]=useState("");const [category,setCategory]=useState("");const [selected,setSelected]=useState("");const [notice,setNotice]=useState("");const [newConfig,setNewConfig]=useState<CardConfig|null>(null);const [confirmReset,setConfirmReset]=useState(false);const now=useNow();
 const [title,setTitle]=useState<string|null>(null);
 const [minutes,setMinutes]=useState("");
 function rename(e:React.FormEvent){
  e.preventDefault();
  const value=title?.trim();
  if(!value)return;
  update(old=>({...old,config:{...old.config,title:value}}));
  setNewConfig(old=>old?{...old,title:value}:old);
  setTitle(null);setNotice("Timer name saved. Scores and time are unchanged.");
 }
 function applyDuration(){
  const m=Number(minutes);
  if(!Number.isInteger(m)||m<1||m>720||!!(s.clock.end&&time))return;
  if(time!==s.clock.duration&&!window.confirm("Replace the remaining time with "+durationLabel(m)+"? Scores will stay in place."))return;
  update(old=>({...old,config:{...old.config,minutes:m},clock:{...old.clock,duration:m*60,remaining:m*60,end:null}}));
  setMinutes("");
 }
 const update=(fn:(s:Session)=>Session)=>setS(old=>({...fn(old),updated:Date.now()}));
 useEffect(()=>{try{localStorage.setItem(SESSION_KEY,JSON.stringify(s))}catch{setNotice("Browser storage failed; the audience display may not update. Export results before leaving.")}},[s]);
 const athlete=s.athletes.find(a=>a.id===selected)||s.athletes[0];
 const cats=categories(s.config);const availableCats=cats.length?cats:["Open"];
 function add(){const n=name.trim();if(!n)return;const id=uid();const cat=availableCats.includes(category)?category:availableCats[0];if(s.athletes.some(a=>a.name.toLowerCase()===n.toLowerCase()&&a.category===cat)){setNotice("That display name is already in this category. Use a distinct name or bib.");return;}update(old=>({...old,athletes:[...old.athletes,{id,name:n,category:cat,priorRank:0,results:Array.from({length:s.config.count},blank),started:false}]}));setSelected(id);setName("");setNotice("")}
 function editAthlete(fn:(a:Athlete)=>Athlete){if(!athlete)return;update(old=>({...old,athletes:old.athletes.map(a=>a.id===athlete.id?fn(a):a)}))}
 function editResult(i:number,key:keyof Result,value:number){editAthlete(a=>{const results=a.results.slice();results[i]=nextResult(results[i]||blank(),key,numberWithin(value,0,s.config.attemptLimit===undefined?200:attemptLimit(s.config)),s.config.format);return {...a,started:a.started||value>0,results}})}
 const time=seconds(s.clock,now);
 function changeTime(delta:number){update(old=>{const t=Math.max(0,Math.min(43200,seconds(old.clock)+delta));return {...old,clock:{...old.clock,remaining:t,end:old.clock.end&&t?Date.now()+t*1000:null}}})}
 function startPause(){update(old=>{const t=seconds(old.clock);return {...old,clock:{...old.clock,remaining:t,end:old.clock.end&&t>0?null:t?Date.now()+t*1000:null}}})}
 function resetClock(){if(time!==s.clock.duration&&!window.confirm("Reset the clock to "+durationLabel(s.clock.duration/60)+"? Scores will stay in place."))return;update(old=>({...old,clock:{...old.clock,remaining:old.clock.duration,end:null}}))}
 function saveBackup(){download("scc-scoring-round.json",JSON.stringify(s,null,2),"application/json")}
 function begin(){if(!newConfig)return;update(()=>newSession(newConfig));setNewConfig(null);setConfirmReset(false);setSelected("");setTitle(null);setMinutes("");setNotice("Round ready. Confirm the timer and TV display before starting.");jumpToPanel("desk-timer")}
 const standings=useMemo(()=>rank(s.config,s.athletes),[s.config,s.athletes]);
 return <div className="directory scoring-desk"><header className="directory-header"><h1>Competition Scoring Desk</h1><p>Keep this tab open on one computer. Set up a new round or continue the round saved in this browser.</p></header>
 <div className="score-desk-actions">
 <button onClick={()=>{if(setup){jumpToPanel("desk-setup");return}setNewConfig({...s.config});setSetup(true);setConfirmReset(false);jumpToPanel("desk-setup")}} aria-expanded={setup} className="btn primary">Set Up New Round</button>
 <a className="btn" href={publicHref()} target="_blank" rel="noopener noreferrer">Open TV Display</a>
 <button className="btn" onClick={()=>jumpToPanel("desk-scores")}>Enter Scores</button>
 <button className="btn" onClick={()=>jumpToPanel("desk-timer")}>Round Timer</button>
 <details className="desk-options"><summary>Staff Tools &amp; Exports</summary>
 <div className="link-row"><a className="btn" href="#scorecard/overview" target="_blank" rel="noopener noreferrer">Scorecard Builder</a><a className="btn" href="#event-links/overview" target="_blank" rel="noopener noreferrer">Judge &amp; Timer Links</a><button className="btn" onClick={()=>download("scc-results.csv",csvResults(s),"text/csv")}>Export Results CSV</button><button className="btn" onClick={saveBackup}>Save Round Backup (JSON)</button></div></details></div>
 <details className="desk-guide"><summary>How to Run a Round</summary>
 <ol>
 <li><b>Choose one desk computer.</b> Keep this tab open. The round saves in this browser. Open only one scoring desk at a time.</li>
 <li><b>Choose the format.</b> For a fresh roster, select Set Up New Round. Check the scoring rules, categories, and boulder count with the head judge. To keep this round, use Rename Timer instead.</li>
 <li><b>Set the clock.</b> Enter minutes, select Apply Duration, and choose a phase such as Warmup or Climb. The countdown shows hours, minutes, and seconds. Check the local time on the device.</li>
 <li><b>Prepare the display.</b> Choose a layout, open the TV display, and confirm the name and time. For a livestream, capture only the audience window in OBS. Keep staff controls, PINs, and private records off camera.</li>
 <li><b>Run the round.</b> Add approved names or bibs under Enter Scores. Start on the judge’s signal. Record the first successful attempt for each result. A flash is 1. Leave unreached holds at 0.</li>
 <li><b>Verify results.</b> Check ties and prior-round ranks with the head judge. Stop any public broadcast. Under Staff Tools &amp; Exports, save the CSV for standings and the JSON for a full record before replacing the round.</li>
 </ol>
 <p><b>Using separate judge phones?</b> Judge &amp; Timer Links hosts a separate event. Its PIN-protected clock and submissions do not automatically update this desk. Choose one official clock and reconcile submissions before announcing results.</p>
 </details>
 {notice&&<p className="guide-note" role="status">{notice}</p>}
 {setup&&newConfig&&<section id="desk-setup" tabIndex={-1} className="score-panel"><h2>Configure a New Round</h2><p className="small">Choose the round type first. Check the event name, duration, and scoring rules with the head judge. Create Round loads the timer without starting it.</p><ConfigFields c={newConfig} update={p=>setNewConfig(c=>c?{...c,...p}:c)}/>{(s.athletes.length>0||time!==s.clock.duration||!!s.clock.end)&&<p className="score-warning">Starting a new round replaces the current local round. Export its results and backup first.</p>}<div className="link-row"><button className="btn primary" disabled={!!categoryError(newConfig)} onClick={()=>{if((s.athletes.length||time!==s.clock.duration||s.clock.end)&&!confirmReset)setConfirmReset(true);else{begin();setSetup(false)}}}>{confirmReset?"Confirm Replace Current Round":"Create Round"}</button><button className="btn" onClick={()=>{setSetup(false);setNewConfig(null);setConfirmReset(false)}}>Cancel</button></div></section>}
 <div className="desk-heading" id="desk-timer" tabIndex={-1}><div>{title===null?<div className="desk-title"><h2>{s.config.title}</h2><button className="btn" onClick={()=>setTitle(s.config.title)}>Rename Timer</button></div>:
 <form className="desk-title" onSubmit={rename}><label className="score-field">Timer Name<input maxLength={90} required value={title} onChange={e=>setTitle(e.target.value)} placeholder="Battle of Brawn · Wave 1"/></label>
 <button className="btn primary" disabled={!title.trim()}>Save Name</button><button className="btn" type="button" onClick={()=>setTitle(null)}>Cancel</button></form>}<p>{s.config.round} · {PRESETS[s.config.format].label} · {s.config.count} boulders</p></div><span>{s.athletes.length} competitors</span></div>
 <div className="desk-grid"><section className="score-panel"><h2>Round Timer</h2><div className="desk-clock" role="timer" aria-label="Time remaining in hours, minutes, and seconds">{remainingText(time)}</div>
 <RoundProgress now={now} left={time} duration={s.clock.duration} end={s.clock.end}/>
 <div className="link-row desk-time-actions"><button className="btn primary" disabled={!time||!!minutes} onClick={startPause}>{s.clock.end&&time?"Pause":time===s.clock.duration?"Start":"Resume"}</button>
 <button className="btn" onClick={resetClock}>Reset</button><button className="btn" aria-label="Subtract 10 seconds" onClick={()=>changeTime(-10)}>-10 s</button><button className="btn" aria-label="Add 10 seconds" onClick={()=>changeTime(10)}>+10 s</button></div>
 <div className="score-fields"><label className="score-field">Phase<input value={s.clock.phase} maxLength={50} onChange={e=>update(old=>({...old,clock:{...old.clock,phase:e.target.value}}))}/></label>
 <label className="score-field">Duration (minutes)<input type="number" min={1} max={720} disabled={!!(s.clock.end&&time)} value={minutes} placeholder={String(s.clock.duration/60)} onChange={e=>setMinutes(e.target.value)}/></label></div>
 {minutes?<div className="link-row"><button className="btn" disabled={!Number.isInteger(Number(minutes))||Number(minutes)<1||Number(minutes)>720} onClick={applyDuration}>Apply Duration</button><button className="btn" onClick={()=>setMinutes("")}>Cancel</button><small>Use 1 to 720 whole minutes.</small></div>:<p className="small">{durationLabel(s.clock.duration/60)} · {s.clock.end&&time?"Pause to change duration.":"Enter minutes to change the full round length."}</p>}
 </section>
 <section className="score-panel"><h2>Audience Display</h2><div className="score-fields"><label className="score-field">Display<select value={s.mode} onChange={e=>update(old=>({...old,mode:e.target.value as Session["mode"]}))}><option value="both">Standings and clock</option><option value="scores">Standings only</option><option value="clock">Clock only</option></select></label><label className="score-field">Category<select disabled={s.mode==="clock"} value={s.division} onChange={e=>update(old=>({...old,division:e.target.value}))}><option>All categories</option>{availableCats.map(c=><option key={c}>{c}</option>)}</select></label><label className="score-field check wide"><input type="checkbox" disabled={!safeUrl(s.config.url)} checked={s.showQR} onChange={e=>update(old=>({...old,showQR:e.target.checked}))}/>Show submission QR on display</label></div>{!safeUrl(s.config.url)&&<small>Add a submission link during round setup to enable the QR code.</small>}
 <p><b>TV connected to this computer</b></p><p>Move the new tab to the extended screen, then select Fullscreen.</p><a className="btn" href={publicHref()} target="_blank" rel="noopener noreferrer">Open TV Display in New Tab</a>
 <p><b>Phones or a separate computer</b></p><p>Use Public Live Broadcast below. Only share names or bibs approved for public display.</p>
 <details><summary>Livestream &amp; Commentary</summary><p>In OBS, add Window Capture and select the TV window. Use Clock only during introductions and Standings and clock during climbing. Give commentators the public display link after publishing. Verify the live clock before going on air.</p></details></section></div>
 <section id="desk-scores" tabIndex={-1} className="score-panel"><div className="desk-title"><h2>Competitors and Scores</h2><button className="btn" onClick={()=>jumpToPanel("desk-timer")}>Back to Timer</button></div><p className="small">Use a bib or a name approved for display. Check-In and judge phones have separate rosters. Add each competitor here once.</p><form className="score-entry" onSubmit={e=>{e.preventDefault();add()}}><label className="score-field">Public display name or bib<input maxLength={70} required value={name} onChange={e=>setName(e.target.value)} placeholder="Name or bib"/></label><label className="score-field">Category<select value={availableCats.includes(category)?category:availableCats[0]} onChange={e=>setCategory(e.target.value)}>{availableCats.map(c=><option key={c}>{c}</option>)}</select></label><button type="submit" className="btn primary">Add Competitor</button></form>
 {athlete&&<><div className="score-fields"><label className="score-field">Select competitor<select value={athlete.id} onChange={e=>setSelected(e.target.value)}>{s.athletes.map(a=><option key={a.id} value={a.id}>{a.name} ({a.category})</option>)}</select></label><label className="score-field check"><input type="checkbox" checked={athlete.started} onChange={e=>editAthlete(a=>({...a,started:e.target.checked}))}/> Mark as started</label>{s.config.format!=="redpoint"&&<label className="score-field">Verified prior-round rank (0 = none)<input type="number" min={0} max={10000} value={athlete.priorRank} onChange={e=>editAthlete(a=>({...a,priorRank:numberWithin(Number(e.target.value),0,10000)}))}/></label>}</div>
 <div className="link-row"><label className="score-field">Correct display name<input value={athlete.name} maxLength={70} onChange={e=>editAthlete(a=>({...a,name:e.target.value}))}/></label><button className="btn" onClick={()=>{if(window.confirm("Remove this competitor and all their scores from this round?")){update(old=>({...old,athletes:old.athletes.filter(a=>a.id!==athlete.id)}));setSelected("")}}}>Remove Competitor</button></div><p className="score-total">{athlete.name}: <strong>{score(s.config,athlete).display}</strong></p><p className="small">Enter the attempt number when each achievement was first reached. Zero means not achieved. A flash is attempt 1.</p><div className="judge-grid">{Array.from({length:s.config.count},(_,i)=><div className="judge-boulder" key={i}><strong>B{i+1}</strong>{fields(s.config).map(f=><label key={f.id}>{f.label}<input type="number" min={0} max={s.config.attemptLimit===undefined?200:attemptLimit(s.config)} value={athlete.results[i]?.[f.id]||0} onChange={e=>editResult(i,f.id,Number(e.target.value))}/></label>)}</div>)}</div></>}
 </section><section className="score-panel"><h2>Preliminary Standings</h2>{standings.length?<div className="desk-standings"><table className="spec"><thead><tr><th>Rank</th><th>Competitor</th><th>Category</th><th>Score</th></tr></thead><tbody>{standings.map(r=><tr key={r.a.id}><td>{r.rank??"Unranked"}</td><td>{r.a.name}</td><td>{r.a.category}</td><td>{r.a.started?r.display:"Not started"}</td></tr>)}</tbody></table></div>:<p className="muted">No results yet. Add a competitor to begin.</p>}<p className="small">Confirm ties, countback, and event rules with the head judge before announcing results.</p></section><details className="desk-guide"><summary>Public Live Broadcast</summary><LivePublisher s={s}/></details></div>
}
