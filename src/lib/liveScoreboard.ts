import {Session,PRESETS} from "./boulderScoring";
const ROOT="https://ekdxtuiwkqczuneyqjdc.supabase.co";
const KEY="sb_publishable_uH4gPl_5WElBpKQyUlrJhg_23T7pQix";
type Auth={access_token:string;refresh_token:string;expires_at?:number;expires_in?:number};
export type PublisherSession=Auth;
const headers=(token?:string)=>({"apikey":KEY,"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})});
async function request(path:string,method="GET",body?:unknown,token?:string,extra:Record<string,string>={}){
 const r=await fetch(ROOT+path,{method,headers:{...headers(token),...extra},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await r.json().catch(()=>null);if(!r.ok)throw new Error(data?.msg||data?.message||data?.error_description||"Request failed ("+r.status+")");return data;
}
export async function signIn(email:string,password:string):Promise<Auth>{return request("/auth/v1/token?grant_type=password","POST",{email,password})}
export async function signUp(email:string,password:string){return request("/auth/v1/signup","POST",{email,password})}
export async function freshAuth(a:Auth):Promise<Auth>{if(a.expires_at&&a.expires_at>Date.now()/1000+90)return a;return request("/auth/v1/token?grant_type=refresh_token","POST",{refresh_token:a.refresh_token})}
const scrub=(s:Session):Session=>({...s,config:{...s.config,rules:"",url:s.showQR?s.config.url:""},athletes:s.athletes.map(a=>({...a,name:a.name.slice(0,70)}))});
export async function publish(s:Session,a:Auth,on:boolean){
 await request("/rest/v1/scc_live_scoreboard?on_conflict=id","POST",{id:"current",snapshot:on?scrub(s):{},published:on},a.access_token,{"Prefer":"resolution=merge-duplicates,return=minimal"});
}
export async function fetchLive():Promise<{session:Session|null;at:string}>{
 const r=await request("/rest/v1/scc_live_scoreboard?id=eq.current&select=snapshot,updated_at");
 const row=Array.isArray(r)&&r[0];const s=row?.snapshot;
 if(!s||s.version!==1||!s.config||!Object.prototype.hasOwnProperty.call(PRESETS,s.config.format)||!Number.isInteger(s.config.count)||s.config.count<1||s.config.count>100||!Array.isArray(s.athletes)||!s.clock)return {session:null,at:""};
 return {session:s,at:row.updated_at};
}
export const liveHref=()=>window.location.href.split("#")[0]+"#tv/live";
