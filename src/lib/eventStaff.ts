import {CardConfig,attemptLimit,categories} from "./boulderScoring";
const endpoint="https://ekdxtuiwkqczuneyqjdc.supabase.co/functions/v1/scc-event-tools";
const key="sb_publishable_uH4gPl_5WElBpKQyUlrJhg_23T7pQix";
export type Role="judge"|"timer";
export type StaffConfig={title:string;round:string;format:CardConfig["format"];count:number;attemptLimit:number;duration:number;categories:string[];twoZones:boolean};
export type StaffClock={duration:number;remaining:number;start:number|null;end:number|null;rev:number};
export type Competitor={id:string;label:string;category:string};
export type StaffEvent={id:string;config:StaffConfig;closed:boolean;expiresAt:string;clock?:StaffClock};
export type ManagerView={event:StaffEvent;links:Record<Role,string>;roster:Competitor[]};
export type RoleView={token:string|null;config:StaffConfig;clock:StaffClock;serverTime:number;role:Role;roster:Competitor[]};
export type Receipt={id:string;competitor_id:string;label:string;category:string;boulder:number;top:number;zone:number;low:number;submitted_at:string};
export const staffConfig=(c:CardConfig):StaffConfig=>({title:c.title,round:c.round,format:c.format,count:c.count,attemptLimit:attemptLimit(c),duration:c.minutes*60,categories:categories(c),twoZones:c.twoZones});
export async function eventRequest<T>(payload:Record<string,unknown>,token?:string):Promise<T>{
 const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",apikey:key,...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(payload)});
 const data=await response.json().catch(()=>null);
 if(!response.ok||data?.error||!data)throw new Error(data?.error||"Event service unavailable. Try again.");
 return data as T;
}
export const roleHref=(role:Role,id:string)=>window.location.href.split("#")[0]+"#"+(role==="judge"?"judge":"event-timer")+"/"+id;
export function staffTime(clock:StaffClock,now:number){return clock.end===null?clock.remaining:Math.max(0,Math.ceil((clock.end-Math.max(now,clock.start??now))/1000))}
export function receiptsCSV(receipts:Receipt[]){
 const esc=(v:unknown)=>{let s=String(v??"");if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 return [["Receipt ID","Competitor ID","Competitor Label","Category","Boulder","Top Attempt","Zone Attempt","Low Zone Attempt","Submitted (UTC)"],...receipts.map(r=>[r.id,r.competitor_id,r.label,r.category,r.boulder,r.top,r.zone,r.low,r.submitted_at])].map(row=>row.map(esc).join(",")).join("\r\n");
}
