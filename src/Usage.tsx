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
 <p>The Hub counts page views, active time, and sign-ins by page. Daily totals exclude names, search terms, and report text. The owner can review the public IP address, Colorado time, page, and active seconds for seven days. Known network labels expire after 30 days. Addresses also help limit spam. Do Not Track and Global Privacy Control pause these counts.</p>
 <label><input type="checkbox" checked={off} onChange={e=>{try{localStorage.setItem("scc-no-stats",e.target.checked?"yes":"no");setOff(e.target.checked)}catch{setOff(true)}}}/> Pause usage counts in this browser</label></details></section>;
}

type NetworkData={
 current:string|null;label:string|null;daily:Row[];
 summary:{network:string;views:number;logins:number;seconds:number}[];
 recent:{at_time:string;ip:string|null;page:string;kind:string;seconds:number;network:string}[];
};
const mountain=new Intl.DateTimeFormat("en-US",{timeZone:"America/Denver",year:"numeric",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",second:"2-digit",timeZoneName:"short"});
function Networks({data,mark,days}:{data:NetworkData;mark:(label:string)=>void;days:number}){
 const [show,toggle]=useState(false),[filter,choose]=useState("All"),[limit,more]=useState(10);
 const entries=data.recent.filter(r=>filter==="All"||r.network===filter);
 const address=(ip:string|null)=>!ip?"Unavailable":show?ip:"Hidden";
 return <section className="net-report">
 <h2>Network Activity</h2>
 <p>{days===1?"Today":"Last 7 days"} · Mountain Time · IP addresses can be shared or change. A match identifies a network, not a person.</p>
 <div className="usage-controls"><button aria-pressed={show} onClick={()=>toggle(!show)}>{show?"Hide IP Addresses":"Show IP Addresses"}</button>
 <span>Current network · {data.label||"Unknown"} · {address(data.current)}</span></div>
 <details><summary>Label This Network</summary>
 <p>Connect to the gym’s Wi-Fi before choosing SCC. Choose My Home only on your own network. A label replaces the previous address for that location and expires after 30 days. It also applies to matching recent visits.</p>
 <div className="usage-controls">{["SCC","My Home","Clear"].map(l=><button key={l} disabled={!data.current||l===data.label||(l==="Clear"&&!data.label)} onClick={()=>{if(window.confirm(l==="Clear"?"Remove this network label?":"Label your current connection as "+l+"?"))mark(l)}}>{l==="Clear"?"Remove Label":"Mark as "+l}</button>)}</div>
 </details>
 {data.summary.map(r=><article key={r.network}><strong>{r.network}</strong><span>{r.views} views</span><span>{r.logins} sign-ins</span><span>{duration(r.seconds)} active</span></article>)}
 <h3>Recent Activity</h3>
 <div className="usage-controls">{["All","SCC","My Home","Unknown"].map(l=><button key={l} aria-pressed={filter===l} onClick={()=>{choose(l);more(10)}}>{l}</button>)}</div>
 {!entries.length&&<p>No matching visits. Earlier daily totals have no IP or time details.</p>}
 {entries.slice(0,limit).map((r,i)=><article className="visit-entry" key={i}><strong>{names[r.page]||r.page}</strong><time dateTime={r.at_time}>{mountain.format(new Date(r.at_time))}</time><span>{r.network}</span><span>{address(r.ip)}</span><span>{r.kind==="login"?"Sign-in":duration(r.seconds)+" active"}</span></article>)}
 {entries.length>limit&&<div className="usage-controls"><button onClick={()=>more(limit+20)}>Show More</button></div>}
 {data.recent.length===200&&<p>Showing the latest 200 events before filtering.</p>}
 </section>
}
export default function Usage(){
 const google=useRef<HTMLDivElement>(null),token=useRef(""),sequence=useRef(0);
 const [rows,setRows]=useState<Row[]|null>(null),[days,setDays]=useState(7),[notice,setNotice]=useState(""),[generation,reset]=useState(0);
 const [network,setNetwork]=useState<NetworkData|null>(null);
 function logout(){
  setNetwork(null);
  sequence.current++;token.current="";setRows(null);setNotice("");disableAutoSelect();reset(x=>x+1);
 }
 async function read(key:string,period:number,login=false,label?:string){
  const id=++sequence.current;setNotice("Loading totals…");
  try{
   const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},body:JSON.stringify({kind:label?"mark-network":"network-report",days:period,label}),cache:"no-store",referrerPolicy:"no-referrer"});
   if(!r.ok)throw new Error(r.status===403||r.status===401?"Use the owner’s Google account or sign in again.":"Totals unavailable. Please try again.");
   const data=await r.json();if(!Array.isArray(data?.daily)||!Array.isArray(data.recent)||!Array.isArray(data.summary))throw new Error("Invalid report.");
   if(id!==sequence.current)return;
   token.current=key;setDays(period);setRows(data.daily);setNetwork(data);setNotice("");if(login)setTesting(true);
  }catch(e){if(id===sequence.current){token.current="";setRows(null);setNetwork(null);setNotice(e instanceof Error?e.message:"Report unavailable.");}}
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
 {network&&<Networks key={days} data={network} days={days} mark={l=>void read(token.current,days,false,l)}/>}
 <h2>Pages by Views</h2>
 {!totals.size&&<p>No activity recorded for this period.</p>}
 {Array.from(totals.values()).sort((a,b)=>b.views-a.views||b.seconds-a.seconds).map(r=><article key={r.page}>
 <strong>{names[r.page]}</strong><span>{r.views} views</span><span>{r.logins} sign-ins</span><span>{duration(r.seconds)} active</span><span>{r.views?duration(r.seconds/r.views):"N/A"} per view</span></article>)}
 <p>Most pages are public. Sign-ins count successful Hub logins, including staff PINs. The admin page and testing tabs are excluded. Gmail activity is external. Time pauses in hidden or unfocused tabs and after one minute without interaction.</p>
 <p>These are browser estimates, including repeat visits. Opt-outs, network failures, and automated traffic can affect totals. Use them to guide improvements, not to evaluate staff.</p>
 </>}
 <p role="status">{notice}</p></section>;
}
