import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CopyButton from "../CopyButton";
import {GoogleIcon} from "./GoogleIcon";
import {WALL_ROTATION} from "../../config/constants";
import HolidaySchedule from "./HolidaySchedule";
import {commercialWall,commercialWork,commercialTitle,commercialSessions,CommercialWork} from "../../lib/operatingSchedule";

const API = "https://ekdxtuiwkqczuneyqjdc.supabase.co" + "/rest/v1/";
const KEY = "sb_publishable_uH4gPl_5WElBpKQyUlrJhg_23T7pQix";
const SETTING_WALLS=[...WALL_ROTATION,"Comp Wall"];
const categories = ["Community", "Class", "Competition", "Routesetting", "Other"] as const;
const statuses = ["Scheduled", "Tentative", "Completed", "Cancelled"] as const;
export type EventRow = { event_id: string; revision: number; title: string; category: string; starts_on: string | null; ends_on: string | null; starts_at: string | null; ends_at: string | null; photo_album_url: string | null; notes: string; status: string; created_at: string };
export type Draft = Omit<EventRow, "event_id" | "revision" | "created_at">;
const newDraft = (): Draft => ({ title: "", category: "Community", starts_on: null, ends_on: null, starts_at: null, ends_at: null, photo_album_url: null, notes: "", status: "Tentative" });
export const today = () => {
  const parts = new Intl.DateTimeFormat("en-US", {timeZone:"America/Denver",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  const part = (type: string) => parts.find(p => p.type === type)?.value || "";
  return part("year")+"-"+part("month")+"-"+part("day");
};
export const dateLabel = (date: string | null) => date ? new Date(date+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}) : "Date TBD";
export const timeLabel = (time: string | null) => {
 if(!time) return "";
 const [h,m] = time.split(":").map(Number);
 return (h%12 || 12)+":"+String(m).padStart(2,"0")+" "+(h>=12?"PM":"AM")+" MT";
};
const past = (event: EventRow) => ["Completed", "Cancelled"].includes(event.status) || !!((event.ends_on || event.starts_on) && (event.ends_on || event.starts_on)! < today());
export const fields = "event_id,revision,title,category,starts_on,ends_on,starts_at,ends_at,photo_album_url,notes,status,created_at";
const isPhotoAlbum = (url: string | null): url is string => !!url && url.length <= 160 && /^https:\/\/photos\.app\.goo\.gl\/[A-Za-z0-9_-]+$/.test(url);
function PhotoAlbumLink({ url }: { url: string | null }) {
  if (!isPhotoAlbum(url)) return null;
  return <div className="album-actions"><a className="photo-album-link" href={url} target="_blank" rel="noopener noreferrer"><span className="photo-logo"><img src={process.env.PUBLIC_URL+"/google-photos.webp"} alt=""/></span>Google Photos album</a><CopyButton text={url} label="Copy Album Link" tiny/></div>;
}
async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
 const response = await fetch(API+path,{...init,headers:{apikey:KEY,"Content-Type":"application/json",...(init.headers || {})}});
 if (!response.ok) {
   const detail = await response.json().catch(()=>({message:"The event board could not be reached."}));
   throw new Error(typeof detail.message === "string" ? detail.message : "The request could not be completed.");
 }
 if (response.status === 204) return undefined as unknown as T;
 return response.json();
}
export async function readAll(path: string): Promise<EventRow[]> {
 const all: EventRow[] = [];
 for(let offset=0; ; offset+=250) {
   const chunk = await api<EventRow[]>(path+"&limit=250&offset="+offset);
   all.push(...chunk);
   if(chunk.length<250) return all;
 }
}
export function toDraft(row: EventRow): Draft {
 const {title,category,starts_on,ends_on,starts_at,ends_at,photo_album_url,notes,status}=row;
 return {title,category,starts_on,ends_on,starts_at:starts_at?.slice(0,5)||null,ends_at:ends_at?.slice(0,5)||null,photo_album_url,notes,status};
}

export function commercialSessionLabels(row:EventRow):string[]{
 if(!row.starts_on)return [];
 const single=!row.ends_on||row.ends_on===row.starts_on;
 return commercialSessions(row.starts_on,row.ends_on).map(session=>{
   const custom=single&&row.starts_at?timeLabel(row.starts_at)+(row.ends_at?" to "+timeLabel(row.ends_at):""):null;
   return dateLabel(session.date)+" · "+(custom||((session.hours?.label||"Time TBD")+(session.hours?" MT":"")));
 });
}
export async function appendEventRevision(draft:Draft,previous:EventRow|null):Promise<void>{
 const row={...draft,title:draft.title.trim(),notes:draft.notes.trim(),...(previous?{event_id:previous.event_id}:{}),revision:(previous?.revision||0)+1};
 await api<EventRow[]>("scc_event_revisions",{method:"POST",headers:{Prefer:"return=representation,missing=default"},body:JSON.stringify(row)});
}

export default function CommunityBoard({section="overview"}:{section?:string}) {
 const targetId=section.startsWith("setting-edit-")?section.slice("setting-edit-".length):"";
 const openedTarget=useRef(false);
 const [events,setEvents] = useState<EventRow[]>([]);
 const [loading,setLoading] = useState(true);
 const [error,setError] = useState("");
 const [notice,setNotice] = useState("");
 const [query,setQuery] = useState("");
 const [category,setCategory] = useState(section==="setting"||section==="new-setting"||targetId?"Routesetting":"All categories");
 const [scope,setScope] = useState("All events");
 const [sort,setSort] = useState("upcoming");
 const [editor,setEditor] = useState<{row:EventRow|null;draft:Draft}|null>(()=>section==="new-setting"?{row:null,draft:{...newDraft(),category:"Routesetting",status:"Scheduled"}}:null);
 const [saving,setSaving] = useState(false);
 const [history,setHistory] = useState<{id:string;rows:EventRow[]}|null>(null);
 const [historyBusy,setHistoryBusy] = useState("");
 const refresh = useCallback(async () => {
   setLoading(true);setError("");
   try {setEvents(await readAll("scc_events_current?select="+fields+"&order=event_id.asc"));}
   catch(e) {setError(e instanceof Error?e.message:"Unable to load shared events.");}
   finally{setLoading(false);}
 },[]);
 useEffect(()=>{void refresh();},[refresh]);
 useEffect(()=>{if(!targetId||loading||openedTarget.current||error)return;openedTarget.current=true;const row=events.find(item=>item.event_id===targetId&&item.category==="Routesetting");if(row){setEditor({row,draft:toDraft(row)});window.scrollTo({top:0,behavior:"auto"})}else setNotice("The reset plan is not available. Review the current routesetting schedule below.")},[targetId,loading,events,error]);
 const visible = useMemo(()=>events.filter(e=>
   (category==="All categories" || e.category===category) &&
   (scope==="All events" || (scope==="Upcoming & TBD" ? !past(e) : past(e))) &&
   (e.title+" "+e.notes+" "+e.category+" "+e.status).toLowerCase().includes(query.trim().toLowerCase())
 ).sort((a,b)=>{
   if(sort==="name") return a.title.localeCompare(b.title);
   const aDate=a.starts_on||"9999-12-31", bDate=b.starts_on||"9999-12-31";
   if(sort==="newest") return (b.starts_on||"0000-01-01").localeCompare(a.starts_on||"0000-01-01")||a.title.localeCompare(b.title);
   if(sort==="oldest") return aDate.localeCompare(bDate)||a.title.localeCompare(b.title);
   if(past(a)!==past(b)) return past(a)?1:-1;
   return (past(a)?bDate.localeCompare(aDate):aDate.localeCompare(bDate))||a.title.localeCompare(b.title);
 }),[events,category,scope,sort,query]);
 const update = (field:keyof Draft, value:string|null) => setEditor(prev=>prev?{...prev,draft:{...prev.draft,[field]:value}}:prev);
 async function save(e:React.FormEvent) {
   e.preventDefault();if(!editor||saving) return;
   const title=editor.draft.title.trim();
   if(!title) {setError("Enter an event title.");return;}
   if(editor.draft.ends_on && (!editor.draft.starts_on || editor.draft.ends_on < editor.draft.starts_on)) {setError("The end date must be on or after the start date.");return;}
   if(editor.draft.starts_at && !editor.draft.starts_on){setError("Choose a date before entering a start time.");return;}
   const { starts_on, ends_on, starts_at, ends_at } = editor.draft;
   if (ends_at && (!starts_on || !starts_at || ((!ends_on || ends_on === starts_on) && ends_at < starts_at))) {setError("Enter a start date and time, and an end time on or after the start.");return;}
   const album = editor.draft.photo_album_url?.trim() || null;
   if (album && !isPhotoAlbum(album)) {setError("Use a shared Google Photos link beginning with https://photos.app.goo.gl/.");return;}
   setSaving(true);setError("");setNotice("");
   try {
     await appendEventRevision({...editor.draft,title,photo_album_url:album},editor.row);
     setEditor(null);setHistory(null);setNotice("Saved to the shared SCC community board."); await refresh();
   } catch(e) {setError(e instanceof Error?e.message:"Unable to save the event.");}
   finally{setSaving(false);}
 }
 async function openHistory(row:EventRow) {
   if(history?.id===row.event_id){setHistory(null);return;}
   setHistoryBusy(row.event_id);setError("");
   try{const rows=await readAll("scc_event_revisions?select="+fields+"&event_id=eq."+encodeURIComponent(row.event_id)+"&order=revision.desc");setHistory({id:row.event_id,rows});}
   catch(e){setError(e instanceof Error?e.message:"Unable to load edit history.");}
   finally{setHistoryBusy("");}
 }
 function edit(row:EventRow,draft=toDraft(row)){setError("");setNotice("");setEditor({row,draft});window.scrollTo({top:0,behavior:"auto"});}
 return <div className="directory community-board">
   <header className="directory-header"><h1>Community Events & Classes</h1><p>Upcoming events and classes, with an archive of past events.</p></header>
   <div className="event-head-actions"><button className="btn primary" onClick={()=>{setEditor({row:null,draft:{...newDraft(),...(category==="Routesetting"?{category:"Routesetting",status:"Scheduled"}:{})}});setError("");setNotice("");}}>Add an Event</button><button className="btn" onClick={()=>void refresh()} disabled={loading||saving}>{loading?"Refreshing…":"Refresh board"}</button><a className="btn" href="https://springsclimbingcenter.com/" target="_blank" rel="noreferrer">SCC Website</a></div>
   <p className="event-notice">Community-editable, public information only. Entries may be unverified. Please do not include member names, youth rosters, contact details, or staff-only information. Mark cancelled or completed events instead of removing them.</p>
   {notice&&<p className="guide-note" role="status">{notice}</p>}
   {error&&<p className="event-error" role="alert">{error}</p>}
   {editor&&<form className="event-form" onSubmit={save}>
     <h2>{editor.row?"Edit Event":"Add an Event"}</h2>
     <div className="event-form-grid">
       {editor.draft.category==="Routesetting"&&<><label>Select Wall<select value={commercialWall(editor.draft.title)||SETTING_WALLS.find(w=>editor.draft.title===w+" reset")||""} onChange={e=>{if(e.target.value)update("title",e.target.value==="Comp Wall"?"Comp Wall reset":commercialTitle(e.target.value,commercialWork(editor.draft.title)))}}><option value="">Choose wall or enter custom title</option>{SETTING_WALLS.map(w=><option key={w}>{w}</option>)}</select></label>{commercialWall(editor.draft.title)&&<label>Work Type<select value={commercialWork(editor.draft.title)} onChange={e=>update("title",commercialTitle(commercialWall(editor.draft.title)!,e.target.value as CommercialWork))}><option>Full Reset</option><option>Fill-In</option></select></label>}<p className="small wide">Commercial setting: Sundays 5 PM to 8 PM, and Mondays 8:30 AM to 2 PM (Mountain Time). Confirm exceptions in 7Shifts.</p></>}
       <label className="wide">Event name<input required maxLength={100} value={editor.draft.title} onChange={e=>update("title",e.target.value)} placeholder="e.g. Women's Climb Night"/></label>
       <label>Category<select value={editor.draft.category} onChange={e=>update("category",e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
       <label>Status<select value={editor.draft.status} onChange={e=>update("status",e.target.value)}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>
       <label>Start date (optional)<input type="date" min="2000-01-01" max="2100-12-31" value={editor.draft.starts_on||""} onChange={e=>update("starts_on",e.target.value||null)}/></label>
       <label>End date (optional)<input type="date" min={editor.draft.starts_on||"2000-01-01"} max="2100-12-31" value={editor.draft.ends_on||""} onChange={e=>update("ends_on",e.target.value||null)}/></label>
       <label>Start time (Mountain Time)<input type="time" value={editor.draft.starts_at||""} onChange={e=>update("starts_at",e.target.value||null)}/></label>
       <label>End time (Mountain Time)<input type="time" value={editor.draft.ends_at||""} onChange={e=>update("ends_at",e.target.value||null)}/></label>
       <label className="wide">Public Google Photos album (optional)<input type="url" maxLength={160} value={editor.draft.photo_album_url||""} onChange={e=>update("photo_album_url",e.target.value||null)} placeholder="https://photos.app.goo.gl/…"/></label>
       <label className="wide">Public event details<textarea maxLength={600} value={editor.draft.notes} onChange={e=>update("notes",e.target.value)} placeholder="Public event details, wall reset schedule, or expected closure"/></label>
     </div>
     <div className="link-row"><button type="submit" className="btn primary" disabled={saving}>{saving?"Saving…":"Save to community board"}</button><button type="button" className="btn" disabled={saving} onClick={()=>setEditor(null)}>Cancel</button></div>
   </form>}
   <HolidaySchedule date={today()} practiceOnly/><div className="guide-note"><strong>Friday Team coaching</strong><p>Ti posts both sessions to the “Friday Team” Google Calendar every Sunday night, and Denver mirrors the schedule into 7Shifts. Check coach assignments and any time changes, cancellations, or holiday exceptions. Staff can review current rosters, pricing, and team details in the Youth Team sheet.</p><div className="link-row"><a className="btn tiny" href="https://calendar.google.com/calendar/" target="_blank" rel="noreferrer"><GoogleIcon kind="calendar"/>Google Calendar</a><a className="btn tiny" href="https://drive.google.com/drive/u/0/search?q=Youth%20Team" target="_blank" rel="noreferrer"><GoogleIcon kind="sheets"/>Find Youth Team</a><a className="btn tiny" href="#desk/share">Friday Team Sign-Up Message</a></div></div>
   <div className="event-toolbar">
      <label className="event-search">Search events<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Climb night, class, Brawn…"/></label>
      <label>Category<select value={category} onChange={e=>setCategory(e.target.value)}><option>All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
      <label>Show<select value={scope} onChange={e=>setScope(e.target.value)}><option>All events</option><option>Upcoming &amp; TBD</option><option>Past &amp; archived</option></select></label>
      <label>Sort<select value={sort} onChange={e=>setSort(e.target.value)}><option value="upcoming">Upcoming first</option><option value="oldest">Oldest date first</option><option value="newest">Newest date first</option><option value="name">Name A–Z</option></select></label>
   </div>
   <p className="small" aria-live="polite">{loading?"Loading shared events…":visible.length+" "+(visible.length===1?"event":"events")}</p>
   <div className="event-list">{visible.map(row=><article className={"event-card"+(past(row)?" is-past":"")} key={row.event_id}>
     <div className="event-date">{dateLabel(row.starts_on)}{row.ends_on&&row.ends_on!==row.starts_on&&<span>Through {dateLabel(row.ends_on)}</span>}{row.category==="Routesetting"&&commercialWall(row.title)&&row.starts_on?commercialSessionLabels(row).map(label=><span key={label}>{label}</span>):row.starts_at&&<span>{timeLabel(row.starts_at)}{row.ends_at&&<> to {timeLabel(row.ends_at)}</>}</span>}</div>
     <div className="event-main"><h3>{row.title}</h3><div className="event-meta"><span>{row.category}</span><span className="event-status">{row.status}</span></div>{row.notes&&<p className="event-notes">{row.notes}</p>}<PhotoAlbumLink url={row.photo_album_url}/>{row.title==="Battle of Brawn 2025"&&<a href="#brawn2025/overview">2025 archive</a>}{row.title==="Battle of Brawn 2026"&&<a href="#brawn2026/overview">2026 competition results</a>}</div>
     <div className="event-actions"><button className="btn tiny" aria-label={"Edit "+row.title} onClick={()=>edit(row)}>Edit</button><button className="btn tiny" aria-label={"History for "+row.title} onClick={()=>void openHistory(row)} disabled={historyBusy===row.event_id}>{historyBusy===row.event_id?"Loading…":history?.id===row.event_id?"Close history":"History"}</button></div>
     {history?.id===row.event_id&&<div className="event-history"><strong>Previous versions</strong><ul>{history.rows.map(version=><li key={version.revision}>Version {version.revision}, {new Date(version.created_at).toLocaleString("en-US",{timeZone:"America/Denver"})}: {version.title} · {dateLabel(version.starts_on)} · {version.status}{version.revision===row.revision?" (current)":<> <button className="btn tiny" onClick={()=>edit(row,toDraft(version))}>Restore This Version</button></>}</li>)}</ul></div>}
   </article>)}</div>
   {!loading&&!visible.length&&!error&&<p className="guide-note">No matching events. Try a different filter, or add an event.</p>}
 </div>;
}
