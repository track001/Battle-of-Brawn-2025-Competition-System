import {CLIENT_ID,loadGIS} from "./fridayGoogle";
const endpoint="https://ekdxtuiwkqczuneyqjdc.supabase.co/functions/v1/scc-checkin";
const apiKey="sb_publishable_uH4gPl_5WElBpKQyUlrJhg_23T7pQix";
async function fetchWithTimeout(url:string,options:RequestInit){
 const abort=new AbortController();
 const timeout=window.setTimeout(()=>abort.abort(),20000);
 try{return await fetch(url,{...options,signal:abort.signal})}finally{window.clearTimeout(timeout)}
}
export async function checkinRequest<T>(token:string,p:Record<string,unknown>):Promise<T>{
 const res=await fetchWithTimeout(endpoint,{method:"POST",headers:{Authorization:"Bearer "+token,apikey:apiKey,"Content-Type":"application/json"},body:JSON.stringify(p),cache:"no-store"});
 const data=await res.json().catch(()=>null);
 if(!res.ok||!data||data.error)throw new Error(data?.error||"Check-in service unavailable.");
 return data as T;
}
type Identity={initialize:(options:{client_id:string;callback:(r:{credential?:string})=>void;auto_select:boolean})=>void;renderButton:(el:HTMLElement,options:Record<string,unknown>)=>void;disableAutoSelect:()=>void};
type OAuth={initTokenClient:(opts:{client_id:string;scope:string;include_granted_scopes:boolean;login_hint?:string;callback:(r:{access_token?:string;error?:string;scope?:string})=>void;error_callback:(r:{type?:string})=>void})=>{requestAccessToken:(opts:{prompt:string})=>void}};
function google(){return (window as unknown as {google?:{accounts?:{id?:Identity;oauth2?:OAuth}}}).google?.accounts}
export async function signInButton(node:HTMLElement,onCredential:(token:string)=>void){
 await loadGIS();if(!node.isConnected)return;const id=google()?.id;if(!id)throw new Error("Google sign-in unavailable.");
 id.initialize({client_id:CLIENT_ID,callback:r=>{if(r.credential)onCredential(r.credential)},auto_select:false});
 node.replaceChildren();id.renderButton(node,{theme:"outline",size:"large",text:"signin_with",shape:"rectangular"});
}
export function disableAutoSelect(){google()?.id?.disableAutoSelect()}
export async function sheetAccess(loginHint=""):Promise<string>{
 const oauth=google()?.oauth2;if(!oauth)throw new Error("Google sign-in not ready. Refresh and try again.");
 return new Promise((resolve,reject)=>{
  oauth.initTokenClient({client_id:CLIENT_ID,scope:"https://www.googleapis.com/auth/spreadsheets.readonly",include_granted_scopes:false,...(loginHint?{login_hint:loginHint}:{}),callback:r=>r.access_token?resolve(r.access_token):reject(new Error("Read-only Sheets permission was not granted. Try again or use a CSV file.")),error_callback:r=>reject(new Error(r.type==="popup_closed"?"Google authorization was closed. Try again or upload a CSV.":"Google authorization popup could not open. Open this page in Safari or Chrome, or upload a CSV."))}).requestAccessToken({prompt:"consent"});
 });
}
async function sheets<T>(path:string,token:string):Promise<T>{
 const r=await fetchWithTimeout("https://sheets.googleapis.com/v4/spreadsheets/"+path,{headers:{Authorization:"Bearer "+token},cache:"no-store",referrerPolicy:"no-referrer"});
 if(!r.ok){
  const d=await r.json().catch(()=>null) as {error?:{status?:string;message?:string;details?:{reason?:string}[];errors?:{reason?:string}[]}}|null;
  const reasons=[...(d?.error?.details||[]),...(d?.error?.errors||[])].map(x=>x.reason||"").join(" ");
  const msg=d?.error?.message||"";
  if(/SERVICE_DISABLED|accessNotConfigured/i.test(reasons)||/has not been used|api.*disabled/i.test(msg))throw new Error("The Google Sheets API is disabled for the hub’s OAuth project. Enable it in Google Cloud, or download and upload the CSV below. Your sheet does not need to be public.");
  if(r.status===401)throw new Error("Google authorization expired. Select Load Sheet again.");
  if(/ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficientPermissions/i.test(reasons))throw new Error("Google did not grant read-only Sheets permission. Select Load Sheet and allow the requested access.");
  if(r.status===403||r.status===404)throw new Error("Google refused access to this sheet (HTTP "+r.status+"). Select the Google account that can open the sheet, or download its CSV and upload it here.");
  if(r.status===429)throw new Error("Google is temporarily limiting requests. Wait a minute or upload the CSV.");
  throw new Error("Google Sheets returned HTTP "+r.status+". Try again or upload a CSV.");
 }
 return r.json() as Promise<T>;
}
export type SheetTab={title:string;sheetId:number;hidden?:boolean;gridProperties:{rowCount:number;columnCount:number}};
export async function sheetTabs(id:string,token:string){
 const d=await sheets<{sheets:{properties:SheetTab}[]}>(id+"?fields=sheets(properties(title,sheetId,hidden,gridProperties(rowCount,columnCount)))",token);
 return d.sheets.map(s=>s.properties).filter(s=>!s.hidden);
}
export async function sheetRows(id:string,tab:string,token:string,rows:number,columns:number){
 let letter="",n=Math.min(columns,52);while(n){n--;letter=String.fromCharCode(65+n%26)+letter;n=Math.floor(n/26);}const range="'"+tab.replace(/'/g,"''")+"'!A1:"+letter+Math.min(rows,1001);
 const d=await sheets<{values?:unknown[][]}>(id+"/values/"+encodeURIComponent(range)+"?valueRenderOption=FORMATTED_VALUE",token);
 return d.values||[];
}


export function sheetDownloadUrl(input:string):string{
 const url=new URL(input.trim());
 if(url.origin!=="https://docs.google.com")throw new Error("Paste a Google Sheets link.");
 const id=url.pathname.match(/^\/spreadsheets\/d\/([A-Za-z0-9_-]{10,})(?:\/|$)/)?.[1];
 if(!id)throw new Error("Paste a Google Sheets link.");
 const gid=url.searchParams.get("gid")||new URLSearchParams(url.hash.slice(1)).get("gid");
 return "https://docs.google.com/spreadsheets/d/"+id+"/export?format=csv"+(gid&&/^\d+$/.test(gid)?"&gid="+gid:"");
}
