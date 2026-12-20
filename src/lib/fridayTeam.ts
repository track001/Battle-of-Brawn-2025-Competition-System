/** Pure scheduling helpers. No credentials, private calendar IDs, or staff records. */
export const ADULTS = ["Ti", "Rebecca", "Kai", "Carissa"];
export const STUDENTS = ["James", "Simeon"];
export const COACHES = [...ADULTS, ...STUDENTS];
export const ZONE = "America/Denver";
export type Kind = "1" | "2" | "combined";
export type CalendarEvent = {id:string; etag?:string; summary?:string; description?:string; status?:string; recurringEventId?:string; recurrence?:string[]; locked?:boolean; start?:{date?:string;dateTime?:string}; end?:{date?:string;dateTime?:string}; htmlLink?:string};
export type Session = {kind:Kind; date:string; start:string; end:string; coaches:string[]};
export type Change = {session:Session; previous?:CalendarEvent; summary:string; description:string};
export const addDays = (day:string,n:number) => { const d=new Date(day+"T12:00:00Z"); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };
const parts = (d:Date) => new Intl.DateTimeFormat("en-CA",{timeZone:ZONE,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(d);
const part = (p:Intl.DateTimeFormatPart[],k:string) => p.find(x=>x.type===k)?.value || "";
export function localDate(d:Date) { const p=parts(d); return [part(p,"year"),part(p,"month"),part(p,"day")].join("-"); }
export function localTime(d:Date) { const p=parts(d); return part(p,"hour")+":"+part(p,"minute"); }
export function validDate(day:string) {return /^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+"T12:00:00Z"))&&new Date(day+"T12:00:00Z").toISOString().slice(0,10)===day;}
export function fridayDate(day:string) {return validDate(day)&&new Date(day+"T12:00:00Z").getUTCDay()===5;}
export function nextFriday(now=new Date()) {const d=localDate(now);return addDays(d,(5-new Date(d+"T12:00:00Z").getUTCDay()+7)%7);}
export function dateLabel(day:string) {return new Date(day+"T12:00:00Z").toLocaleDateString("en-US",{timeZone:"UTC",weekday:"short",month:"short",day:"numeric",year:"numeric"});}
export function timeLabel(t:string) {const [h,m]=t.split(":").map(Number);return (h%12||12)+":"+String(m).padStart(2,"0")+(h<12?" AM":" PM");}
export const timeRange=(s:Session)=>timeLabel(s.start)+" - "+timeLabel(s.end);
export const names=(a:string[])=> a.length===0?"None selected":a.length===1?a[0]:a.length===2?a.join(" and "):a.slice(0,-1).join(", ")+", and "+a[a.length-1];
export function eventDay(e:CalendarEvent) {return e.start?.date || (e.start?.dateTime?localDate(new Date(e.start.dateTime)):"");}
export function kindOf(e:CalendarEvent):Kind|undefined {
  const s=e.summary||"";
  if(e.status==="cancelled"||e.locked||e.recurrence?.length||/do not delete|cancelled|canceled|no practice/i.test(s))return;
  if(!/^friday team\b/i.test(s))return;
  if(/combined\s+make[ -]?up\b/i.test(s))return "combined";
  const match=s.match(/^friday team\s*[-:]?\s*session\s*([12])\b/i);
  return match?.[1] as Kind|undefined;
}
export function assigned(e:CalendarEvent):string[] {
  const bracket=(e.summary||"").match(/\[([^\]]*)\]/)?.[1]||"";
  return COACHES.filter(n=>new RegExp("\\b"+n+"\\b","i").test(bracket));
}
export function eventsFor(events:CalendarEvent[],day:string,kind:Kind) {return events.filter(e=>kindOf(e)===kind&&eventDay(e)===day);}
export function standardSessions(day:string):Session[] {return [{kind:"1",date:day,start:"16:30",end:"17:30",coaches:[]},{kind:"2",date:day,start:"17:15",end:"18:15",coaches:[]}];}
export function sessionFromEvent(e:CalendarEvent,kind:Kind,day:string):Session {
  const fallback=standardSessions(day)[kind==="2"?1:0];
  return {kind,date:day,start:e.start?.dateTime?localTime(new Date(e.start.dateTime)):fallback.start,end:e.end?.dateTime?localTime(new Date(e.end.dateTime)):fallback.end,coaches:assigned(e)};
}
export function defaultSessions(events:CalendarEvent[],friday:string):Session[] {
  const makeup=events.filter(e=>kindOf(e)==="combined"&&[friday,addDays(friday,1),addDays(friday,2)].includes(eventDay(e)));
  if(makeup.length===1)return [sessionFromEvent(makeup[0],"combined",eventDay(makeup[0]))];
  return standardSessions(friday).map(s=>{const candidates=eventsFor(events,friday,s.kind);return candidates.length===1?sessionFromEvent(candidates[0],s.kind,friday):s;});
}
// Convert a Denver wall-clock time to a UTC instant (including DST).
export function instant(day:string,time:string) {
  if(!validDate(day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return NaN;
  const target=Date.parse(day+"T"+time+":00Z"); let guess=target;
  for(let i=0;i<3;i++){const p=parts(new Date(guess));const actual=Date.parse([part(p,"year"),part(p,"month"),part(p,"day")].join("-")+"T"+part(p,"hour")+":"+part(p,"minute")+":00Z");guess+=target-actual;}
  return guess;
}
export function offFor(e:CalendarEvent,s:Session):string|undefined {
  if(e.status==="cancelled"||!e.start||!e.end)return;
  const name=COACHES.find(n=>new RegExp("^\\s*"+n+"(?:\\s+[A-Z]\\.?)?\\s*(?:\\[\\s*)?off\\b","i").test(e.summary||""));
  if(!name)return;
  const start=e.start.date?instant(e.start.date,"00:00"):Date.parse(e.start.dateTime||"");
  const end=e.end.date?instant(e.end.date,"00:00"):Date.parse(e.end.dateTime||"");
  return start<instant(s.date,s.end)&&end>instant(s.date,s.start)?name:undefined;
}
export function offForSessions(events:CalendarEvent[],sessions:Session[]) {return COACHES.filter(n=>events.some(e=>sessions.some(s=>offFor(e,s)===n)));}
export function priorSessions(events:CalendarEvent[],friday:string) {
  const week=events.filter(e=>[friday,addDays(friday,1),addDays(friday,2)].includes(eventDay(e))&&kindOf(e));
  return week.map(e=>sessionFromEvent(e,kindOf(e)!,eventDay(e)));
}
export function history(events:CalendarEvent[],off:CalendarEvent[],friday:string) {
  return [1,2,3,4].map(n=>{const day=addDays(friday,-7*n),sessions=priorSessions(events,day);
    // Use scheduled practice times when available. Missing schedule is not evidence of a coach being off.
    return {day,sessions,off:offForSessions(off,sessions.length?sessions:standardSessions(day))};});
}
export function calendarTitle(s:Session) {return "Friday Team - "+(s.kind==="combined"?"Combined Make-Up Practice":"Session "+s.kind)+": ["+names(s.coaches)+"]";}
const label=(s:Session)=>s.kind==="combined"?"Combined Practice":"Session "+s.kind;
export function scheduleText(sessions:Session[],off:string[],note:string) {
  return sessions.map(s=>label(s)+": "+timeRange(s)+"\n  Adult(s): "+names(s.coaches.filter(n=>ADULTS.includes(n)))+"\n  Student(s): "+names(s.coaches.filter(n=>STUDENTS.includes(n)))).join("\n")+
    "\n\nCoaches Off: "+(off.length?names(off):"None recorded")+(note.trim()?"\nAvailability Note: "+note.trim():"");
}
export function slackText(sessions:Session[],off:string[],note:string) {
  return "Hi everyone! Here is the Friday Team coaching schedule for "+dateLabel(sessions[0].date)+":\n\n"+
    scheduleText(sessions,off,note)+"\n\nPlease let me know if anything changes. Denver, please mirror the updated schedule into 7Shifts. Thank you!";
}
const START="[SCC Friday Team Schedule]",END="[End SCC Friday Team Schedule]";
export function descriptionText(raw:string) {
  if(!/<[a-z][\s\S]*>/i.test(raw))return raw;
  const doc=new DOMParser().parseFromString(raw,"text/html");
  doc.querySelectorAll("script,style,iframe,object,svg").forEach(el=>el.remove());
  doc.querySelectorAll("a").forEach(a=>{const href=a.getAttribute("href")||"";if(/^https?:\/\//i.test(href)&&!a.textContent?.includes(href))a.append(" ("+href+")");});
  doc.querySelectorAll("br").forEach(el=>el.replaceWith("\n"));
  doc.querySelectorAll("li,p,div,ul,ol").forEach(el=>{el.prepend("\n");el.append("\n");});
  return doc.body.textContent||"";
}
export function descriptionFor(raw:string,sessions:Session[],off:string[],note:string) {
  const text=descriptionText(raw);
  const withoutBlock=text.split(START).map((p,i)=>i?p.includes(END)?p.slice(p.indexOf(END)+END.length):"":p).join("");
  const rest=withoutBlock.split(/\r?\n/).filter(l=>!/^\s*(?:[*•-]\s*)?(?:(?:Session [12]|Combined Practice|Adult\(s\)|Student\(s\)|Coaches Off|Availability Note):)/i.test(l)).join("\n").trim().replace(/\n{3,}/g,"\n\n");
  return START+"\n"+scheduleText(sessions,off,note)+"\n"+END+(rest?"\n\n"+rest:"");
}
export function validation(sessions:Session[],off:string[],friday:string,events:CalendarEvent[],overlapConfirmed:boolean):string[] {
  const errors:string[]=[];
  if(!fridayDate(friday))return ["Choose a Friday for the scheduling week."];
  const combined=sessions.length===1&&sessions[0].kind==="combined";
  const relevant=events.filter(e=>kindOf(e)&&[friday,addDays(friday,1),addDays(friday,2)].includes(eventDay(e)));
  if(combined&&relevant.some(e=>kindOf(e)!=="combined"))errors.push("Regular session events already exist this week. Resolve them in Google Calendar before scheduling a combined practice.");
  if(!combined&&relevant.some(e=>kindOf(e)==="combined"))errors.push("A combined practice already exists this week. Select Combined Make-Up instead.");
  if(combined&&relevant.some(e=>kindOf(e)==="combined"&&eventDay(e)!==sessions[0].date))errors.push("A combined practice exists on another day. Edit its date in Google Calendar first.");
  if(!combined&&["2026-12-25","2027-01-01"].includes(friday))errors.push("No regular Friday Team practice on this holiday. Select Combined Make-Up.");
  for(const s of sessions){
    if(!validDate(s.date)||!([friday,addDays(friday,1),addDays(friday,2)].includes(s.date)))errors.push("Practice must be within the selected Friday-to-Sunday weekend.");
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.end)||s.start>=s.end)errors.push(label(s)+": enter a valid start and end time.");
    if(!s.coaches.some(n=>ADULTS.includes(n)))errors.push(label(s)+": select at least one adult coach.");
    if(s.coaches.some(n=>off.includes(n)))errors.push(label(s)+": remove coaches marked off, or update their availability.");
    const candidates=eventsFor(events,s.date,s.kind);
    if(candidates.length>1)errors.push(label(s)+": multiple staffing events found. Resolve duplicates in Google Calendar before publishing.");
    if(candidates.some(e=>!e.etag))errors.push(label(s)+": the existing event cannot be safely updated. Refresh the calendar.");
  }
  if(sessions.length===2&&sessions[0].date===sessions[1].date&&sessions[0].start<sessions[1].end&&sessions[1].start<sessions[0].end&&sessions[0].coaches.some(n=>sessions[1].coaches.includes(n))&&!overlapConfirmed)errors.push("The sessions overlap. Confirm shared coach coverage before publishing.");
  return Array.from(new Set(errors));
}
export function changesFor(sessions:Session[],events:CalendarEvent[],off:string[],note:string):Change[] {
  const reference=events.find(e=>eventDay(e)===sessions[0].date&&/do not delete/i.test(e.summary||""));
  return sessions.map(s=>{const previous=eventsFor(events,s.date,s.kind)[0];return {session:s,previous,summary:calendarTitle(s),description:descriptionFor(previous?.description||reference?.description||"",sessions,off,note)};});
}
