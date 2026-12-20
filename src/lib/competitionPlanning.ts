export const STORAGE_KEY = "scc.competition.planning.v1";
export const formats = ["Traditional redpoint", "Modified redpoint", "Tops and zones", "Points-based boulder", "Custom", "USAC Modified Redpoint", "2018 IFSC Boulder", "2025 IFSC Boulder"] as const;
export const stages = ["Planned", "Holds selected", "Set", "Forerunning", "Needs changes", "Ready"] as const;
export const eventStates = ["Draft", "Planning", "Ready", "Completed", "Archived"] as const;
export type Format = typeof formats[number];
export type Stage = typeof stages[number];
export type EventState = typeof eventStates[number];
export interface Round {
  id: string; name: string; format: Format; boulders: number; counted: number; minutes: number;
  divisions: string; date: string; time: string; tieBreak: string; rules: string;
}
export interface Boulder {
  id: string; roundId: string; number: string; wall: string; color: string; grade: string; style: string;
  setter: string; holds: string; date: string; status: Stage; points: number; notes: string;
}
export interface SettingSession {
  id: string; date: string; start: string; end: string; setters: string; task: string;
}
export interface Competition {
  id: string; title: string; gym: string; start: string; end: string; status: EventState;
  divisions: string; notes: string; rounds: Round[]; boulders: Boulder[]; sessions: SettingSession[];
}
export interface Workspace { version: 1; selectedId: string; competitions: Competition[] }
export const emptyWorkspace = (): Workspace => ({version:1, selectedId:"", competitions:[]});
export const id = () => Array.from(window.crypto.getRandomValues(new Uint8Array(12))).map(v => v.toString(16).padStart(2,"0")).join("");
export const newRound = (name = "Qualifiers", format: Format = "Traditional redpoint"): Round => ({
  id:id(), name, format, boulders:format==="Traditional redpoint"?30:format.toLowerCase().includes("modified")?8:4, counted:format==="Traditional redpoint"?5:format.toLowerCase().includes("modified")?8:4,
  minutes:format==="Traditional redpoint"?180:format.toLowerCase().includes("modified")?120:4, divisions:"", date:"", time:"", tieBreak:"Confirm with competition lead", rules:""
});
export const newBoulder = (roundId:string, number:string):Boulder => ({
  id:id(),roundId,number,wall:"",color:"",grade:"",style:"",setter:"",holds:"",date:"",status:"Planned",points:0,notes:""
});
export const newSession = ():SettingSession => ({id:id(),date:"",start:"",end:"",setters:"",task:""});
export const newCompetition = (title:string,gym:string,start:string,end:string,template:boolean):Competition => ({
  id:id(), title, gym, start, end, status:"Draft", divisions:"", notes:"",
  rounds:template?[newRound("Citizens qualifiers"),newRound("Open finals","Tops and zones")]:[], boulders:[], sessions:[]
});
export function generateBoulders(plan:Competition,round:Round):Boulder[] {
  const rows=plan.boulders.filter(b=>b.roundId===round.id);
  const used=new Set(rows.map(b=>b.number.trim().toLowerCase()));
  let n=1;
  const additional:Boulder[]=[];
  while(rows.length+additional.length<round.boulders){
    while(used.has(String(n))) n++;
    additional.push(newBoulder(round.id,String(n))); used.add(String(n)); n++;
  }
  return additional;
}
const record = (v:unknown):Record<string,unknown> => {
  if(!v || typeof v!=="object" || Array.isArray(v)) throw Error("Invalid object in the backup.");
  return v as Record<string,unknown>;
};
const string = (v:unknown,label:string,max=500) => {
  if(typeof v!=="string"||v.length>max) throw Error("Invalid "+label+".");
  return v;
};
const required = (v:unknown,label:string,max=120) => {
  const s=string(v,label,max); if(!s.trim()) throw Error(label+" is required."); return s;
};
const isoDate = (v:unknown) => {
  const s=string(v,"date",10);
  if(s&&(!/^\d{4}-\d{2}-\d{2}$/.test(s)||Number.isNaN(Date.parse(s))||new Date(s+"T00:00:00Z").toISOString().slice(0,10)!==s)) throw Error("Invalid date.");
  return s;
};
const clock = (v:unknown) => {
  const s=string(v,"time",5); if(s&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error("Invalid time."); return s;
};
const integer = (v:unknown,label:string,min:number,max:number) => {
  if(typeof v!=="number"||!Number.isInteger(v)||v<min||v>max)throw Error("Invalid "+label+".");return v;
};
const choice = <T extends string>(v:unknown, values:readonly T[], label:string):T => {
  if(typeof v!=="string"||!(values as readonly string[]).includes(v))throw Error("Invalid "+label+".");return v as T;
};
const array = (v:unknown,max:number):unknown[] => {
  if(!Array.isArray(v)||v.length>max)throw Error("Invalid list or backup exceeds the size limit.");return v;
};
function unique<T>(rows:T[],key:(r:T)=>string,label:string) {
  const keys=rows.map(key);if(new Set(keys).size!==keys.length)throw Error("Duplicate "+label+".");
}
export function validateWorkspace(value:unknown):Workspace {
  const root=record(value);
  if(root.version!==1)throw Error("Unsupported backup version.");
  const competitions=array(root.competitions,100).map(raw=>{
    const p=record(raw);
    const rounds=array(p.rounds,50).map(rawRound=>{
      const r=record(rawRound);
      const boulders=integer(r.boulders,"boulder count",1,200);
      return {id:required(r.id,"round ID",80),name:required(r.name,"round name"),format:choice(r.format,formats,"format"),
        boulders,counted:integer(r.counted,"counted boulders",1,boulders),minutes:integer(r.minutes,"time limit",1,1440),
        divisions:string(r.divisions,"divisions"),date:isoDate(r.date),time:clock(r.time),tieBreak:string(r.tieBreak,"tie-break"),rules:string(r.rules,"rules",2000)};
    });
    unique(rounds,r=>r.id,"round ID");
    unique(rounds,r=>r.name.trim().toLowerCase(),"round name");
    const roundIds=new Set(rounds.map(r=>r.id));
    const boulders=array(p.boulders,1000).map(rawBoulder=>{
      const b=record(rawBoulder);const roundId=required(b.roundId,"round ID",80);
      if(!roundIds.has(roundId))throw Error("A boulder refers to a missing round.");
      return {id:required(b.id,"boulder ID",80),roundId,number:required(b.number,"boulder number",32),wall:string(b.wall,"wall",120),
      color:string(b.color,"color",80),grade:string(b.grade,"grade",80),style:string(b.style,"style",120),setter:string(b.setter,"setter",120),
      holds:string(b.holds,"holds"),date:isoDate(b.date),status:choice(b.status,stages,"setting status"),points:integer(b.points,"points",0,100000),notes:string(b.notes,"notes",1000)};
    });
    unique(boulders,b=>b.id,"boulder ID");unique(boulders,b=>b.roundId+"|"+b.number.trim().toLowerCase(),"boulder number within a round");
    const sessions=array(p.sessions,200).map(rawSession=>{
      const s=record(rawSession);const start=clock(s.start),end=clock(s.end);
      if(start&&end&&end<start)throw Error("Setting session ends before it starts.");
      return {id:required(s.id,"session ID",80),date:isoDate(s.date),start,end,setters:string(s.setters,"setters"),task:string(s.task,"session task",1000)};
    });
    unique(sessions,s=>s.id,"session ID");
    const start=isoDate(p.start),end=isoDate(p.end);
    if(start&&end&&end<start)throw Error("Competition ends before it starts.");
    return {id:required(p.id,"competition ID",80),title:required(p.title,"competition name"),gym:string(p.gym,"gym",120),start,end,
      status:choice(p.status,eventStates,"event status"),divisions:string(p.divisions,"divisions"),notes:string(p.notes,"competition notes",2000),
      rounds,boulders,sessions};
  });
  unique(competitions,p=>p.id,"competition ID");
  const selectedId=string(root.selectedId,"selected competition",80);
  return {version:1,selectedId:competitions.some(p=>p.id===selectedId)?selectedId:competitions[0]?.id||"",competitions};
}
export function loadWorkspace():{workspace:Workspace;error:string} {
  try{const raw=localStorage.getItem(STORAGE_KEY);return {workspace:raw?validateWorkspace(JSON.parse(raw)):emptyWorkspace(),error:""};}
  catch{return {workspace:emptyWorkspace(),error:"Saved plans could not be read. Export the original data or restore a backup before replacing it."};}
}
export function download(name:string,content:string,mime:string){
  const blob=new Blob([content],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement("a");
  a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export const filename=(title:string)=>title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70)||"competition";
const csvEscape=(value:string|number)=> {
  let s=String(value);
  // Neutralize spreadsheet formula prefixes while preserving normal text.
  if(/^[\s]*[=+\-@]/.test(s))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
};
const headers=["Round","Boulder","Wall","Color","Grade","Style","Setter","Holds","Set date","Status","Points","Notes"];
export function routeCsv(plan:Competition) {
  return [headers,...plan.boulders.map(b=>[plan.rounds.find(r=>r.id===b.roundId)?.name||"",b.number,b.wall,b.color,b.grade,b.style,b.setter,b.holds,b.date,b.status,b.points,b.notes])]
    .map(row=>row.map(csvEscape).join(",")).join("\r\n")+"\r\n";
}
export function parseCsv(text:string):string[][] {
  const rows:string[][]=[];let row:string[]=[],field="",quoted=false,afterQuote=false;const input=text.replace(/^\uFEFF/,"");
  const finishField=()=>{row.push(field);field="";afterQuote=false;};
  const finishRow=()=>{finishField();if(row.some(v=>v!==""))rows.push(row);row=[];};
  for(let i=0;i<input.length;i++){
    const c=input[i];
    if(quoted){if(c==='"'){if(input[i+1]==='"'){field+='"';i++;}else{quoted=false;afterQuote=true;}}else field+=c;continue;}
    if(afterQuote&&c!==","&&c!=="\r"&&c!=="\n")throw Error("Invalid quoted CSV field.");
    if(c==='"'){if(field)throw Error("Invalid CSV quote.");quoted=true;}
    else if(c===",")finishField();
    else if(c==="\r"||c==="\n"){if(c==="\r"&&input[i+1]==="\n")i++;finishRow();}
    else field+=c;
  }
  if(quoted)throw Error("Unclosed quote in CSV.");
  if(field||row.length||afterQuote)finishRow();
  return rows;
}
export function importRouteCsv(plan:Competition,text:string):Boulder[] {
  const rows=parseCsv(text);
  if(rows.length<2||rows.length>1001||rows[0].length!==headers.length||rows[0].some((h,i)=>h.trim().toLowerCase()!==headers[i].toLowerCase())) throw Error("Use the exported routesetting CSV template, including its original column headers.");
  const unescape=(s:string)=>/^'[\s]*[=+\-@]/.test(s)?s.slice(1):s;
  const imported=rows.slice(1).map((raw,i)=>{
    if(raw.length!==headers.length)throw Error("Incorrect column count at row "+(i+2)+".");
    const [round,number,wall,color,grade,style,setter,holds,date,status,points,notes]=raw.map(unescape);
    const match=plan.rounds.find(r=>r.name.trim().toLowerCase()===round.trim().toLowerCase());
    if(!match)throw Error("Unknown round at row "+(i+2)+": "+round);
    const existing=plan.boulders.find(b=>b.roundId===match.id&&b.number.trim().toLowerCase()===number.trim().toLowerCase());
    return {id:existing?.id||id(),roundId:match.id,number:required(number,"boulder number",32),wall:string(wall,"wall",120),color:string(color,"color",80),
      grade:string(grade,"grade",80),style:string(style,"style",120),setter:string(setter,"setter",120),holds:string(holds,"holds"),date:isoDate(date),
      status:choice(status,stages,"setting status"),points:integer(points.trim()===""?0:Number(points),"points",0,100000),notes:string(notes,"notes",1000)};
  });
  unique(imported,b=>b.roundId+"|"+b.number.trim().toLowerCase(),"boulder number within a CSV round");
  const keys=new Set(imported.map(b=>b.id));
  const merged=[...plan.boulders.filter(b=>!keys.has(b.id)),...imported];
  if(merged.length>1000)throw Error("This import would exceed 1,000 boulders.");
  return merged;
}
