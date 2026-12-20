import { CalendarEvent, Change, ZONE, addDays } from "./fridayTeam";
// Public OAuth web client ID, not a secret. Google account and Calendar ACLs authorize all calls.
export const CLIENT_ID="65090405632-i06n2s5gemlfoerjcmefd9cq7iqfpal5.apps.googleusercontent.com";
export const SCOPES=["openid","email","https://www.googleapis.com/auth/calendar.events","https://www.googleapis.com/auth/calendar.calendarlist.readonly"].join(" ");
const BASE="https://www.googleapis.com/calendar/v3";
type TokenResponse={access_token?:string;expires_in?:number;error?:string;scope?:string};
type GIS = {initTokenClient:(opts:{client_id:string;scope:string;include_granted_scopes:boolean;callback:(r:TokenResponse)=>void;error_callback:(r:{type?:string})=>void})=>{requestAccessToken:(opts:{prompt:string})=>void};hasGrantedAllScopes:(r:TokenResponse,...scopes:string[])=>boolean};
export const gis=()=> (window as unknown as {google?:{accounts?:{oauth2?:GIS}}}).google?.accounts?.oauth2;
export function loadGIS():Promise<void>{
  if(gis())return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const script=document.createElement("script");script.src="https://accounts.google.com/gsi/client";script.async=true;
    script.onload=()=>gis()?resolve():reject(new Error("Google sign-in is unavailable."));
    script.onerror=()=>{script.remove();reject(new Error("Google sign-in could not load. Refresh and try again."));};
    document.head.appendChild(script);
  });
}
export class GoogleError extends Error {constructor(public status:number,message:string){super(message);}}
async function request<T>(url:string,token:string,opts:RequestInit={}):Promise<T>{
  const r=await fetch(url,{...opts,credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",headers:{Authorization:"Bearer "+token,...(opts.body?{"Content-Type":"application/json"}:{}),...opts.headers}});
  if(!r.ok)throw new GoogleError(r.status,r.status===401?"Google session expired. Sign in again.":r.status===403?"Google did not grant access to this calendar. Confirm permissions.":r.status===412?"The event changed since preview. Reload before trying again.":r.status===409?"An event already exists. Reload the calendar.":"Google Calendar request failed ("+r.status+").");
  return r.json() as Promise<T>;
}
export async function verifyGoogle(token:string){return request<{email?:string;email_verified?:boolean}>("https://openidconnect.googleapis.com/v1/userinfo",token);}
type Calendar={id:string;summary?:string;summaryOverride?:string;accessRole?:string};
export async function calendars(token:string) {
  const all:Calendar[]=[];let page="";
  do {const res=await request<{items?:Calendar[];nextPageToken?:string}>(BASE+"/users/me/calendarList?"+new URLSearchParams({maxResults:"250",...(page?{pageToken:page}:{})}),token);all.push(...(res.items||[]));page=res.nextPageToken||"";}while(page);
  const match=(name:string,roles:string[])=>all.filter(c=>(c.summary?.trim()===name||c.summaryOverride?.trim()===name)&&roles.includes(c.accessRole||""));
  const team=match("Friday Team",["owner","writer"]),off=match("Staff Requested Time Off",["owner","writer","reader"]);
  if(team.length!==1)throw new Error(team.length?"More than one writable Friday Team calendar was found. Resolve this in Google Calendar.":"No writable Friday Team calendar was found for this account.");
  return {team:team[0].id,off:off.length===1?off[0].id:null};
}
const eventPath=(id:string)=>BASE+"/calendars/"+encodeURIComponent(id)+"/events";
export async function listEvents(token:string,id:string,friday:string,availability=false){
  const all:CalendarEvent[]=[];let page="";
  do {const params=new URLSearchParams({singleEvents:"true",showDeleted:"false",timeMin:addDays(friday,-29)+"T00:00:00Z",timeMax:addDays(friday,4)+"T00:00:00Z",timeZone:ZONE,maxResults:"250",fields:availability?"nextPageToken,items(id,summary,status,start,end)":"nextPageToken,items(id,etag,summary,description,status,recurringEventId,recurrence,start,end,locked,htmlLink)",...(page?{pageToken:page}:{})});
    const res=await request<{items?:CalendarEvent[];nextPageToken?:string}>(eventPath(id)+"?"+params,token);all.push(...(res.items||[]));page=res.nextPageToken||"";
  }while(page);
  return all;
}
export async function publishChange(token:string,id:string,c:Change){
  const s=c.session;
  const safeDescription=c.description.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\n/g,"<br>");
  const body={summary:c.summary,description:safeDescription,start:{dateTime:s.date+"T"+s.start+":00",timeZone:ZONE},end:{dateTime:s.date+"T"+s.end+":00",timeZone:ZONE}};
  if(c.previous){
    if(!c.previous.etag||c.previous.recurrence?.length)throw new Error("Cannot update a recurring series or an event without a version.");
    // Only instance IDs returned by the expanded list, never the recurringEventId.
    return request<CalendarEvent>(eventPath(id)+"/"+encodeURIComponent(c.previous.id)+"?sendUpdates=none",token,{method:"PATCH",headers:{"If-Match":c.previous.etag},body:JSON.stringify(body)});
  }
  // Deterministic Calendar event ID makes retries safe for each day/session.
  const eventId="sccft"+s.date.replace(/-/g,"")+"s"+(s.kind==="combined"?"c":s.kind);
  return request<CalendarEvent>(eventPath(id)+"?sendUpdates=none",token,{method:"POST",body:JSON.stringify({...body,id:eventId})});
}
