export const PRESETS = {
  redpoint:{label:"Traditional Redpoint",description:"Complete any assigned boulders during the round. Add the highest-valued completed climbs (usually five). Local events can use attempts as a tie-break; specify the event rule before climbing.",link:"https://usaclimbing.org/wp-content/uploads/2026/02/USA_Climbing_Rulebook_2025-2026.20260209.pdf#page=84"},
  modified:{label:"USAC Modified Redpoint",description:"Competitors attempt category-assigned boulders, usually with a limit on attempts. Top = 25, zone = 10, and optional low zone = 5. Deduct 0.1 for each prior unsuccessful attempt to that achievement; sum all assigned boulders. Select one or two zones per event.",link:"https://usaclimbing.org/wp-content/uploads/2026/02/USA_Climbing_Rulebook_2025-2026.20260209.pdf#page=81"},
  ifsc2018:{label:"2018 IFSC Boulder",description:"Rank by most tops, then most zones, then fewest attempts to tops, then fewest attempts to zones. A top earns the zone even if the marked hold was skipped. Apply previous-round countback where required.",link:"https://itsrcowebs.com/Files/archives/article/100015/aebb36ce99ec4bc0994012c5d23834a3_IFSC-Rules_2018_V1.5.pdf#page=46"},
  ifsc2025:{label:"2025 IFSC Boulder",description:"Each boulder earns up to 25 points for a top or 10 for a zone. Subtract 0.1 per earlier unsuccessful attempt to the achievement. The best nonnegative result per boulder counts; sum all boulders. Apply applicable countback separately.",link:"https://www.worldclimbing.com/news/new-rule-changes-take-effect-for-ifsc-world-cup-series-2025"}
} as const;
export type Preset=keyof typeof PRESETS;
export const DEFAULT_MASTERS_AGE=40;
export const parseMastersAge=(input:string):number|null=>/^\d{2}$/.test(input)&&Number(input)>=40&&Number(input)<=80?Number(input):null;
export const brawnCategories=(mastersAge=DEFAULT_MASTERS_AGE)=>[
 ...["Recreational","Intermediate","Advanced","Open"].flatMap(division=>[division+" Women",division+" Men"]),
 "Master's ("+mastersAge+"+) Combined",
 "Youth 9 & Under (Combined)",
 "Youth 10–14 Girls",
 "Youth 10–14 Boys"
];
export const brawnCategoriesText=(age=DEFAULT_MASTERS_AGE)=>brawnCategories(age).join(", ");
export type RoundType="citizens"|"open-qualifiers"|"open-finals"|"youth"|"youth-mock"|"custom";
export const ROUND_TYPES:Record<RoundType,string>={citizens:"Citizens","open-qualifiers":"Open Qualifiers","open-finals":"Open Finals",youth:"Youth","youth-mock":"Youth Mock",custom:"Custom / Write In"};
export const roundTypeFor=(c:{round:string;roundType?:RoundType}):RoundType=>c.roundType&&c.roundType in ROUND_TYPES?c.roundType:(Object.keys(ROUND_TYPES) as RoundType[]).find(t=>ROUND_TYPES[t].toLowerCase()===c.round.toLowerCase())||"custom";
export const roundAttemptDefault=(r:RoundType)=>r.startsWith("open-")?8:10;
export function attemptLimit(c:CardConfig){return Number.isInteger(c.attemptLimit)&&c.attemptLimit!>=1&&c.attemptLimit!<=20?c.attemptLimit!:roundAttemptDefault(roundTypeFor(c));}
export type CardConfig={roundType?:RoundType;attemptLimit?:number;categoryMode?:"brawn"|"open"|"custom";mastersAge?:number;showBib?:boolean;title:string;round:string;date:string;format:Preset;count:number;counted:number;valueMode:"progressive"|"even";base:number;step:number;twoZones:boolean;tieAttempts:boolean;categories:string;minutes:number;url:string;rules:string};
export const initialCard:CardConfig={title:"SCC Competition",roundType:"citizens",attemptLimit:10,round:"Citizens",date:"",format:"redpoint",count:30,counted:5,valueMode:"progressive",base:100,step:100,twoZones:true,tieAttempts:true,categoryMode:"brawn",showBib:false,mastersAge:DEFAULT_MASTERS_AGE,categories:brawnCategoriesText(),minutes:180,url:"",rules:"Record the attempt number on which you reach each scoring hold. Leave unearned achievements blank. Have the designated judge or witness initial the row. Return the paper scorecard to staff after submitting, if required."};
export const OPEN_CATEGORIES="Open Women, Open Men";
export const openQualifierDefaults=():Partial<CardConfig>=>({format:"modified",roundType:"open-qualifiers",attemptLimit:8,round:"Open Qualifiers",count:8,counted:8,minutes:120,twoZones:true,categoryMode:"open",categories:OPEN_CATEGORIES});
export function roundDefaults(t:RoundType,c:CardConfig):Partial<CardConfig>{
 const shared={roundType:t,round:t==="custom"?"Custom Round":ROUND_TYPES[t],attemptLimit:roundAttemptDefault(t)};
 if(t==="open-qualifiers")return {...openQualifierDefaults(),...shared};
 if(t==="open-finals")return {...shared,format:"ifsc2025",count:4,counted:4,minutes:4,categoryMode:"open",categories:OPEN_CATEGORIES,twoZones:false};
 if(t==="citizens")return {...shared,format:"redpoint",count:30,counted:5,minutes:180,categoryMode:"brawn",categories:brawnCategoriesText(c.mastersAge??40)};
 if(t==="youth"||t==="youth-mock")return {...shared,categoryMode:"custom",categories:"Youth 9 & Under (Combined), Youth 10–14 Girls, Youth 10–14 Boys"};
 return {...shared,categoryMode:"custom"};
}
export function paperScoringRules(c:CardConfig):string[]{
 return ["Maximum "+attemptLimit(c)+" attempts per boulder.",...formatRules(c)];
}
function formatRules(c:CardConfig):string[]{
 if(c.format==="redpoint")return ["Climb any assigned boulders in the round. Record the attempt on which you complete each boulder.","Your best "+Math.min(c.count,c.counted)+" completed boulders count toward your total.",c.tieAttempts?"Fewer attempts on those counted tops break ties.":"Equal point totals share a rank."];
 if(c.format==="modified"||c.format==="ifsc2025")return ["Top: 25 points. Zone: 10 points."+(c.format==="modified"&&c.twoZones?" Low Zone: 5 points.":""),"Record the attempt number for every scoring hold reached. Subtract 0.1 points for each previous unsuccessful attempt to that achievement.","Only the best scoring achievement on each boulder counts. Add the scores from all assigned boulders."];
 return ["The climber with the most tops ranks first, followed by the most zones.","If still tied, fewer attempts to tops, then fewer attempts to zones, determine rank.","Record the attempt number for each scoring hold. A top earns the zone."];
}
export const paperText=(value:string)=>value.replace(/\s*—\s*/g,"; ");
export type Result={top:number;zone:number;low:number};
export type Athlete={id:string;name:string;category:string;priorRank:number;results:Result[];started:boolean};
export type Clock={duration:number;remaining:number;end:number|null;phase:string};
export type Session={version:1;config:CardConfig;athletes:Athlete[];clock:Clock;mode:"both"|"scores"|"clock";division:string;showQR:boolean;updated:number};
export const SESSION_KEY="scc.live.boulder.v1";
export const CARD_KEY="scc.scorecard.v1";
export const blank=():Result=>({top:0,zone:0,low:0});
export const newSession=(config:CardConfig=initialCard):Session=>({version:1,config:{...config,roundType:roundTypeFor(config),attemptLimit:attemptLimit(config)},athletes:[],clock:{duration:config.minutes*60,remaining:config.minutes*60,end:null,phase:"Climb"},mode:"both",division:"All categories",showQR:false,updated:Date.now()});
export const boulderValue=(c:CardConfig,i:number)=>c.base+(c.valueMode==="progressive"?i*c.step:0);
const categoryList=(c:CardConfig)=>Array.from(new Set(c.categories.split(/[,\n]+/).map(v=>v.trim()).filter(Boolean)));
export const categories=(c:CardConfig)=>categoryList(c).slice(0,30);
export const categoryError=(c:CardConfig)=>!categoryList(c).length?"Enter at least one award division.":categoryList(c).length>30?"Use 30 or fewer award divisions.":"";
export const numberWithin=(v:number,min:number,max:number)=>Number.isFinite(v)?Math.max(min,Math.min(max,Math.floor(v))):min;
export const nextResult=(r:Result,key:keyof Result,n:number,format:Preset):Result=>{
  const a={...r,[key]:numberWithin(n,0,200)};
  if(format==="ifsc2018" && a.top>0 && (!a.zone||a.zone>a.top)) a.zone=a.top;
  // Keep the recorded earlier zone/low-zone attempts if the athlete reaches the top.
  return a;
};
export function pointsTenths(r:Result,format:Preset,twoZones:boolean):number {
  const p=(a:number,value:number)=>a>0?Math.max(0,value-(a-1)):0;
  return Math.max(p(r.top,250),p(r.zone,100),format==="modified"&&twoZones?p(r.low,50):0);
}
export function score(c:CardConfig,a:Athlete){
 const rows=Array.from({length:c.count},(_,i)=>a.results[i]||blank());
 const completed=rows.map((r,i)=>({r,i,points:boulderValue(c,i)})).filter(x=>x.r.top>0).sort((a,b)=>b.points-a.points||a.r.top-b.r.top);
 const selected=completed.slice(0,Math.min(c.count,c.counted));
 const tops=rows.filter(r=>r.top>0).length;
 const zoneAttempts=rows.map(r=>c.format==="ifsc2018"&&r.top>0?Math.min(r.zone||r.top,r.top):r.zone);
 const zones=zoneAttempts.filter(Boolean).length;
 const topAttempts=rows.reduce((a,r)=>a+r.top,0);
 const zoneTotal=zoneAttempts.reduce((a,r)=>a+r,0);
 const redAttempts=selected.reduce((a,r)=>a+r.r.top,0);
 const redTotal=selected.reduce((a,r)=>a+r.points,0);
 const pts=rows.reduce((a,r)=>a+pointsTenths(r,c.format,c.twoZones),0);
 const key=c.format==="redpoint"?[redTotal,...(c.tieAttempts?[-redAttempts]:[])]:c.format==="ifsc2018"?[tops,zones,-topAttempts,-zoneTotal]:[pts];
 const display=c.format==="redpoint"?redTotal.toLocaleString("en-US")+" pts":c.format==="ifsc2018"?tops+"T / "+zones+"Z · "+topAttempts+" / "+zoneTotal+" attempts":(pts/10).toFixed(1)+" pts";
 return {key,display,tops,zones,topAttempts,zoneTotal,redAttempts,redTotal,pts,selected};
}
export function rank(c:CardConfig,athletes:Athlete[]){
 const rows=athletes.map(a=>({a,...score(c,a)}));
 const cmp=(a:typeof rows[number],b:typeof rows[number])=>{
  if(a.a.started!==b.a.started)return a.a.started?-1:1;
  for(let i=0;i<a.key.length;i++)if(a.key[i]!==b.key[i])return b.key[i]-a.key[i];
  // Countback is applied only when both ranks have been verified and entered.
  if(c.format!=="redpoint"&&a.a.priorRank>0&&b.a.priorRank>0&&a.a.priorRank!==b.a.priorRank)return a.a.priorRank-b.a.priorRank;
  return 0;
 };
 // Sort using a consistent countback policy for an entire division; if any
 // started climber lacks a prior rank, leave all remaining score ties shared.
 const result:Array<typeof rows[number]&{rank:number|null}>=[];
 for(const category of Array.from(new Set(rows.map(r=>r.a.category)))){
  const group=rows.filter(r=>r.a.category===category);
  const countback=group.filter(r=>r.a.started).every(r=>r.a.priorRank>0);
  const compare=(a:typeof rows[number],b:typeof rows[number])=>{if(!countback&&c.format!=="redpoint"){if(a.a.started!==b.a.started)return a.a.started?-1:1;for(let i=0;i<a.key.length;i++)if(a.key[i]!==b.key[i])return b.key[i]-a.key[i];return 0;}return cmp(a,b)};
  group.sort((a,b)=>compare(a,b)||a.a.name.localeCompare(b.a.name));
  let place=0;group.forEach((v,i)=>{if(i===0||compare(v,group[i-1]))place=i+1;result.push({...v,rank:v.a.started?place:null})});
 }return result;
}
export function seconds(clock:Clock,now=Date.now()){return clock.end===null?clock.remaining:Math.max(0,Math.ceil((clock.end-now)/1000))}
export function durationLabel(minutes:number){const m=Math.max(0,Math.floor(minutes||0));const h=Math.floor(m/60),rest=m%60;return m+" min"+(h?" ("+h+" "+(h===1?"hour":"hours")+(rest?" "+rest+" min":"")+")": "");}
export const clockText=(s:number)=>String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");
export function safeUrl(raw:string):string {try{const u=new URL(raw.trim());return u.protocol==="https:"&&!u.username&&!u.password&&u.href.length<=700?u.href:""}catch{return ""}}
export function readCard():CardConfig {
 try{
  const c=JSON.parse(localStorage.getItem(CARD_KEY)||"null");
  if(!c||!(c.format in PRESETS))return {...initialCard};
  const brawn=c.categoryMode==="brawn" || (!c.categoryMode&&c.categories==="Recreational, Intermediate, Advanced, Open");
  const mastersAge=parseMastersAge(String(c.mastersAge??DEFAULT_MASTERS_AGE))??DEFAULT_MASTERS_AGE;
  return {...initialCard,...c,roundType:roundTypeFor(c),attemptLimit:attemptLimit(c),showBib:c.showBib===true,categoryMode:brawn?"brawn":c.categoryMode==="open"?"open":"custom",mastersAge,categories:brawn?brawnCategoriesText(mastersAge):c.categoryMode==="open"?OPEN_CATEGORIES:c.categories};
 }catch{return {...initialCard}}
}
export function readSession():Session|null{try{const raw=JSON.parse(localStorage.getItem(SESSION_KEY)||"null");if(!raw||raw.version!==1||!raw.config||!(raw.config.format in PRESETS)||!Array.isArray(raw.athletes)||!raw.clock)return null;return raw as Session;}catch{return null}}
export function csvResults(s:Session){const rows=rank(s.config,s.athletes);const escape=(v:unknown)=>{let t=String(v??"");if(/^[=+@-]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"'};const header=["Category","Rank","Display name","Score","Tops","Zones","Attempts to tops","Attempts to zones","Previous rank",...Array.from({length:s.config.count},(_,i)=>"B"+(i+1)+" top/zone/low attempts")];return [header,...rows.map(r=>[r.a.category,r.rank??"Not started",r.a.name,r.display,r.tops,r.zones,r.topAttempts,r.zoneTotal,r.a.priorRank||"",...Array.from({length:s.config.count},(_,i)=>{const v=r.a.results[i]||blank();return [v.top,v.zone,v.low].join("/")})])].map(row=>row.map(escape).join(",")).join("\r\n")}
