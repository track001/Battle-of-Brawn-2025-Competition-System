import {useEffect} from "react";
export const names:Record<string,string>={
  "home": "Home",
  "desk": "Front Desk",
  "share": "Share Links & Messages",
  "staff": "Staff Guide",
  "community": "Community",
  "drawer": "Drawer Count",
  "mysql": "RGP Connection",
  "onboarding": "Onboarding",
  "competition": "Event Tools",
  "brawn2025": "2025 Archive",
  "brawn2026": "2026 Results",
  "competition-builder": "Competition Builder",
  "scorecard": "Scorecards",
  "scoring-desk": "Scoring Desk",
  "event-links": "Staff Links",
  "check-in": "Check-In",
  "friday-team": "Friday Team",
  "routesetting": "Routesetting",
  "timer": "Finals Timer",
  "finals": "Finals Projector",
  "raffle": "Raffle",
  "judge": "Judge",
  "event-timer": "Timer Operator",
  "tv": "Public Display",
  "admin": "Admin & Dev"
};
export const endpoint="https://ekdxtuiwkqczuneyqjdc.supabase.co/functions/v1/scc-usage";
// This flag only stops analytics. It never grants dashboard access.
const testKey="scc-test-tab";
let paused=false;
export function setTesting(value:boolean){
 paused=value;
 try{
  if(value)sessionStorage.setItem(testKey,"1");
  else sessionStorage.removeItem(testKey);
 }catch{/* In-memory exclusion still works without browser storage. */}
 window.dispatchEvent(new Event("scc-testing"));
}
export function testing(){return paused}
try{paused=sessionStorage.getItem(testKey)==="1"}catch{/* Storage disabled. */}
const launch=new URL(window.location.href);
if(launch.searchParams.get("testing")==="1"){
 setTesting(true);
 launch.searchParams.delete("testing");
 window.history.replaceState(window.history.state,"",launch.toString());
}
function pageId(){try{return (crypto as Crypto & {randomUUID:()=>string}).randomUUID()}catch{return undefined}}
function count(page:string,kind:string,seconds=0,visit?:string){
 if(paused||page==="admin")return;
 if(!Object.prototype.hasOwnProperty.call(names,page)||navigator.doNotTrack==="1"||(navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl)return;
 try{if(localStorage.getItem("scc-no-stats")==="yes")return}catch{return}
 void fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({page,kind,seconds,visit}),keepalive:true,credentials:"omit",referrerPolicy:"no-referrer"}).catch(()=>{});
}
export function signedIn(page:string){count(page,"login",0,pageId())}
export function useUsage(route:string,section:string){
 const page=route==="desk"&&section==="share"?"share":route;
 useEffect(()=>{
  if(!Object.prototype.hasOwnProperty.call(names,page))return;
  const visit=pageId();
  let last=performance.now(),activity=last,ms=0,viewed=false;
  let active=document.visibilityState==="visible"&&document.hasFocus();
  function tick(flush=false){
   const now=performance.now();
   if(active&&viewed)ms+=Math.max(0,Math.min(now,activity+60000)-last);
   last=now;
   if(ms>=30000||flush){
    const seconds=Math.min(60,Math.floor(ms/1000));
    if(seconds)count(page,"time",seconds,visit);
    ms%=1000;
   }
  }
  function touch(){tick();activity=performance.now()}
  function focus(){
   tick(true);active=document.visibilityState==="visible"&&document.hasFocus();
   if(active){activity=performance.now();if(!viewed){viewed=true;count(page,"view",0,visit)}}
  }
  const events=["pointerdown","keydown","scroll","touchstart","pointermove"];
  events.forEach(e=>window.addEventListener(e,touch,{passive:true}));
  const transitions=["focus","blur","pageshow","visibilitychange"];
  transitions.forEach(e=>window.addEventListener(e,focus));
  function hide(){tick(true);active=false}
  window.addEventListener("pagehide",hide);
  const first=window.setTimeout(focus,0),timer=window.setInterval(()=>tick(),5000);
  return ()=>{clearTimeout(first);clearInterval(timer);hide();events.forEach(e=>window.removeEventListener(e,touch));transitions.forEach(e=>window.removeEventListener(e,focus));window.removeEventListener("pagehide",hide)};
 },[page]);
}
