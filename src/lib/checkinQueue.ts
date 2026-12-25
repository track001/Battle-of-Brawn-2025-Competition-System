import {useEffect,useRef,useState} from "react";
import {checkinRequest} from "./checkinApi";
import {Row,eligibleToCheckIn} from "./checkinLogic";

// Store only the operation. Never persist the roster, identity token, or competitor names.
type Ticket={arrivalOnly?:boolean;key:string;owner:string;event:string;id:string;revision:number;at:number;size:string;shirt:boolean;band:boolean;eligibility:Row["shirt_eligibility"]};
async function account(token:string){
 const sub=JSON.parse(atob(token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).sub;
 if(!sub||typeof sub!=="string")throw Error("Sign in again.");
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(sub));
 return Array.from(new Uint8Array(bytes)).join(".");
}
function storage(owner:string,add?:Ticket,remove?:Ticket){
 return new Promise<Ticket[]>((resolve,reject)=>{
  const req=indexedDB.open("scc-arrivals-v1",1);
  req.onupgradeneeded=()=>req.result.createObjectStore("pending",{keyPath:"key"}).createIndex("owner","owner");
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result;
   try{
    const tx=db.transaction("pending",add||remove?"readwrite":"readonly");
    const table=tx.objectStore("pending");
    if(add)table.add(add);
    if(remove){
     const read=table.get(remove.key);
     read.onsuccess=()=>{if(read.result?.at===remove.at)table.delete(remove.key)};
    }
    tx.onabort=()=>{db.close();reject(tx.error)};
    tx.oncomplete=()=>{db.close();resolve(all.result.filter((x:Ticket)=>!remove||x.key!==remove.key||x.at!==remove.at))};
    const all=table.index("owner").getAll(owner);
   }catch(e){db.close();reject(e)}
  };
 });
}
export function useCheckinQueue(token:string,receive:(r:Row)=>void){
 const [tickets,setTickets]=useState<Ticket[]>([]),[issue,setIssue]=useState(""),[review,setReview]=useState<string[]>([]);
 const [ready,setReady]=useState(false);
 const notify=useRef(receive);notify.current=receive;
 const retry=useRef(()=>{});
 useEffect(()=>{
  let active=true,running=false;
  async function sync(){
   if(!active||running)return;
   running=true;
   try{
    const owner=await account(token);
    const pending=await storage(owner);
    if(!active)return;
    setReady(true);setTickets(pending);
    if(!pending.length){setIssue("");setReview([]);return}
    if(!navigator.onLine)return;
    const conflicts:string[]=[];
    const rosters=new Map<string,Row[]>();
    for(const t of pending){
     if(!active||!navigator.onLine)return;
     if(!rosters.has(t.event)){
      const x=await checkinRequest<{rows:Row[]}>(token,{action:"roster",event:t.event});
      rosters.set(t.event,x.rows);
     }
     const r=rosters.get(t.event)?.find(v=>v.id===t.id);
     if(!active)return;
     if(r)notify.current(r);
     if(t.arrivalOnly){
      if(!r||r.event_id!==t.event||Date.now()-t.at>86400000||(!r.arrived_at&&!r.checked_in_at&&r.revision!==t.revision)){conflicts.push(t.key);continue}
      if(!r.arrived_at&&!r.checked_in_at){
       const result=await checkinRequest<{row:Row}>(token,{action:"arrive",event:t.event,id:t.id,revision:t.revision});
       if(!result.row.arrived_at&&!result.row.checked_in_at)throw Error("Arrival unconfirmed");
       if(active)notify.current(result.row);
      }
     }else if(!r||r.event_id!==t.event||r.revision!==t.revision||r.checked_in_at||!eligibleToCheckIn(r)||Date.now()-t.at>86400000){
      if(!r?.checked_in_at||r.shirt_received!==t.shirt||r.wristband!==t.band||r.shirt_size!==t.size||r.shirt_eligibility!==t.eligibility){
       conflicts.push(t.key);continue;
      }
     }else{
      const row={...r,shirt_size:t.size,shirt_eligibility:t.eligibility,shirt_received:t.shirt,wristband:t.band,checked_in:true};
      let result:{row:Row};
      try{result=await checkinRequest<{row:Row}>(token,{action:"save",event:t.event,row})}
      catch(e){
       if(e instanceof Error&&/another staff member|competitor not found/i.test(e.message)){conflicts.push(t.key);continue}
       throw e;
      }
      if(!result.row?.checked_in_at||result.row.id!==t.id)throw Error("Save unconfirmed");
      if(active)notify.current(result.row);
     }
     const left=await storage(owner,undefined,t);
     if(active)setTickets(left);
    }
    if(active){setReview(conflicts);setIssue("")}
   }catch(e){if(active)setIssue(e instanceof Error&&/sign in|expired|unauthorized/i.test(e.message)?"Sign in again with the same Google account to resume sync.":"Sync unavailable. Check the connection and browser storage. Pending items retry automatically.")}
   finally{running=false}
  }
  const resume=()=>void sync();
  retry.current=resume;resume();
  const timer=window.setInterval(resume,15000);
  window.addEventListener("online",resume);
  window.addEventListener("focus",resume);
  return ()=>{active=false;clearInterval(timer);window.removeEventListener("online",resume);window.removeEventListener("focus",resume)};
 },[token]);
 async function enqueue(row:Row,base:Row,arrivalOnly=false){
  if((!arrivalOnly&&!eligibleToCheckIn(base))||base.checked_in_at||(["desk_status","desk_note","name","round","division","gender","session","ascl","age_group","registered_on","waiver"] as const).some(k=>row[k]!==base[k]))throw Error("Save registration or waiver edits online first. This check-in was not queued.");
  const owner=await account(token);
  try{
   const ticket={arrivalOnly,owner,event:row.event_id,id:row.id,revision:row.revision,key:owner+"/"+row.event_id+"/"+row.id,at:Date.now(),shirt:row.shirt_received,band:row.wristband,size:row.shirt_size,eligibility:row.shirt_eligibility};
   setTickets(await storage(owner,ticket));retry.current();
  }catch{throw Error("Could not queue this check-in. Check for a pending entry or blocked browser storage before issuing items.")}
 }
 async function dismiss(t:Ticket){
  if(!review.includes(t.key)||!window.confirm("Remove this pending copy? The server record will stay unchanged. Reconcile the handouts at the desk."))return;
  try{setTickets(await storage(t.owner,undefined,t))}catch{setIssue("Could not remove pending entry. Retry.")}
 }
 return {ready,tickets,issue,review,retry:()=>retry.current(),enqueue,dismiss};
}
