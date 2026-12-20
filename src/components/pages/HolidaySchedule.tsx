import React from "react";
import {upcomingExceptions,ScheduleItem} from "../../lib/operatingSchedule";
import {GoogleIcon} from "./GoogleIcon";

const dateDisplay=(date:string)=>new Date(date+"T12:00:00Z").toLocaleDateString("en-US",{timeZone:"UTC",weekday:"short",month:"short",day:"numeric"});
function Items({items,today}:{items:ScheduleItem[];today:string}){
 return <ul className="holiday-items">{items.map(item=><li key={item.date+item.label} className={item.date===today?"holiday-today":""} aria-current={item.date===today?"date":undefined}><div className="holiday-date">{dateDisplay(item.date)}{item.date===today&&<span>Today</span>}</div><div><strong>{item.label}</strong><p className={"schedule-"+item.status}>{item.details}</p></div></li>)}</ul>
}
export default function HolidaySchedule({date,practiceOnly=false}:{date:string;practiceOnly?:boolean}){
 const upcoming=upcomingExceptions(date);const hours=upcoming.filter(item=>item.kind==="hours"),practice=upcoming.filter(item=>item.kind==="practice");
 if(practiceOnly?!practice.length:!upcoming.length)return null;
 return <section className="holiday-schedule" aria-label="Upcoming holiday exceptions"><div className="holiday-heading"><h2>{practiceOnly?"Friday Team holiday exceptions":"Holiday hours and Friday Team exceptions"}</h2><span className="small">Mountain Time</span></div><div className={"holiday-layout"+(practiceOnly?" practice-only":"")}>{!practiceOnly&&hours.length>0&&<div><h3>Gym Hours</h3><Items items={hours} today={date}/></div>}{practice.length>0&&<div><h3>Friday Recreational Team</h3><Items items={practice} today={date}/></div>}</div><p className="small">Check the <a href="https://springsclimbingcenter.com/" target="_blank" rel="noreferrer">SCC website</a> for hours and <a href="https://calendar.google.com/calendar/" target="_blank" rel="noreferrer"><GoogleIcon kind="calendar"/>Google Calendar</a> for coaching schedule changes.</p></section>
}
