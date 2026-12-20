// Date-only scheduling in Colorado Springs (America/Denver).
import { HOURS, CLEANING_NIGHTS, WALL_ROTATION } from "../config/constants";
export const WEEKDAYS=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"] as const;
export type ScheduleItem={date:string;label:string;details:string;kind:"hours"|"practice";status:"holiday"|"cancelled"|"makeup"|"unconfirmed"};
export const holidayHours:ScheduleItem[]=[
 {date:"2026-12-24",label:"Christmas Eve",details:"10 AM to 5 PM",kind:"hours",status:"holiday"},
 {date:"2026-12-25",label:"Christmas Day",details:"Closed",kind:"hours",status:"holiday"},
 {date:"2026-12-31",label:"New Year's Eve",details:"10 AM to 8 PM",kind:"hours",status:"holiday"},
 {date:"2027-01-01",label:"New Year's Day",details:"12 PM to 10 PM",kind:"hours",status:"holiday"}
];
export const fridayExceptions:ScheduleItem[]=[
 {date:"2026-12-25",label:"Friday Team",details:"No sessions · Makeup Dec 26",kind:"practice",status:"cancelled"},
 {date:"2026-12-26",label:"Friday Team makeup",details:"One session only · 10:00 AM to 11:00 AM · Coach Ti Schwarz (POC)",kind:"practice",status:"makeup"},
 {date:"2027-01-01",label:"Friday Team",details:"No sessions · Makeup Jan 2",kind:"practice",status:"cancelled"},
 {date:"2027-01-02",label:"Friday Team makeup",details:"One session only · 4:30 PM to 5:30 PM · Coach Carissa Hoppe (POC)",kind:"practice",status:"makeup"}
];
export const datePlus=(date:string,days:number)=>{const d=new Date(date+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)};
export const weekdayIndex=(date:string)=>(new Date(date+"T00:00:00Z").getUTCDay()+6)%7;
export const cleaningTonight=(date:string)=>CLEANING_NIGHTS.some(day=>day===WEEKDAYS[weekdayIndex(date)]);
export const fullDateLabel=(date:string)=>new Intl.DateTimeFormat("en-US",{weekday:"long",year:"numeric",month:"long",day:"numeric",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));
export const dayHours=(date:string)=>{const holiday=holidayHours.find(x=>x.date===date);return {weekday:WEEKDAYS[weekdayIndex(date)],hours:holiday?.details||HOURS[WEEKDAYS[weekdayIndex(date)]].replace(" – "," to "),holiday};};
export const upcomingExceptions=(date:string,days=30)=>[...holidayHours,...fridayExceptions].filter(x=>x.date>=date&&x.date<=datePlus(date,days)).sort((a,b)=>a.date.localeCompare(b.date)||a.kind.localeCompare(b.kind));
export const COMP_WALL_LAST_RESET="2026-12-10";
export const COMP_WALL_FIRST_TENTATIVE=datePlus(COMP_WALL_LAST_RESET,21);
export const COMP_WALL_KEY="scc.comp-wall.schedule.v1";
export type CompWallPlan={anchor:string;confirmed:string[]};
export const isThursday=(date:string)=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date+"T00:00:00Z"))&&new Date(date+"T00:00:00Z").toISOString().slice(0,10)===date&&weekdayIndex(date)===3;
export function nextCompWall(date:string,anchor=COMP_WALL_FIRST_TENTATIVE){
 const elapsed=Math.round((Date.parse(date+"T00:00:00Z")-Date.parse(anchor+"T00:00:00Z"))/86400000);
 return datePlus(anchor,Math.max(0,Math.ceil(elapsed/21))*21);
}
export function upcomingCompWalls(date:string,anchor=COMP_WALL_FIRST_TENTATIVE,days=30){
 const end=datePlus(date,days);const result:string[]=[];
 for(let d=nextCompWall(date,anchor);d<=end;d=datePlus(d,21))result.push(d);
 return result;
}
export function parseCompWallPlan(raw:string|null):CompWallPlan{
 try{const p=JSON.parse(raw||"null");if(p&&isThursday(p.anchor)&&Array.isArray(p.confirmed))return {anchor:p.anchor,confirmed:p.confirmed.filter((d:unknown)=>typeof d==="string"&&isThursday(d)&&d>=p.anchor&&nextCompWall(d,p.anchor)===d)};}catch{/* Use default rotation. */}
 return {anchor:COMP_WALL_FIRST_TENTATIVE,confirmed:[]};
}


export type CommercialWork="Full Reset"|"Fill-In";
export const commercialWall=(title:string)=>WALL_ROTATION.find(w=>[w+" reset",w+" full reset",w+" fill-in"].some(t=>t.toLowerCase()===title.trim().toLowerCase()))||null;
export const commercialWork=(title:string):CommercialWork=>/ fill-in$/i.test(title)?"Fill-In":"Full Reset";
export const commercialTitle=(wall:string,work:CommercialWork)=>wall+(work==="Fill-In"?" fill-in":" full reset");
export function commercialHours(date:string){
 const day=weekdayIndex(date);
 return day===6?{start:"17:00",end:"20:00",label:"5 PM to 8 PM"}:day===0?{start:"08:30",end:"14:00",label:"8:30 AM to 2 PM"}:null;
}
export function commercialSessions(start:string,end?:string|null){
 return (end&&end>start?[start,end]:[start]).map(date=>({date,hours:commercialHours(date)}));
}
export const isCalendarDate=(date:string)=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date+"T00:00:00Z"))&&new Date(date+"T00:00:00Z").toISOString().slice(0,10)===date;
