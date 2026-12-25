import Usage,{Privacy,TestingNotice} from "./Usage";
import {useUsage} from "./lib/usage";
import React, { useEffect, useState } from "react";
import "./styles/theme.css";
import HubHelp from "./HubHelp";
import { CONTACT, CANCELLED_MEMBERSHIPS_SHEET, SCC_HUB_URL, SCC_APP_LINKS } from "./config/constants";
import DrawerCounter from "./components/pages/DrawerCounter";
import FinalsProjector from "./components/pages/FinalsProjector";
import FinalsTimer from "./components/pages/FinalsTimer";
import RaffleGenerator from "./components/pages/RaffleGenerator";
import RGPMySQL from "./components/pages/RGPMySQL";
import BrawnResults2026 from "./components/pages/BrawnResults2026";
import Onboarding from "./components/pages/Onboarding";
import CommunityBoard from "./components/pages/CommunityBoard";
import CompetitionPlanning from "./components/pages/CompetitionPlanning";
import StaffQuickLinks from "./components/pages/StaffQuickLinks";
import StaffApps from "./components/pages/StaffApps";
import CopyButton from "./components/CopyButton";
import StaffDirectory from "./components/pages/StaffDirectory";
import FridayTeamScheduler from "./components/pages/FridayTeamScheduler";
import "./styles/staff-resources.css";
import ScorecardBuilder from "./components/pages/ScorecardBuilder";
import {EventLinks,StaffRolePage} from "./components/pages/EventStaffTools";
import CompetitionDesk,{AudienceDisplay} from "./components/pages/CompetitionDesk";
import "./styles/competition-desk.css";
import CheckIn from "./components/pages/CheckIn";
import HomeOperations,{OperatingHours,BillingReminder,FrontDeskReference,DesktopWidgetReference} from "./components/pages/HomeOperations";
import {GoogleIcon} from "./components/pages/GoogleIcon";
import "./styles/home-operations.css";

type Resource = { title: string; description: string; href: string; keywords?: string; action?: string; icon?: "calendar"|"sheets"; workInProgress?:boolean };
const tools: Resource[] = [
  { title: "Finals Projector", description: "Enter boulder scores, verify rankings, and display live standings.", href: "#finals/overview", keywords: "score tops zones attempts qualifier leaderboard", action: "Open Projector" },
  { title: "Finals Timer", description: "Run timed rounds with countdown cues, pause, and blackout controls.", href: "#timer/overview", keywords: "clock countdown sound fullscreen rounds", action: "Open Timer" },
  { title: "Public Scoreboard", description: "Watch the current competition standings and shared clock on any device.", href: "#tv/live", keywords: "TV audience spectators broadcast scoreboard", action: "View Live Display" },
  { title: "Raffle Generator", description: "Import eligible names, draw winners, and export a record.", href: "#raffle/overview", keywords: "prizes csv undo random", action: "Open Raffle" },
];
const scoringDesk: Resource = { title: "Scoring Desk", description: "Set up a round, enter scores, run the timer, and show live standings on the TV.", href: "#scoring-desk/overview", keywords: "live results clock timer leaderboard IFSC USAC audience TV broadcast", action: "Open Scoring Desk" };
function ScoringDeskFeature(){
  return <a className="desk-feature" href={scoringDesk.href} aria-label="Open Scoring Desk">
    <svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="6" width="42" height="30" rx="5"/><path d="M14 28v-7m10 7V13m10 15V17M24 36v6m-9 0h18"/>
    </svg>
    <div><h2>Scoring Desk</h2><p>{scoringDesk.description}</p></div>
    <span className="btn primary">Open Scoring Desk</span>
  </a>;
}
const planningTools: Resource[] = [
  { title:"Competitor Check-In",description:"Approved staff: find competitors, verify waivers, record shirts, and issue finals wristbands.",href:"#check-in/overview",keywords:"registration waiver shirt check in ASCL citizens open session wave",action:"Open Check-In" },
  { title:"Event Staff Links",description:"Create separate PIN-protected judge and timer links for an event round.",href:"#event-links/overview",keywords:"judge submit score remote timer PIN link",action:"Create Event Links" },
  { title: "Scorecard Builder", description: "Generate printable boulder scorecards and submission QR codes.", href: "#scorecard/overview", keywords: "print pdf QR scorecard redpoint", action: "Build Scorecard" },
  { title: "Competition Builder", description: "Experimental planning for events, divisions, rounds, rules, and schedules. Not required for SCC operations.", href: "#competition-builder/overview", keywords: "competition planning rounds divisions redpoint rules boulders local export", action: "Open Work in Progress", workInProgress:true },
];
const share: Resource = {title:"Waiver and Friday Team Sign-Up",description:"Copy the waiver, BAND invitation, and parent enrollment message.",href:"#desk/share",keywords:"waiver youth team Friday session parent email BAND invite copy",action:"Open Shareable Resources"};
const desk: Resource[] = [
  { title: "End-of-Day Drawer Count", description: "Reconcile the $200 drawer, include the sticky-note amount, and record shortages.", href: "#drawer/overview", keywords: "cash close coins rainmeter screenshot", action: "Read Procedure" },
  { title: "Restore Rock Gym Pro Check-In", description: "Troubleshoot the database connection from Computer 1 before changing Computer 2.", href: "#mysql/overview", keywords: "RGP MySQL disconnected check in server rainmeter", action: "Read Procedure" },
];
const fridayScheduler: Resource = {title:"Friday Team Scheduler",description:"Ti’s private Google Calendar staffing planner, availability review, and Slack message.",href:"#friday-team/overview",keywords:"Friday Team scheduling coaches time off Google Calendar Slack",action:"Open Scheduler",icon:"calendar"};
const staff: Resource[] = [
  fridayScheduler,
  { title: "New Employee Onboarding", description: "Complete first-day forms, set up accounts, and learn the front desk.", href: "#onboarding/overview", keywords: "new hire first day employment forms", action: "Start Onboarding" },
  { title: "Timeclock and PIN", description: "Set up your RGP PIN or resolve a missed punch.", href: "#onboarding/rgp", keywords: "clock in clock out", action: "Read Procedure" },
  { title: "Shift Trading and Time Off", description: "Submit time off in 7Shifts for Denver’s decision, then record it on the Staff Requested Time Off Google Calendar.", href: "#onboarding/shift-trading", keywords: "schedule swap time off PTO", action: "Read Policy" },
  { title: "Front Desk Policies and Hours", description: "Review billing, cancellations, cleaning, and operating hours.", href: "#onboarding/expectations", keywords: "membership billing operating hours", action: "Read Policy" },
];
const records: Resource[] = [
  { title: "Battle of Brawn 2026", description: "November 6–7, 2026. Published results, livestream, and scorecard archive.", href: "#brawn2026/overview", keywords: "citizens open qualifiers finals rankings PDF scorecards livestream", action: "View 2026 Records" },
  { title: "Battle of Brawn 2025", description: "October 24–25, 2025. Event history, scoring workflow, and technical documentation.", href: "#brawn2025/overview", keywords: "archive python citizen scoring competition", action: "View 2025 Records" },
];
const quickLinks: Resource[] = [
  { title: "Save a Drawer Discrepancy", description: "Capture evidence and notify desk staff.", href: "#drawer/screenshots", keywords: "shortage screenshot cash Slack" },
  { title: "Run the Connection Helper", description: "Start on Computer 1, the right-hand computer.", href: "#mysql/run-helper", keywords: "PowerShell MySQL RGP repair" },
  { title: "Manual Check-in Fallback", description: "Record member scans if Computer 2 is unavailable.", href: "#mysql/fallback", keywords: "Notepad scanner barcode" },
  { title: "Employment Forms", description: "Complete the required paperwork with a manager.", href: "#onboarding/forms", keywords: "I-9 W-4 direct deposit" },
  { title: "2026 Citizens Results", description: "Published PDF, podium, and full standings.", href: "#brawn2026/citizens" },
  { title: "2026 Open Qualifiers", description: "Published qualifier standings.", href: "#brawn2026/open" },
  { title: "2026 Open Finals", description: "Final rankings and scoreboard image.", href: "#brawn2026/finals" },
  { title: "2026 Scorecards", description: "Archived digital submission forms.", href: "#brawn2026/scorecards" },
  { title: "2026 Livestream", description: "Watch the competition replay.", href: "#brawn2026/livestream" },
];
const sccSite = "https://springsclimbingcenter.com/";
const driveSearch = (title: string) => "https://drive.google.com/drive/u/0/search?q=" + encodeURIComponent(title);
const googleCalendar = "https://calendar.google.com/calendar/";
const sccLinks: Resource[] = [
  { title: "Membership Cancellations", icon:"sheets", description: "Sheet: "+CANCELLED_MEMBERSHIPS_SHEET+". Record changes, cancellations, and freezes before the 27th.", href: driveSearch(CANCELLED_MEMBERSHIPS_SHEET), keywords: "membership billing cancellation freeze monthly cutoff 27", action: "Find the Google Sheet" },
  { title: "Youth Team", icon:"sheets", description: "Competition and Friday Team rosters, pricing, session times, and waitlists.", href: driveSearch("Youth Team"), keywords: "coach comp friday youth roster prices classes", action: "Find the Google Sheet" },
  { title: "Friday Team Calendar", icon:"calendar", description: "Ti posts both sessions to the “Friday Team” Google Calendar on Sunday nights, and Denver mirrors them into 7Shifts. Check coaches, time changes, cancellations, and holiday exceptions.", href: googleCalendar, keywords: "google schedule friday coaches holiday cancellation", action: "Open Google Calendar" },
  { title: "SCC Website", description: "Public gym information, memberships, classes, and community announcements.", href: sccSite, keywords: "springs climbing center website hours events", action: "Visit SCC Website" },
];
const community: Resource = { title: "Community Events & Classes", description: "Browse upcoming and past events, add an event, or update details.", href: "#community/overview", keywords: "women's climb night community classes events competition calendar", action: "Open Community Board" };
const staffAppResources: Resource[] = [
  {title:"BAND",description:"Friday Recreational Team invitation; Competition Team BAND is managed by Alex Ford.",href:SCC_APP_LINKS.band.href,keywords:"parent communication join download app store",action:"Open Friday Team BAND"},
  {title:"Slack",description:"SCC staff workspace. Invitations come from Denver Heinz.",href:SCC_APP_LINKS.slack.href,keywords:"staff chat communication download app store",action:"Open SCC Slack"},
  {title:"7Shifts",description:"Staff schedules, shift trading, and time-off requests.",href:SCC_APP_LINKS.shifts.href,keywords:"schedule download app store",action:"Open 7Shifts"},
];
const allResources = [scoringDesk,...staffAppResources, ...planningTools, ...tools, ...desk, ...staff, ...records, ...quickLinks, ...sccLinks, share, community];
const nav = [
  { label: "Home", route: "home", href: "#home" },
  { label: "Battle of Brawn", route: "competition", href: "#competition/tools" },
  { label: "Front Desk", route: "desk", href: "#desk/overview" },
  { label: "Staff Guide", route: "staff", href: "#staff/overview" },
  { label: "Community", route: "community", href: "#community/overview" },
];
const getRoute = () => window.location.hash.replace(/^#/, "").split("/")[0] || "home";
const getSection = () => window.location.hash.split("/")[1] || "overview";
function groupFor(route: string) {
  if (["brawn2025", "brawn2026", "competition", "finals", "timer", "raffle", "competition-builder", "routesetting", "scorecard", "scoring-desk", "event-links", "check-in"].includes(route)) return "competition";
  if (["desk", "drawer", "mysql"].includes(route)) return "desk";
  if (["staff", "onboarding", "friday-team"].includes(route)) return "staff";
  if (route === "community") return "community";
  return "home";
}

function ResourceGrid({ items, newTab=false }: { items: Resource[]; newTab?:boolean }) {
  return <div className="resource-grid">{items.map(item => <a className="resource-card" key={item.href} href={item.href} {...(newTab||item.href.startsWith("https://") ? {target:"_blank",rel:"noopener noreferrer"} : {})}>
    <h3>{item.icon&&<GoogleIcon kind={item.icon}/>}<span className="resource-title">{item.title}</span></h3>{item.workInProgress&&<span className="wip-label">Work in progress</span>}<p>{item.description}</p><span className="resource-action">{item.action || "Open resource"}{newTab?" (new tab)":""}</span>
  </a>)}</div>;
}

function Directory({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return <div className="directory"><header className="directory-header"><h1>{title}</h1>{description && <p>{description}</p>}</header>{children}</div>;
}

function Home() {
  const [query, setQuery] = useState("");
  const terms = query.trim().toLowerCase().replace(/check[ -]?in/g,"check in").replace(/t-?shirts?/g,"shirt").split(/\s+/).filter(Boolean);
  const matches = allResources.filter(item => terms.every(term => (item.title + " " + item.description + " " + (item.keywords || "")).toLowerCase().replace(/check[ -]?in/g,"check in").includes(term)));
  return <Directory title="SCC Operations Hub" description="Staff procedures, competition tools, and community events.">
    <nav className="shift-shortcuts" aria-label="Staff shortcuts"><a className="btn primary" href="#scoring-desk/overview">Scoring Desk</a><a className="btn" href="#check-in/overview">Check-In</a><a className="btn" href="#desk/share">Waiver Link</a><a className="btn" href="#drawer/overview">Drawer Count</a><CopyButton text={SCC_HUB_URL} label="Share with…"/></nav>
    <form className="hub-search" onSubmit={e => { e.preventDefault(); if (matches.length === 1 && terms.length) { const href = matches[0].href; if (href.startsWith("https://")) window.open(href, "_blank", "noopener,noreferrer"); else window.location.hash = href; } }}>
      <label htmlFor="resource-search">Find a resource</label>
      <div><input id="resource-search" type="search" placeholder="Search drawer, RGP, results, timer…" value={query} onChange={e => setQuery(e.target.value)} />
      {query && <button type="button" className="btn" onClick={() => setQuery("")}>Clear</button>}</div>
    </form>
    {terms.length ? <section aria-label="Search results"><h2 aria-live="polite">{matches.length} {matches.length === 1 ? "resource" : "resources"} found</h2>{matches.length ? <ResourceGrid items={matches} /> : <p className="muted">Try another term, such as cash, check-in, or finals.</p>}</section> : <>
    <StaffApps/>
    <OperatingHours/><div className="link-row"><a className="btn primary" href={sccSite} target="_blank" rel="noreferrer">SCC Website</a><a className="btn" href="#community/overview">Community Events</a></div>
      <BillingReminder/><HomeOperations/><DesktopWidgetReference/>
      <section><h2>During Your Shift</h2><ResourceGrid items={[share,...desk]} /></section>
      <section><h2>Staff Essentials</h2><ResourceGrid items={[...sccLinks.slice(0,3),fridayScheduler]} /><p className="small resource-note">Use your authorized SCC Google account. The hub does not display member or youth information.</p></section>
      <section><h2>Competition Records</h2><p className="small">Battle of Brawn is SCC’s annual bouldering competition, with Citizens and Open divisions. Use these records to answer questions about previous events, schedules, and results.</p><ResourceGrid items={records} /></section>
      <section><h2>Plan and Run a Competition</h2><ScoringDeskFeature/><ResourceGrid items={[...planningTools,...tools]} /></section>
      <section><h2>Staff Guide</h2><ResourceGrid items={staff} /></section>
    </>}
  </Directory>;
}

function CompetitionTools() {
  return <Directory title="Competition Tools">
    <ScoringDeskFeature/>
    <section><h2>Check-In and Event Setup</h2><ResourceGrid items={planningTools}/>
    <p className="small resource-note">Only Competition Builder is experimental. Its plans stay in this browser. Export a backup before switching devices.</p></section>
    <section><h2>Standalone Event Tools</h2><p className="small">For one shared clock and standings, use Scoring Desk. The separate finals tools run independently. Only open the public scoreboard after starting a public broadcast.</p>
    <ResourceGrid items={tools} newTab /></section>
    <section><h2>Past Results and Archives</h2><ResourceGrid items={records}/></section>
    <section><h2>Competition-Day Workflow</h2><ol className="workflow">
      <li><strong>Prepare</strong><span>Confirm rules, categories, names, qualifier ranks, and raffle eligibility. Rehearse scoring, timing cues, audio, and the display before opening doors.</span></li>
      <li><strong>Score and time</strong><span>Use one official clock. Keep the scoring tab open and show only the audience window on the TV. Validate the entered scores against the judges' records before announcing results.</span></li>
      <li><strong>Publish and archive</strong><span>Review discrepancies, preserve final standings and source records, and export the raffle winners.</span></li>
    </ol></section>
  </Directory>;
}

function Brawn2025() {
  return <Directory title="Battle of Brawn 2025" description="October 24–25, 2025 · SCC’s annual bouldering competition, with Citizens and Open rounds. Competition system development and event archive.">
    <div className="guide-note"><strong>Archive status</strong><p>The repository documents the scoring workflow and tools used for 2025. A verified public 2025 standings file is not included in this repository; the live tools below are not archived results.</p></div>
    <section><h2>Citizen Competition Scoring</h2><p>Developed for an event anticipating more than 300 competitors. The Python workflow processed Google Forms and Sheets data to generate ranked standings by category.</p>
      <ol className="workflow"><li><strong>Collect</strong><span>Export the submitted competition data from Google Forms or Sheets.</span></li><li><strong>Validate</strong><span>Normalize manually entered values, review inconsistent entries, and confirm competitor categories.</span></li><li><strong>Rank</strong><span>Apply competition scoring and ranking logic, then produce ordered results by category.</span></li><li><strong>Review</strong><span>Resolve anomalies before publishing the verified standings.</span></li></ol>
    </section>
    <section><h2>Finals and Event Operations</h2><ResourceGrid items={tools}/></section>
    <section><h2>Development Record</h2><p>Primary implementation sprint: October 19–26, 2025. The initial system combined finals scoring, timing, raffle administration, and staff procedures in one hub.</p><a className="btn" href="https://github.com/track001/Battle-of-Brawn-2025-Competition-System#citizen-competition-scoring--ranking" target="_blank" rel="noreferrer">Read Technical Documentation</a></section>
  </Directory>;
}

export default function App() {
  const [theme,setTheme] = useState<"dark"|"light">(()=>{try{return localStorage.getItem("scc-theme")==="light"?"light":"dark";}catch{return "dark";}});
  useEffect(()=>{document.documentElement.dataset.theme=theme;try{localStorage.setItem("scc-theme",theme);}catch{/* Theme remains active for this visit. */}},[theme]);
  const climbingYears = Math.max(0, Number(new Intl.DateTimeFormat("en-US",{year:"numeric",timeZone:"America/Denver"}).format(new Date())) - 2020);
  const [location, setLocation] = useState({ route: getRoute(), section: getSection() });
  useEffect(() => {
    const sync = () => setLocation({ route: getRoute(), section: getSection() });
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const { route, section } = location;
  useUsage(route,section);
  const group = groupFor(route);
  const [expanded,setExpanded]=useState(false);
  useEffect(()=>setExpanded(false),[route,section]);
  useEffect(() => {
    // SOP pages own their section scrolling. Directories and result views start at the top.
    if(route==="desk"&&section==="share"){requestAnimationFrame(()=>document.getElementById("share-resources")?.scrollIntoView({block:"start"}));}else if (!["drawer", "mysql", "onboarding"].includes(route)) window.scrollTo(0, 0);
  }, [route, section]);
  const compLinks = [
    { label: "Scoring Desk", href: "#scoring-desk/overview", active: route === "scoring-desk" },
    { label:"Check-In",href:"#check-in/overview",active:route==="check-in" },
    { label: "Competition Tools", href: "#competition/tools", active: ["competition", "finals", "timer", "raffle"].includes(route) },
    { label: "Scorecards", href: "#scorecard/overview", active: route === "scorecard" },
    { label:"Staff Links",href:"#event-links/overview",active:route==="event-links" },
    { label: "Builder (WIP)", href: "#competition-builder/overview", active: route === "competition-builder" },
    { label: "2026 Results", href: "#brawn2026/overview", active: route === "brawn2026" },
    { label: "2025 Archive", href: "#brawn2025/overview", active: route === "brawn2025" },
  ];
  const deskLinks = [{label:"All Procedures",href:"#desk/overview",active:route === "desk" && section !== "share"},{label:"Share Links & Messages",href:"#desk/share",active:route==="desk"&&section==="share"}, {label:"Drawer Count",href:"#drawer/overview",active:route === "drawer"}, {label:"RGP Connection",href:"#mysql/overview",active:route === "mysql"}];
  let page: React.ReactNode;
  switch (route) {
    case "admin": page = <Usage />; break;
    case "drawer": page = <DrawerCounter />; break;
    case "finals": page = <FinalsProjector />; break;
    case "timer": page = <FinalsTimer />; break;
    case "raffle": page = <RaffleGenerator />; break;
    case "mysql": page = <RGPMySQL />; break;
    case "brawn2026": page = <BrawnResults2026 section={section} />; break;
    case "brawn2025": page = <Brawn2025 />; break;
    case "competition": page = <CompetitionTools />; break;
    case "competition-builder": page = <><div className="builder-wip"><strong>Work in progress</strong> · Experimental competition planning. Existing SCC workflows remain in use while these tools are refined.</div><CompetitionPlanning view="builder" /></>; break;
    case "scorecard": page = <ScorecardBuilder />; break;
    case "scoring-desk": page = <CompetitionDesk />; break;
    case "event-links": page = <EventLinks />; break;
    case "check-in": page = <CheckIn />; break;
    case "routesetting": page = section==="lab"?<><div className="builder-wip">Experimental routesetting workspace, not in use for staff operations.</div><CompetitionPlanning view="setting" /></>:<Directory title="Routesetting Schedule" description="Next wall reset and upcoming events."><HomeOperations/><a className="btn" href="#home">Go to Home</a><details className="source-details"><summary>Experimental Planning Workspace</summary><a href="#routesetting/lab">Open routesetting planning tool (work in progress)</a></details></Directory>; break;
    case "desk": page = <Directory title="Front Desk Procedures" description="Daily operations, cash reconciliation, and technical troubleshooting."><OperatingHours/><BillingReminder/><FrontDeskReference/><StaffQuickLinks/><ResourceGrid items={[...desk,sccLinks[0]]}/><section><h2>Common Tasks</h2><ResourceGrid items={quickLinks.slice(0,3)}/></section></Directory>; break;
    case "friday-team": page = <FridayTeamScheduler />; break;
    case "staff": page = <Directory title="Staff Guide" description="Staff directory, onboarding, timekeeping, scheduling, and front desk policies."><StaffDirectory youthSheetUrl={driveSearch("Youth Team")}/><section className="staff-procedures"><h2>Staff Procedures</h2><ResourceGrid items={[share,...staff]}/></section><section><h2>Staff Essentials</h2><ResourceGrid items={sccLinks}/><p className="small resource-note">Sign in with an authorized SCC account. Rosters and membership details stay in Google Drive.</p></section></Directory>; break;
    case "community": page = <CommunityBoard key={section} section={section} />; break;
    case "onboarding": page = <Onboarding />; break;
    case "home": page = <Home />; break;
    default: page = <Directory title="Resource Not Found"><p>This link does not match an available procedure. <a href="#home">Return to the hub</a>.</p></Directory>;
  }
  if(route==="judge"||route==="event-timer")return <div className="scc-root"><main><StaffRolePage key={route+"/"+section} role={route==="judge"?"judge":"timer"} invite={section}/></main></div>;
  if(route==="tv")return <AudienceDisplay remote={section==="live"}/>;
  return <div className="scc-root">
    <a className="skip-link" href="#main-content" onClick={e=>{e.preventDefault(); document.getElementById("main-content")?.focus();}}>Skip to content</a>
    <header className="top"><div className="top-inner">
      <a href="#home" className="brand"><img src={process.env.PUBLIC_URL + "/SCC_OldLogo.jpg"} className="logo" alt="" /><div className="wordmark"><div className="title">Springs Climbing Center</div><div className="subtitle">Operations SOP Hub</div></div></a>
      <nav className="main-nav" aria-label="Main navigation">{nav.map(item => <a key={item.route} href={item.href} aria-current={group===item.route ? "page" : undefined}>{item.label}</a>)}</nav>
      <div className="theme-control" role="group" aria-label="Color theme"><button type="button" aria-pressed={theme==="dark"} onClick={()=>setTheme("dark")}>Dark</button><button type="button" aria-pressed={theme==="light"} onClick={()=>setTheme("light")}>Light</button></div>
    </div>
    {group==="competition"&&<nav className="sub-nav comp-nav" aria-label="Competition navigation">
      {compLinks.slice(0,2).map(item=><a key={item.href} href={item.href} aria-current={item.active?"page":undefined}>{item.label}</a>)}
      <button type="button" className="btn comp-toggle" aria-expanded={expanded} aria-controls="competition-more" onClick={()=>setExpanded(v=>!v)}>{expanded?"Close":"More Tools"} <span aria-hidden="true">{expanded?"−":"+"}</span></button>
      <div id="competition-more" className={expanded?"expanded":""}>{compLinks.slice(2).map(item=><a key={item.href} href={item.href} onClick={()=>setExpanded(false)} aria-current={item.active?"page":undefined}>{item.label}</a>)}</div>
    </nav>}
    {group==="desk"&&<nav className="sub-nav" aria-label="Front desk navigation">{deskLinks.map(item=><a key={item.href} href={item.href} aria-current={item.active?"page":undefined}>{item.label}</a>)}</nav>}
    </header>
    <TestingNotice/>
    {!["finals","timer","raffle"].includes(route) && <HubHelp key={route} route={route}/>}
    <main id="main-content" tabIndex={-1}>
      {["finals","timer","raffle"].includes(route) && <div className="tool-navigation"><a href="#competition/tools">All event tools</a><span>Live utility · returning to a different page may reset your session.</span></div>}
      {route === "onboarding" && <div className="tool-navigation"><a href="#staff/overview">All staff resources</a></div>}
      {page}
    </main>
    <footer className="foot"><div className="foot-inner"><section className="author-about" aria-label="About the author"><span className="author-moon"><img src="/tiana-schwarz-portfolio/images/ti-portrait.webp" width="76" height="76" alt="Tiana Schwarz" loading="lazy"/></span><h2>About the Author</h2><p><strong>Tiana Schwarz</strong> has climbed at SCC for {climbingYears} years, with experience as a Competition Team coach, Friday Team coach, and commercial routesetter. She is a USA Climbing Level 1 Routesetter. A board climber at heart, she has undergone three climbing-related knee surgeries involving her ACL, meniscus, and PCL each time. Her routesetting tag is <strong>a4s</strong>, and her board climbing account is <a href="https://www.instagram.com/a4s_board_account/" target="_blank" rel="noopener noreferrer" aria-label="@a4s_board_account on Instagram">@a4s_board_account</a>.</p><div className="links"><a href="https://track001.github.io/tiana-schwarz-portfolio/" target="_blank" rel="noreferrer">Personal portfolio</a><a href={CONTACT.linkedin} target="_blank" rel="noreferrer">LinkedIn</a><a href={CONTACT.github} target="_blank" rel="noreferrer">GitHub</a><a href={"mailto:" + CONTACT.email}>{CONTACT.email}</a><a href={"tel:+1" + CONTACT.phone.replace(/[^0-9]/g,"")}>{CONTACT.phone}</a></div></section><div className="brand-mini"><Privacy/><p>Independently developed resource, not the official SCC website.</p><a href={sccSite} target="_blank" rel="noreferrer">Official Springs Climbing Center website</a></div></div></footer>
  </div>;
}
