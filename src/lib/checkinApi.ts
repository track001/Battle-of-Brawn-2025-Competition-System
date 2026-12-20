import {CLIENT_ID,loadGIS} from "./fridayGoogle";
const endpoint="https://ekdxtuiwkqczuneyqjdc.supabase.co/functions/v1/scc-checkin";
const apiKey="sb_publishable_uH4gPl_5WElBpKQyUlrJhg_23T7pQix";
export async function checkinRequest<T>(token:string,p:Record<string,unknown>):Promise<T>{
 const res=await fetch(endpoint,{method:"POST",headers:{Authorization:"Bearer "+token,apikey:apiKey,"Content-Type":"application/json"},body:JSON.stringify(p),cache:"no-store"});
 const data=await res.json().catch(()=>null);
 if(!res.ok||!data||data.error)throw new Error(data?.error||"Check-in service unavailable.");
 return data as T;
}
type Identity={initialize:(options:{client_id:string;callback:(r:{credential?:string})=>void;auto_select:boolean})=>void;renderButton:(el:HTMLElement,options:Record<string,unknown>)=>void;disableAutoSelect:()=>void};
type OAuth={initTokenClient:(opts:{client_id:string;scope:string;include_granted_scopes:boolean;callback:(r:{access_token?:string;error?:string})=>void;error_callback:()=>void})=>{requestAccessToken:(opts:{prompt:string})=>void}};
function google(){return (window as unknown as {google?:{accounts?:{id?:Identity;oauth2?:OAuth}}}).google?.accounts}
export async function signInButton(node:HTMLElement,onCredential:(token:string)=>void){
 await loadGIS();if(!node.isConnected)return;const id=google()?.id;if(!id)throw new Error("Google sign-in unavailable.");
 id.initialize({client_id:CLIENT_ID,callback:r=>{if(r.credential)onCredential(r.credential)},auto_select:false});
 node.replaceChildren();id.renderButton(node,{theme:"outline",size:"large",text:"signin_with",shape:"rectangular"});
}
export function disableAutoSelect(){google()?.id?.disableAutoSelect()}
export async function sheetAccess():Promise<string>{
 const oauth=google()?.oauth2;if(!oauth)throw new Error("Google sign-in not ready. Refresh and try again.");
 return new Promise((resolve,reject)=>{
  oauth.initTokenClient({client_id:CLIENT_ID,scope:"https://www.googleapis.com/auth/spreadsheets.readonly",include_granted_scopes:false,callback:r=>r.access_token?resolve(r.access_token):reject(new Error("Sheets permission was not granted. Copy and paste the registration cells instead.")),error_callback:()=>reject(new Error("Google Sheets authorization failed. Copy and paste the registration cells instead."))}).requestAccessToken({prompt:"consent"});
 });
}
async function sheets<T>(path:string,token:string):Promise<T>{
 const r=await fetch("https://sheets.googleapis.com/v4/spreadsheets/"+path,{headers:{Authorization:"Bearer "+token},cache:"no-store",referrerPolicy:"no-referrer"});
 if(!r.ok)throw new Error("Cannot read this sheet with your Google account. Confirm Drive permissions and Sheets API access, or paste the registration cells.");
 return r.json() as Promise<T>;
}
export async function sheetTabs(id:string,token:string){
 const d=await sheets<{sheets:{properties:{title:string;sheetId:number;hidden?:boolean;gridProperties:{rowCount:number;columnCount:number}}}[]}>(id+"?fields=sheets(properties(title,sheetId,hidden,gridProperties(rowCount,columnCount)))",token);
 return d.sheets.map(s=>s.properties).filter(s=>!s.hidden);
}
export async function sheetRows(id:string,tab:string,token:string,rows:number,columns:number){
 let letter="",n=Math.min(columns,52);while(n){n--;letter=String.fromCharCode(65+n%26)+letter;n=Math.floor(n/26);}const range="'"+tab.replace(/'/g,"''")+"'!A1:"+letter+Math.min(rows,1001);
 const d=await sheets<{values?:unknown[][]}>(id+"/values/"+encodeURIComponent(range)+"?valueRenderOption=FORMATTED_VALUE",token);
 return d.values||[];
}
