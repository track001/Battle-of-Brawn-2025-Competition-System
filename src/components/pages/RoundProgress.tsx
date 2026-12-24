import React from "react";

const local=new Intl.DateTimeFormat("en-US",{hour:"numeric",minute:"2-digit",second:"2-digit",hour12:true,timeZoneName:"short"});
export function remainingText(t:number){
 const two=(n:number)=>String(n).padStart(2,"0");
 return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(two).join(":");
}
export default function RoundProgress({now,left,duration,end}:{now:number;left:number;duration:number;end:number|null}){
 const elapsed=Math.max(0,Math.min(duration,duration-left));
 const percent=left<=0?100:Math.min(99,Math.floor(100*elapsed/Math.max(1,duration)));
 const status=left===0?"Finished":end?"Running":left===duration?"Ready":"Paused";
 return <div className="round-progress">
  <div><strong>{status}</strong><span>{percent}% complete</span></div>
  <progress aria-label="Round progress" max={Math.max(1,duration)} value={elapsed}/>
  <div><span>Local time <b>{local.format(now)}</b></span>
   {end&&left>0?<span>Ends <b>{local.format(end)}</b></span>:<span>Duration <b>{remainingText(duration)}</b></span>}
  </div>
 </div>;
}
