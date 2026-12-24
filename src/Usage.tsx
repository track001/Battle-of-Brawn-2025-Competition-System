import React,{useEffect,useRef,useState} from "react";
import {signInButton,disableAutoSelect} from "./lib/checkinApi";
import {endpoint,names,setTesting,testing} from "./lib/usage";

type Row={day:string;page:string;views:number;seconds:number;logins:number};
const duration=(s:number)=>Math.floor(s/60)+"m "+Math.floor(s%60)+"s";
export function TestingNotice(){
 const [active,show]=useState(testing);
 useEffect(()=>{
  const update=()=>show(testing());
  window.addEventListener("scc-testing",update);
  return ()=>window.removeEventListener("scc-testing",update);
 },[]);
 if(!active)return null;
 return <div className="hub-release usage-controls" style={{alignItems:"center",padding:"8px 14px",margin:"10px auto"}}>
  <strong>Testing Mode</strong><span>Visits in this tab are excluded from usage totals.</span>
  <button type="button" onClick={()=>{setTesting(false);window.location.reload()}}>End Testing</button>
 </div>;
}
export function Privacy(){
 const [off,setOff]=useState(()=>{try{return localStorage.getItem("scc-no-stats")==="yes"}catch{return true}});
 return <section className="usage-privacy"><a href="#admin">Admin &amp; Dev</a>
 <details><summary>Usage &amp; Privacy</summary>
 <p>The Hub counts page views, active time, and sign-ins by page. Daily totals exclude names, search terms, and report text. The service processes network addresses to limit spam. Do Not Track and Global Privacy Control pause these counts.</p>
 <label><input type="checkbox" checked={off} onChange={e=>{try{localStorage.setItem("scc-no-stats",e.target.checked?"yes":"no");setOff(e.target.checked)}catch{setOff(true)}}}/> Pause usage counts in this browser</label></details></section>;
}

export default function Usage(){
 const google=useRef<HTMLDivElement>(null),token=useRef(""),sequence=useRef(0);
 const [rows,setRows]=useState<Row[]|null>(null),[days,setDays]=useState(7),[notice,setNotice]=useState(""),[generation,reset]=useState(0);
 function logout(){
  sequence.current++;token.current="";setRows(null);setNotice("");disableAutoSelect();reset(x=>x+1);
 }
 async function read(key:string,period:number,login=false){
  const id=++sequence.current;setNotice("Loading totals…");
  try{
   const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},body:JSON.stringify({kind:"report",days:period}),cache:"no-store",referrerPolicy:"no-referrer"});
   if(!r.ok)throw new Error(r.status===403||r.status===401?"Use the owner’s Google account or sign in again.":"Totals unavailable. Please try again.");
   const data=await r.json();if(!Array.isArray(data))throw new Error("Invalid report.");
   if(id!==sequence.current)return;
   token.current=key;setDays(period);setRows(data);setNotice("");if(login)setTesting(true);
  }catch(e){if(id===sequence.current){token.current="";setRows(null);setNotice(e instanceof Error?e.message:"Report unavailable.");}}
 }
 const locked=rows===null;
 useEffect(()=>{
  let live=true;
  if(locked&&google.current)void signInButton(google.current,key=>{if(live)void read(key,7,true)}).catch(()=>{if(live)setNotice("Google sign-in unavailable. Refresh to try again.")});
  return ()=>{live=false;sequence.current++};
 },[locked,generation]);
 useEffect(()=>{
  if(locked)return;
  const id=setTimeout(logout,300000);
  window.addEventListener("pagehide",logout);
  return ()=>{clearTimeout(id);window.removeEventListener("pagehide",logout)};
 },[locked]);
 const totals=new Map<string,Row>();
 let views=0,logins=0,seconds=0;
 (rows||[]).forEach(r=>{
  const v=totals.get(r.page)||{...r,views:0,seconds:0,logins:0};
  v.views+=r.views;v.seconds+=r.seconds;v.logins+=r.logins;totals.set(r.page,v);
  views+=r.views;logins+=r.logins;seconds+=r.seconds;
 });
 return <section className="directory usage-report">
 <h1>Admin &amp; Dev</h1>
 {locked?<><p>Sign in with Ti’s Google account to see Hub usage.</p><div ref={google}/></>:<>
 <div className="usage-controls">{[1,7,30].map(n=><button key={n} type="button" aria-pressed={days===n} onClick={()=>void read(token.current,n)}>{n===1?"Today":n+" Days"}</button>)}
 <button onClick={()=>void read(token.current,days)}>Refresh</button><button onClick={logout}>Lock</button></div>
 <p><a href="?testing=1#home" target="_blank" rel="noopener noreferrer">Open a Testing Tab</a> to try staff pages without adding visits. Close the tab when finished.</p>
 <p>Through today in Mountain Time. This report locks after five minutes. Lock it before leaving a shared computer.</p>
 <div className="usage-totals"><span>Page Views<b>{views}</b></span><span>Sign-Ins<b>{logins}</b></span><span>Active Time<b>{duration(seconds)}</b></span></div>
 <h2>Pages by Views</h2>
 {!totals.size&&<p>No activity recorded for this period.</p>}
 {Array.from(totals.values()).sort((a,b)=>b.views-a.views||b.seconds-a.seconds).map(r=><article key={r.page}>
 <strong>{names[r.page]}</strong><span>{r.views} views</span><span>{r.logins} sign-ins</span><span>{duration(r.seconds)} active</span><span>{r.views?duration(r.seconds/r.views):"N/A"} per view</span></article>)}
 <p>Most pages are public. Sign-ins count successful Hub logins, including staff PINs. The admin page and testing tabs are excluded. Gmail activity is external. Time pauses in hidden or unfocused tabs and after one minute without interaction.</p>
 <p>These are browser estimates, including repeat visits. Opt-outs, network failures, and automated traffic can affect totals. Use them to guide improvements, not to evaluate staff.</p>
 </>}
 <p role="status">{notice}</p></section>;
}
