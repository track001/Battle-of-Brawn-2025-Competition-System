export type Round="Citizens"|"Open"|"ASCL Only";
export type Entry={desk_note?:string;desk_status?:"None"|"Follow Up"|"Hold"|"Resolved";distinct_climber?:boolean;source_key:string;name:string;round:Round;gender:string;division:string;session:string;age_group:"Unknown"|"Under 18"|"18+";ascl:"Unknown"|"No"|"Yes";registered_on:string;shirt_size:string;shirt_eligibility:"By Date"|"Eligible"|"Not Eligible"};
export type Row=Entry & {arrived_at?:string|null;id:string;event_id:string;waiver:"Unverified"|"Verified"|"Missing"|"Expired"|"Filling Out";shirt_received:boolean;wristband:boolean;checked_in_at:string|null;revision:number;updated_at:string};
export type EventConfig={id:string;title:string;shirt_cutoff:string|null;spectator_fee:number;ascl_finals:"confirm"|"free"|"paid"};
export const rounds:Round[]=["Citizens","Open","ASCL Only"];
const norm=(s:unknown)=>String(s??"").trim().toLowerCase().replace(/\s+/g," ");
const trim=(s:unknown,n:number)=>String(s??"").trim().slice(0,n);
export const entryKey=(name:string,round:Round,gender:string)=>[norm(name),norm(round),norm(gender)].join("|");
export const emptyEntry=(round:Round="Citizens"):Entry=>({source_key:"",name:"",round,gender:"",division:"",session:"",age_group:"Unknown",ascl:round==="ASCL Only"?"Yes":"Unknown",registered_on:"",shirt_size:"",shirt_eligibility:"By Date"});
export const cleanDivision=(v:unknown)=>((({rec:"Recreational",int:"Intermediate",adv:"Advanced",master:"Master's",masters:"Master's",beg:"Beginner"}) as Record<string,string>)[norm(v)]||trim(v,80));
export function dateISO(v:unknown):string{
 const s=String(v??"").trim(); let d="";
 if(/^\d{4}-\d{2}-\d{2}/.test(s)) d=s.slice(0,10);
 else {const m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s|$)/);if(m)d=m[3]+"-"+m[1].padStart(2,"0")+"-"+m[2].padStart(2,"0");}
 if(!d)return ""; const t=new Date(d+"T00:00:00Z");return !isNaN(t.getTime())&&t.toISOString().slice(0,10)===d?d:"";
}
export function parseDelimited(input:string):string[][]{
 const text=input.replace(/^\uFEFF/,"");const delimiter=text.includes("\t")?"\t":",";const rows:string[][]=[];let row:string[]=[],field="",quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++}else if(quoted||!field)quoted=!quoted;else field+=c;}else if(c===delimiter&&!quoted){row.push(field);field=""}else if((c==="\n"||c==="\r")&&!quoted){if(c==="\r"&&text[i+1]==="\n")i++;row.push(field);rows.push(row);row=[];field=""}else field+=c;}
 if(quoted)throw new Error("Unclosed quote in the pasted spreadsheet.");
 if(field||row.length){row.push(field);rows.push(row)}return rows;
}
function classifyRound(value:unknown,fallback:Round):Round{
 const s=norm(value);if(/ascl[ -]*only|only[ -]*ascl|^ascl$/.test(s))return "ASCL Only";if(s.includes("open"))return "Open";if(s.includes("citizen")||s.includes("brawn"))return "Citizens";return fallback;
}
const asclValue=(v:unknown):Entry["ascl"]=>/^(true|yes|y|1|ascl|ascl \+ brawn|both)$/i.test(norm(v))?"Yes":/^(false|no|n|0)$/i.test(norm(v))?"No":"Unknown";
function fromRecord(name:unknown,round:Round,gender:unknown,division:unknown,session:unknown,shirt:unknown,reg:unknown,age:unknown,ascl:unknown):Entry|null{
 const n=trim(name,120);if(!n||/^(name|total|totals|registrations|total registrations|do not edit|division split|wave split)$/i.test(n))return null;
 const div=cleanDivision(division),g=trim(gender,40),rawAge=norm(age);
 const band:Entry["age_group"]=rawAge==="under 18"||rawAge==="minor"||(/^\d{1,3}$/.test(rawAge)&&Number(rawAge)<18)?"Under 18":rawAge==="18+"||rawAge==="adult"||(/^\d{1,3}$/.test(rawAge)&&Number(rawAge)>=18)?"18+":"Unknown";
 return {...emptyEntry(round),name:n,source_key:entryKey(n,round,g),gender:g,division:div,session:trim(session,80),shirt_size:trim(shirt,30),registered_on:dateISO(reg),age_group:band,ascl:round==="ASCL Only"?"Yes":asclValue(ascl)};
}
export function parseRoster(grid:unknown[][],fallback:Round="Citizens"):{rows:Entry[];duplicates:number;layout:string;skipped:number}{
 let rows:Entry[]=[],skipped=0;
 const line=(i:number,j:number)=>norm(grid[i]?.[j]);
 const index=grid.slice(0,12).findIndex(r=>r.filter(x=>norm(x)==="name").length>=4);
 if(index>=0&&line(index,0)==="name"&&line(index,3)==="name"&&line(index,6)==="name"&&line(index,11)==="name"&&line(index,8)==="session"&&line(index,13)==="session"){
  const sections=[{col:0,round:"Open",gender:"Men",shirt:1},{col:3,round:"Open",gender:"Women",shirt:4},{col:6,round:"Citizens",gender:"Men",division:7,session:8,shirt:9},{col:11,round:"Citizens",gender:"Women",division:12,session:13,shirt:14}] as const;
  for(const rec of grid.slice(index+1))for(const s of sections){const name=rec[s.col];if(!norm(name))continue;const e=fromRecord(name,"division" in s&&classifyRound(rec[s.division],s.round)==="ASCL Only"?"ASCL Only":s.round,s.gender,"division" in s?rec[s.division]: "Open","session" in s?rec[s.session]:"Open Qualifiers",rec[s.shirt],"","","");if(e)rows.push(e);else skipped++}
  return dedup(rows,"2026 Side-by-Side Registration",skipped);
 }
 const h=grid.slice(0,12).findIndex(row=>row.some(v=>["name","competitor","competitor name","full name","athlete","athlete name","first name"].includes(norm(v))));
 if(h<0)throw new Error("No Name or First Name header found. Include the header row when copying your sheet.");
 const cols=grid[h].map(norm);
 const at=(row:unknown[],aliases:string[])=>{const i=cols.findIndex(v=>aliases.includes(v));return i<0?"":row[i]};
 for(const r of grid.slice(h+1)){
  const name=at(r,["name","competitor","competitor name","full name","athlete","athlete name"])||[at(r,["first name","first"]),at(r,["last name","last"])].filter(Boolean).join(" ");
  if(!norm(name))continue;
  const div=at(r,["division","category","skill level"]);
  const type=at(r,["round","round type","competition","registration type","event","type","brawn/ascl"]);
  const a=at(r,["ascl","ascl participation","ascl add on","ascl add-on"]);
  const only=[type,div,a].some(x=>/ascl[ -]*only|only[ -]*ascl/i.test(norm(x)));
  const round=only?"ASCL Only":classifyRound(type||div,fallback);
  const minor=norm(at(r,["under 18","minor"]));
  const age=at(r,["age group","age"])||(/^(yes|true|1|y)$/.test(minor)?"Under 18":/^(no|false|0|n)$/.test(minor)?"18+":"");

  const e=fromRecord(name,round,at(r,["gender","sex"]),div,at(r,["session","wave","round session"]),at(r,["shirt","shirt size","t-shirt","t-shirt size","tshirt size"]),at(r,["registration date","date registered","registered on","registered date","timestamp","date"]),age,a);
  if(e){
   const eligibility=norm(at(r,["shirt eligible","shirt eligibility","t-shirt eligible","t-shirt eligibility"]));
   if(["yes","eligible","true"].includes(eligibility))e.shirt_eligibility="Eligible";
   if(["no","not eligible","false"].includes(eligibility))e.shirt_eligibility="Not Eligible";
   rows.push(e);
  }else skipped++;
 }
 return dedup(rows,"Header-Based Registration",skipped);
}
function dedup(rows:Entry[],layout:string,skipped:number){
 const seen=new Set<string>();const unique=rows.filter(r=>{if(seen.has(r.source_key))return false;seen.add(r.source_key);return true});
 if(!unique.length)throw new Error("No competitor rows found. Check the selected tab or pasted range.");
 if(unique.length>1000)throw new Error("Import up to 1,000 competitor rows at a time.");
 return {rows:unique,duplicates:rows.length-unique.length,layout,skipped};
}
export function shirtStatus(row:Entry,event:EventConfig):"Eligible"|"Not Eligible"|"Review"{
 if(row.shirt_eligibility!=="By Date")return row.shirt_eligibility;
 if(!row.registered_on||!event.shirt_cutoff)return "Review";
 return row.registered_on<=event.shirt_cutoff?"Eligible":"Not Eligible";
}
export function wristbandPolicy(row:Entry,event:EventConfig):string{
 if(row.round!=="ASCL Only"||event.ascl_finals==="free")return "Give competitor finals wristband (free entry).";
 if(event.ascl_finals==="paid")return "ASCL-only: spectator fee applies.";
 return "ASCL-only: confirm finals admission with the competition lead.";
}
export function googleSheetId(url:string){const m=url.trim().match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]{10,})(?:\/|\?|#|$)/);if(!m)throw new Error("Paste a Google Sheets URL.");return m[1]}
export function needsAge(row:Entry){
 return row.round!=="ASCL Only"&&!/^(beg|beginner|int|intermediate|adv|advanced|rec|recreational)$/i.test(row.division.trim());
}
export function eligibleToCheckIn(row:Row){return row.desk_status!=="Hold"&&row.waiver==="Verified"&&(!needsAge(row)||row.age_group!=="Unknown")&&(row.age_group!=="Under 18"||row.round==="ASCL Only"||row.ascl!=="Unknown")&&(row.round!=="Citizens"||!!row.session.trim())}
