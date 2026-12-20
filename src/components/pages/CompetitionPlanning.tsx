import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Boulder, Competition, EventState, Format, Round, SettingSession, Stage, Workspace,
  STORAGE_KEY, emptyWorkspace, eventStates, formats, stages, newCompetition, newRound, newBoulder,
  newSession, generateBoulders, validateWorkspace, loadWorkspace, download, filename, routeCsv, importRouteCsv,
} from "../../lib/competitionPlanning";
import "../../styles/planning.css";
import {durationLabel} from "../../lib/boulderScoring";

const dateLabel=(value:string)=>value?new Date(value+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}):"Date TBD";
const timeLabel=(value:string)=>{if(!value)return "";const [h,m]=value.split(":").map(Number);return (h%12||12)+":"+String(m).padStart(2,"0")+" "+(h>=12?"PM":"AM");};
const errorText=(e:unknown)=>e instanceof Error?e.message:"Unable to complete this action.";
const gradeOptions=["Slab","Vertical","Overhang","Roof","Compression","Technical","Dynamic","Coordination","Power","Endurance"];
type Editor={type:"event";draft:Competition}|{type:"round";draft:Round}|{type:"boulder";draft:Boulder}|{type:"session";draft:SettingSession};
type Props={view:"builder"|"setting"};
function Panel({title,children,action}:{title:string;children:React.ReactNode;action?:React.ReactNode}){
  return <section className="plan-panel"><div className="plan-panel-title"><h2>{title}</h2>{action}</div>{children}</section>;
}
function Field({label,wide,children}:{label:string;wide?:boolean;children:React.ReactNode}){
  return <label className={wide?"plan-field wide":"plan-field"}>{label}{children}</label>;
}
function TextField({label,value,set,max=120,wide=false,placeholder=""}:{label:string;value:string;set:(s:string)=>void;max?:number;wide?:boolean;placeholder?:string}){
  return <Field label={label} wide={wide}><input value={value} maxLength={max} placeholder={placeholder} onChange={e=>set(e.target.value)}/></Field>;
}
function DateField({label,value,set,min}:{label:string;value:string;set:(s:string)=>void;min?:string}){
  return <Field label={label}><input type="date" value={value} min={min||"2000-01-01"} max="2100-12-31" onChange={e=>set(e.target.value)}/></Field>;
}
function NumberField({label,value,set,min,max}:{label:string;value:number;set:(n:number)=>void;min:number;max:number}){
  return <Field label={label}><input required type="number" min={min} max={max} step={1} value={value} onChange={e=>set(Number(e.target.value))}/></Field>;
}
function Notes({label,value,set,max=1000}:{label:string;value:string;set:(s:string)=>void;max?:number}){
  return <Field label={label} wide><textarea rows={3} value={value} maxLength={max} onChange={e=>set(e.target.value)}/></Field>;
}
export default function CompetitionPlanning({view}:Props){
  const [initial]=useState(loadWorkspace);
  const [workspace,setWorkspace]=useState(initial.workspace);
  const [storageIssue,setStorageIssue]=useState(initial.error);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [newOpen,setNewOpen]=useState(false);
  const [name,setName]=useState("");
  const [gym,setGym]=useState("Springs Climbing Center");
  const [start,setStart]=useState("");
  const [end,setEnd]=useState("");
  const [template,setTemplate]=useState("boulder");
  const [editor,setEditor]=useState<Editor|null>(null);
  const [roundFilter,setRoundFilter]=useState("all");
  const [stageFilter,setStageFilter]=useState("all");
  const [setterFilter,setSetterFilter]=useState("all");
  const [search,setSearch]=useState("");
  const [sort,setSort]=useState("number");
  const [mode,setMode]=useState("list");
  const [pendingImport,setPendingImport]=useState<Workspace|null>(null);
  const [pendingCsv,setPendingCsv]=useState<{competitionId:string;rows:Boulder[]}|null>(null);
  const importRef=useRef<HTMLInputElement>(null);
  const csvRef=useRef<HTMLInputElement>(null);
  const editorRef=useRef<HTMLFormElement>(null);
  const plan=workspace.competitions.find(p=>p.id===workspace.selectedId);
  useEffect(()=>{
    const sync=(event:StorageEvent)=>{
      if(event.key!==STORAGE_KEY&&event.key!==null)return;
      const next=loadWorkspace();setWorkspace(next.workspace);setStorageIssue(next.error);setEditor(null);
      setPendingCsv(null);setPendingImport(null);setNotice("Plans refreshed from another tab.");setError("");
    };
    window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync);
  },[]);
  useEffect(()=>{setEditor(null);setRoundFilter("all");setStageFilter("all");setSetterFilter("all");setSearch("");setPendingCsv(null);},[workspace.selectedId,view]);
  const editorType=editor?.type;
  useEffect(()=>{if(editorType)editorRef.current?.scrollIntoView({behavior:"smooth",block:"start"});},[editorType]);
  const clear=()=>{setError("");setNotice("");};
  function commit(next:Workspace,message:string,allowRecovery=false):boolean{
    try{
      if(storageIssue&&!allowRecovery)throw Error("Recover or back up the existing browser data before making changes.");
      const valid=validateWorkspace(next);
      localStorage.setItem(STORAGE_KEY,JSON.stringify(valid));
      setWorkspace(valid);setStorageIssue("");setError("");setNotice(message);return true;
    }catch(e){setError(errorText(e));return false;}
  }
  function changePlan(updated:Competition,message:string):boolean{
    return commit({...workspace,competitions:workspace.competitions.map(p=>p.id===updated.id?updated:p)},message);
  }
  function addCompetition(e:React.FormEvent){
    e.preventDefault();clear();
    if(!name.trim()){setError("Enter a competition name.");return;}
    const created=newCompetition(name.trim(),gym.trim(),start,end,template==="boulder");
    if(commit({...workspace,selectedId:created.id,competitions:[...workspace.competitions,created]},"Competition created.")){
      setNewOpen(false);setName("");setStart("");setEnd("");
    }
  }
  function duplicatePlan(){
    if(!plan)return;
    const fresh=newCompetition(plan.title+" (copy)",plan.gym,plan.start,plan.end,false);
    const rounds=plan.rounds.map(r=>({...r,id:newRound().id}));
    const roundMap=new Map(plan.rounds.map((r,i)=>[r.id,rounds[i].id]));
    const boulders=plan.boulders.map(b=>({...b,id:newBoulder(b.roundId,b.number).id,roundId:roundMap.get(b.roundId)!,status:"Planned" as Stage,date:"",setter:"",notes:""}));
    const copy={...fresh,divisions:plan.divisions,notes:plan.notes,rounds,boulders,sessions:[]};
    commit({...workspace,selectedId:copy.id,competitions:[...workspace.competitions,copy]},"Copied competition configuration and boulders; assignments, dates, and progress reset.");
  }
  function exportBackup(){
    download("scc-competition-plans.json",JSON.stringify(workspace,null,2),"application/json");
    setNotice("Backup exported. Keep a copy outside this browser.");
  }
  function exportSelected(){
    if(!plan)return;
    download(filename(plan.title)+".json",JSON.stringify({version:1,selectedId:plan.id,competitions:[plan]},null,2),"application/json");
    setNotice("Competition exported.");
  }
  async function readBackup(file:File|undefined){
    clear();setPendingImport(null);
    if(!file)return;
    try{
      if(file.size>4*1024*1024)throw Error("Backup exceeds 4 MB.");
      setPendingImport(validateWorkspace(JSON.parse(await file.text())));
    }catch(e){setError(errorText(e));}
    finally{if(importRef.current)importRef.current.value="";}
  }
  async function readCsv(file:File|undefined){
    clear();setPendingCsv(null);
    if(!file||!plan)return;
    try{
      if(file.size>2*1024*1024)throw Error("CSV exceeds 2 MB.");
      setPendingCsv({competitionId:plan.id,rows:importRouteCsv(plan,await file.text())});
    }catch(e){setError(errorText(e));}
    finally{if(csvRef.current)csvRef.current.value="";}
  }
  function saveEditor(e:React.FormEvent){
    e.preventDefault();if(!editor||!plan)return;clear();
    let updated:Competition=plan;
    if(editor.type==="event")updated={...editor.draft,title:editor.draft.title.trim()};
    if(editor.type==="round"){
      const draft={...editor.draft,name:editor.draft.name.trim()};const existing=plan.rounds.some(r=>r.id===draft.id);
      updated={...plan,rounds:existing?plan.rounds.map(r=>r.id===draft.id?draft:r):[...plan.rounds,draft]};
    }
    if(editor.type==="boulder"){
      const draft={...editor.draft,number:editor.draft.number.trim()};const existing=plan.boulders.some(b=>b.id===draft.id);
      updated={...plan,boulders:existing?plan.boulders.map(b=>b.id===draft.id?draft:b):[...plan.boulders,draft]};
    }
    if(editor.type==="session"){
      const draft=editor.draft;const existing=plan.sessions.some(s=>s.id===draft.id);
      updated={...plan,sessions:existing?plan.sessions.map(s=>s.id===draft.id?draft:s):[...plan.sessions,draft]};
    }
    if(changePlan(updated,"Saved locally."))setEditor(null);
  }
  function addGenerated(round:Round){
    if(!plan)return;
    const rows=generateBoulders(plan,round);
    if(!rows.length){setNotice("This round already has its planned number of boulders.");return;}
    changePlan({...plan,boulders:[...plan.boulders,...rows]},rows.length+" boulders added.");
  }
  const setBoulderStatus=(b:Boulder,status:Stage)=>{
    if(plan)changePlan({...plan,boulders:plan.boulders.map(existing=>existing.id===b.id?{...existing,status}:existing)},"Status saved.");
  };
  function removeBoulder(b:Boulder){
    if(plan&&window.confirm("Remove boulder "+b.number+" from the local plan? Export a backup first if you need to retain it.")){
      changePlan({...plan,boulders:plan.boulders.filter(x=>x.id!==b.id)},"Boulder removed.");setEditor(null);
    }
  }
  const settingRows=useMemo(()=>{
    if(!plan)return [];
    const q=search.trim().toLowerCase();
    return plan.boulders.filter(b=>(roundFilter==="all"||b.roundId===roundFilter)&&(stageFilter==="all"||b.status===stageFilter)&&
      (setterFilter==="all"||(setterFilter==="unassigned"?!b.setter:b.setter===setterFilter))&&
      [b.number,b.wall,b.color,b.grade,b.style,b.setter,b.holds,b.notes].join(" ").toLowerCase().includes(q))
      .sort((a,b)=>{
        if(sort==="date")return (a.date||"9999").localeCompare(b.date||"9999")||a.number.localeCompare(b.number,undefined,{numeric:true});
        if(sort==="setter")return (a.setter||"~").localeCompare(b.setter||"~")||a.number.localeCompare(b.number,undefined,{numeric:true});
        if(sort==="status")return stages.indexOf(a.status)-stages.indexOf(b.status);
        const ri=(r:string)=>plan.rounds.findIndex(x=>x.id===r);
        return ri(a.roundId)-ri(b.roundId)||a.number.localeCompare(b.number,undefined,{numeric:true});
      });
  },[plan,sort,search,roundFilter,stageFilter,setterFilter]);
  const ready=plan?.boulders.filter(b=>b.status==="Ready").length||0;
  const expected=plan?.rounds.reduce((sum,r)=>sum+r.boulders,0)||0;
  const setters=Array.from(new Set(plan?.boulders.map(b=>b.setter).filter(Boolean)||[])).sort();
  const summaryDate=plan?.start?dateLabel(plan.start)+(plan.end&&plan.end!==plan.start?" to "+dateLabel(plan.end):""):"Date TBD";
  const openEditor=(value:Editor)=>{clear();setNewOpen(false);setEditor(value);};
  const statusClass=(value:Stage)=>value==="Ready"?"ready":value==="Needs changes"?"attention":value==="Planned"?"planned":"working";
  function boulderCard(b:Boulder){
    return <article className="boulder-card" key={b.id}><div className="boulder-head"><strong>{b.number} · {plan?.rounds.find(r=>r.id===b.roundId)?.name}</strong><span className={"plan-status "+statusClass(b.status)}>{b.status}</span></div>
      <div className="boulder-meta">{[b.wall,b.color,b.grade,b.style].filter(Boolean).join(" · ")||"Wall, color, and grade not assigned"}</div>
      <div className="boulder-meta">{b.setter||"Unassigned"}{b.date?" · "+dateLabel(b.date):""}</div>
      {b.holds&&<p className="boulder-meta">Holds: {b.holds}</p>}
      <div className="boulder-actions"><select aria-label={"Status for boulder "+b.number+" in "+plan?.rounds.find(r=>r.id===b.roundId)?.name} value={b.status} onChange={e=>setBoulderStatus(b,e.target.value as Stage)}>{stages.map(s=><option key={s}>{s}</option>)}</select>
      <button className="btn tiny" onClick={()=>openEditor({type:"boulder",draft:{...b}})}>Edit</button></div>
    </article>;
  }
  return <div className="directory planning-workspace">
    <header className="directory-header"><h1>{view==="builder"?"Competition builder":"Routesetting dashboard"}</h1><p>{view==="builder"?"Configure competition rounds, divisions, scoring rules, and schedules before event day.":"Assign boulders, coordinate setting sessions, and track progress through forerunning."}</p></header>
    <div className="planning-local"><span className="local-dot" aria-hidden="true"/> Local workspace <span className="small">Saved in this browser, not shared online. Export backups before clearing site data or changing devices.</span></div>
    <div className="plan-workspace-tools"><Field label="Competition"><select value={workspace.selectedId} onChange={e=>{commit({...workspace,selectedId:e.target.value},"Competition selected.");}}>
      {!workspace.competitions.length&&<option value="">No competitions yet</option>}{workspace.competitions.map(p=><option key={p.id} value={p.id}>{p.title}{p.status==="Archived"?" (archived)":""}</option>)}</select></Field>
      <button className="btn primary" onClick={()=>{clear();setNewOpen(!newOpen);setEditor(null);}}>New Competition</button>
      <button className="btn" onClick={exportBackup} disabled={!workspace.competitions.length}>Export JSON Backup</button>
      <button className="btn" onClick={()=>importRef.current?.click()}>Import JSON</button>
      <input type="file" accept=".json,application/json" ref={importRef} hidden onChange={e=>void readBackup(e.target.files?.[0])}/>
    </div>
    {storageIssue&&<div role="alert" className="plan-message problem">{storageIssue}<div className="link-row"><button className="btn" onClick={()=>{try{download("scc-original-browser-data.txt",localStorage.getItem(STORAGE_KEY)||"","text/plain");}catch(e){setError(errorText(e));}}}>Download Original Data</button><button className="btn" onClick={()=>{if(window.confirm("Replace unreadable browser data with an empty workspace?"))commit(emptyWorkspace(),"Workspace reset.",true);}}>Reset Workspace</button></div></div>}
    {error&&<p role="alert" className="plan-message problem">{error}</p>}{notice&&<p role="status" className="plan-message">{notice}</p>}
    {pendingImport&&<div className="plan-confirm"><strong>Import {pendingImport.competitions.length} competition{pendingImport.competitions.length===1?"":"s"}</strong><p>Merge by competition ID (matching plans will be replaced), or replace all local plans. Export a backup first if needed.</p><div className="link-row"><button className="btn primary" onClick={()=>{const ids=new Set(pendingImport.competitions.map(p=>p.id));const next={...pendingImport,competitions:[...workspace.competitions.filter(p=>!ids.has(p.id)),...pendingImport.competitions]};if(commit(next,"Imported competition plans.",true))setPendingImport(null);}}>Merge Plans</button><button className="btn" onClick={()=>{if(window.confirm("Replace all current local plans with this backup?")&&commit(pendingImport,"Backup restored.",true))setPendingImport(null);}}>Replace All</button><button className="btn" onClick={()=>setPendingImport(null)}>Cancel</button></div></div>}
    {newOpen&&<form className="plan-editor" onSubmit={addCompetition}><h2>New Competition</h2><div className="plan-form-grid">
      <Field label="Competition name" wide><input autoFocus required maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Battle of Brawn 2027"/></Field>
      <TextField label="Gym" value={gym} set={setGym}/><Field label="Starting template"><select value={template} onChange={e=>setTemplate(e.target.value)}><option value="boulder">Bouldering: citizens qualifiers and open finals</option><option value="blank">Blank plan</option></select></Field>
      <DateField label="Start date" value={start} set={setStart}/><DateField label="End date" value={end} set={setEnd} min={start}/>
      </div><p className="small">Template values are editable planning defaults, not official scoring rules or results.</p><div className="link-row"><button className="btn primary" type="submit">Create Competition</button><button className="btn" type="button" onClick={()=>setNewOpen(false)}>Cancel</button></div></form>}
    {!plan&&!newOpen&&<div className="plan-empty"><h2>Create Your First Competition</h2><p>Start with a bouldering template or build a blank competition. The same plan is available in both tools.</p><button className="btn primary" onClick={()=>setNewOpen(true)}>New Competition</button></div>}
    {plan&&<>
      <div className="plan-overview"><div><h2>{plan.title}</h2><p>{[plan.gym,summaryDate].filter(Boolean).join(" · ")}</p><span className="plan-status">{plan.status}</span></div><div className="link-row"><a className="btn" href={view==="builder"?"#routesetting/overview":"#competition-builder/overview"}>{view==="builder"?"Open routesetting dashboard":"Open competition builder"}</a><button className="btn" onClick={exportSelected}>Export This Plan</button><button className="btn" onClick={()=>window.print()}>Print</button></div></div>
      <div className="plan-metrics"><div><span>Rounds</span><strong>{plan.rounds.length}</strong></div><div><span>Boulders recorded / planned</span><strong>{plan.boulders.length} / {expected}</strong></div><div><span>Ready</span><strong>{ready} / {plan.boulders.length}</strong></div><div><span>Unassigned</span><strong>{plan.boulders.filter(b=>!b.setter).length}</strong></div></div>
      {editor&&<form className="plan-editor" ref={editorRef} onSubmit={saveEditor}>
        <h2>{editor.type==="event"?"Edit competition":editor.type==="round"?"Round configuration":editor.type==="boulder"?"Boulder details":"Setting session"}</h2>
        {editor.type==="event"&&(()=>{const d=editor.draft;const edit=(patch:Partial<Competition>)=>setEditor({type:"event",draft:{...d,...patch}});return <div className="plan-form-grid">
          <Field label="Competition name" wide><input required value={d.title} maxLength={120} onChange={e=>edit({title:e.target.value})}/></Field><TextField label="Gym" value={d.gym} set={gym=>edit({gym})}/>
          <Field label="Status"><select value={d.status} onChange={e=>edit({status:e.target.value as EventState})}>{eventStates.map(s=><option key={s}>{s}</option>)}</select></Field>
          <DateField label="Start date" value={d.start} set={start=>edit({start})}/><DateField label="End date" value={d.end} set={end=>edit({end})} min={d.start}/>
          <TextField wide label="Divisions / categories" value={d.divisions} set={divisions=>edit({divisions})} max={500} placeholder="Recreational, Intermediate, Advanced, Open"/>
          <Notes label="Event rules, logistics, and notes" value={d.notes} set={notes=>edit({notes})} max={2000}/></div>})()}
        {editor.type==="round"&&(()=>{const d=editor.draft;const edit=(patch:Partial<Round>)=>setEditor({type:"round",draft:{...d,...patch}});return <div className="plan-form-grid">
          <Field label="Round name"><input required maxLength={120} value={d.name} onChange={e=>edit({name:e.target.value})}/></Field><Field label="Scoring format"><select value={d.format} onChange={e=>edit({format:e.target.value as Format})}>{formats.map(f=><option key={f}>{f}</option>)}</select></Field>
          <NumberField label="Number of boulders" value={d.boulders} set={boulders=>edit({boulders,counted:Math.min(d.counted,boulders)})} min={1} max={200}/>
          <NumberField label="Boulders counted toward score" value={d.counted} set={counted=>edit({counted})} min={1} max={Math.max(1,d.boulders)}/>
          <div><NumberField label="Time limit (minutes)" value={d.minutes} set={minutes=>edit({minutes})} min={1} max={1440}/><span className="duration-hint">{durationLabel(d.minutes)}</span></div>
          <TextField label="Round divisions (optional)" value={d.divisions} set={divisions=>edit({divisions})} max={500} placeholder="All divisions if blank"/>
          <DateField label="Round date" value={d.date} set={date=>edit({date})}/><Field label="Start time (MT)"><input type="time" value={d.time} onChange={e=>edit({time:e.target.value})}/></Field>
          <TextField wide label="Tie-break procedure" value={d.tieBreak} set={tieBreak=>edit({tieBreak})} max={500}/>
          <Notes label="Scoring rules and judge instructions" value={d.rules} set={rules=>edit({rules})} max={2000}/>
          </div>})()}
        {editor.type==="boulder"&&(()=>{const d=editor.draft;const edit=(patch:Partial<Boulder>)=>setEditor({type:"boulder",draft:{...d,...patch}});return <div className="plan-form-grid">
          <Field label="Round"><select value={d.roundId} onChange={e=>edit({roundId:e.target.value})}>{plan.rounds.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
          <Field label="Boulder number"><input required maxLength={32} value={d.number} onChange={e=>edit({number:e.target.value})}/></Field>
          <TextField label="Wall / sector" value={d.wall} set={wall=>edit({wall})} placeholder="e.g. Cave, Slab, Main wall"/>
          <TextField label="Hold color" value={d.color} set={color=>edit({color})} max={80}/>
          <TextField label="Target grade" value={d.grade} set={grade=>edit({grade})} max={80} placeholder="e.g. V4–V5"/>
          <Field label="Style"><input maxLength={120} list="boulder-styles" value={d.style} onChange={e=>edit({style:e.target.value})}/><datalist id="boulder-styles">{gradeOptions.map(s=><option key={s} value={s}/>)}</datalist></Field>
          <TextField label="Assigned setter" value={d.setter} set={setter=>edit({setter})}/><DateField label="Scheduled setting date" value={d.date} set={date=>edit({date})}/>
          <Field label="Progress"><select value={d.status} onChange={e=>edit({status:e.target.value as Stage})}>{stages.map(s=><option key={s}>{s}</option>)}</select></Field>
          <NumberField label="Planned points (if applicable)" value={d.points} set={points=>edit({points})} min={0} max={100000}/>
          <TextField wide label="Hold sets / volumes" value={d.holds} set={holds=>edit({holds})} max={500}/>
          <Notes label="Forerunning notes / required changes" value={d.notes} set={notes=>edit({notes})}/>
          </div>})()}
        {editor.type==="session"&&(()=>{const d=editor.draft;const edit=(patch:Partial<SettingSession>)=>setEditor({type:"session",draft:{...d,...patch}});return <div className="plan-form-grid">
          <Field label="Date"><input required type="date" value={d.date} onChange={e=>edit({date:e.target.value})}/></Field><TextField label="Assigned setters" value={d.setters} set={setters=>edit({setters})} max={500}/>
          <Field label="Start time (MT)"><input type="time" value={d.start} onChange={e=>edit({start:e.target.value})}/></Field><Field label="End time (MT)"><input type="time" value={d.end} onChange={e=>edit({end:e.target.value})}/></Field>
          <Notes label="Tasks / wall access" value={d.task} set={task=>edit({task})}/></div>})()}
        <div className="link-row"><button className="btn primary" type="submit">Save Changes</button><button className="btn" type="button" onClick={()=>setEditor(null)}>Cancel</button>
          {editor.type==="boulder"&&plan.boulders.some(b=>b.id===editor.draft.id)&&<button className="btn" type="button" onClick={()=>removeBoulder(editor.draft as Boulder)}>Remove Boulder</button>}
          {editor.type==="round"&&plan.rounds.some(r=>r.id===editor.draft.id)&&<button className="btn" type="button" disabled={plan.boulders.some(b=>b.roundId===editor.draft.id)} onClick={()=>{if(window.confirm("Remove this round?")){changePlan({...plan,rounds:plan.rounds.filter(r=>r.id!==editor.draft.id)},"Round removed.");setEditor(null);}}}>Remove Empty Round</button>}
          {editor.type==="session"&&plan.sessions.some(s=>s.id===editor.draft.id)&&<button className="btn" type="button" onClick={()=>{if(window.confirm("Remove this setting session?")){changePlan({...plan,sessions:plan.sessions.filter(s=>s.id!==editor.draft.id)},"Session removed.");setEditor(null);}}}>Remove Session</button>}
        </div>
      </form>}
      {view==="builder"?<>
        <Panel title="Event Details" action={<button className="btn tiny" onClick={()=>openEditor({type:"event",draft:{...plan}})}>Edit Details</button>}>
          <dl className="plan-details"><div><dt>Gym</dt><dd>{plan.gym||"Not assigned"}</dd></div><div><dt>Dates</dt><dd>{summaryDate}</dd></div><div><dt>Divisions</dt><dd>{plan.divisions||"Not configured"}</dd></div></dl>{plan.notes&&<p className="plan-prewrap">{plan.notes}</p>}
          <div className="link-row"><button className="btn tiny" onClick={duplicatePlan}>Duplicate as New Competition</button></div>
        </Panel>
        <Panel title="Rounds and Scoring" action={<button className="btn primary" onClick={()=>openEditor({type:"round",draft:newRound("Round "+(plan.rounds.length+1),"Custom")})}>Add Round</button>}>
          <p className="small">Configure rules here for staff review. The existing finals projector and timer operate independently; these settings do not automatically change scoring or timers.</p>
          {!plan.rounds.length&&<p className="plan-empty-inline">No rounds configured.</p>}
          <div className="round-grid">{plan.rounds.map(r=>{const rows=plan.boulders.filter(b=>b.roundId===r.id);return <article className="round-card" key={r.id}>
            <div className="plan-panel-title"><h3>{r.name}</h3><button className="btn tiny" onClick={()=>openEditor({type:"round",draft:{...r}})}>Edit Round</button></div>
            <p className="round-format">{r.format}</p><dl className="plan-details"><div><dt>Boulders</dt><dd>{r.boulders} ({r.counted} counted)</dd></div><div><dt>Time limit</dt><dd>{durationLabel(r.minutes)}</dd></div><div><dt>Start</dt><dd>{dateLabel(r.date)} {timeLabel(r.time)}</dd></div><div><dt>Divisions</dt><dd>{r.divisions||"All"}</dd></div></dl>
            <p className="small">Tie-break: {r.tieBreak||"Not specified"}</p>{r.rules&&<p className="plan-prewrap">{r.rules}</p>}
            <div className="link-row"><span className="small">{rows.length} / {r.boulders} boulders planned</span><button className="btn tiny" disabled={rows.length>=r.boulders} onClick={()=>addGenerated(r)}>Generate Missing Boulders</button></div>
          </article>})}</div>
        </Panel>
        <Panel title="Competition-Day Utilities"><div className="resource-grid">
          <a className="resource-card" href="#finals/overview"><h3>Finals Projector</h3><p>Open the existing live score display.</p></a>
          <a className="resource-card" href="#timer/overview"><h3>Finals Timer</h3><p>Configure round timing independently.</p></a>
          <a className="resource-card" href="#raffle/overview"><h3>Raffle Generator</h3><p>Manage eligible entries and prizes.</p></a></div>
        </Panel>
      </>:<>
        <Panel title="Setting Schedule" action={<button className="btn tiny" onClick={()=>openEditor({type:"session",draft:newSession()})}>Add Session</button>}>
          {!plan.sessions.length&&<p className="plan-empty-inline">No setting sessions scheduled.</p>}
          <div className="session-list">{[...plan.sessions].sort((a,b)=>(a.date||"9999").localeCompare(b.date||"9999")||a.start.localeCompare(b.start)).map(s=><article className="setting-session" key={s.id}><div><strong>{dateLabel(s.date)}</strong><div className="small">{timeLabel(s.start)}{s.end?" to "+timeLabel(s.end):""}</div></div><div><strong>{s.setters||"Unassigned"}</strong><p className="plan-prewrap small">{s.task}</p></div><button className="btn tiny" onClick={()=>openEditor({type:"session",draft:{...s}})}>Edit Session</button></article>)}</div>
        </Panel>
        <Panel title="Boulder Progress">
          <div className="plan-progress" role="progressbar" aria-label="Ready boulders" aria-valuemin={0} aria-valuemax={Math.max(plan.boulders.length,1)} aria-valuenow={ready}><span style={{width:(plan.boulders.length?100*ready/plan.boulders.length:0)+"%"}}/></div>
          <div className="stage-summary">{stages.map(s=><button type="button" className={"stage-tile "+(stageFilter===s?"selected":"")} key={s} onClick={()=>setStageFilter(stageFilter===s?"all":s)}><span>{s}</span><strong>{plan.boulders.filter(b=>b.status===s).length}</strong></button>)}</div>
          {!plan.rounds.length?<p className="plan-empty-inline">Create a round in the <a href="#competition-builder/overview">competition builder</a> first.</p>:<>
            <div className="plan-toolbar"><button className="btn primary" onClick={()=>openEditor({type:"boulder",draft:newBoulder(roundFilter!=="all"?roundFilter:plan.rounds[0].id,"")})}>Add Boulder</button>
              <button className="btn" onClick={()=>{download(filename(plan.title)+"-routes.csv",routeCsv(plan),"text/csv;charset=utf-8");setNotice("Routesetting CSV exported.");}}>Export Routes CSV</button>
              <button className="btn" onClick={()=>csvRef.current?.click()}>Import Routes CSV</button><input hidden ref={csvRef} type="file" accept=".csv,text/csv" onChange={e=>void readCsv(e.target.files?.[0])}/>
              <details className="generate-menu"><summary className="btn">Generate Boulders</summary><div>{plan.rounds.map(r=><button key={r.id} className="btn tiny" onClick={()=>addGenerated(r)}>{r.name}: {Math.max(0,r.boulders-plan.boulders.filter(b=>b.roundId===r.id).length)} missing</button>)}</div></details>
            </div>
            {pendingCsv&&<div className="plan-confirm"><strong>Import route plan</strong><p>{pendingCsv.rows.length} boulders after import. Matching round and boulder numbers will be updated; other boulders are retained.</p><div className="link-row"><button className="btn primary" onClick={()=>{if(plan.id===pendingCsv.competitionId&&changePlan({...plan,boulders:pendingCsv.rows},"CSV imported."))setPendingCsv(null);}}>Apply CSV Changes</button><button className="btn" onClick={()=>setPendingCsv(null)}>Cancel</button></div></div>}
            <div className="plan-filters">
              <Field label="Search"><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Boulder, wall, grade, setter…"/></Field>
              <Field label="Round"><select value={roundFilter} onChange={e=>setRoundFilter(e.target.value)}><option value="all">All rounds</option>{plan.rounds.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
              <Field label="Status"><select value={stageFilter} onChange={e=>setStageFilter(e.target.value)}><option value="all">All statuses</option>{stages.map(s=><option key={s}>{s}</option>)}</select></Field>
              <Field label="Setter"><select value={setterFilter} onChange={e=>setSetterFilter(e.target.value)}><option value="all">All setters</option><option value="unassigned">Unassigned</option>{setters.map(s=><option key={s}>{s}</option>)}</select></Field>
              <Field label="Sort"><select value={sort} onChange={e=>setSort(e.target.value)}><option value="number">Round / number</option><option value="date">Setting date</option><option value="setter">Setter</option><option value="status">Progress</option></select></Field>
              <Field label="View"><select value={mode} onChange={e=>setMode(e.target.value)}><option value="list">Boulder list</option><option value="board">Progress board</option></select></Field>
            </div>
            <p className="small" aria-live="polite">{settingRows.length} of {plan.boulders.length} boulders</p>
            {mode==="list"?<div className="boulder-grid">{settingRows.map(boulderCard)}</div>:<div className="setting-board">{stages.filter(s=>stageFilter==="all"||stageFilter===s).map(s=><section className="stage-column" key={s}><h3>{s} <span>{settingRows.filter(b=>b.status===s).length}</span></h3>{settingRows.filter(b=>b.status===s).map(boulderCard)}</section>)}</div>}
            {!settingRows.length&&<p className="plan-empty-inline">{plan.boulders.length?"No boulders match these filters.":"Add boulders or generate them from the configured rounds."}</p>}
          </>}
        </Panel>
        <Panel title="Grade and Wall Distribution"><div className="distribution-grid">{(["grade","wall","style"] as const).map(field=>{const counts=new Map<string,number>();plan.boulders.forEach(b=>{const key=b[field].trim()||"Unassigned";counts.set(key,(counts.get(key)||0)+1);});return <div className="distribution-card" key={field}><h3>{field==="grade"?"Target grade":field==="wall"?"Wall / sector":"Style"}</h3>{Array.from(counts.entries()).sort((a,b)=>a[0].localeCompare(b[0],undefined,{numeric:true})).map(([label,count])=><div className="distribution-row" key={label}><span>{label}</span><div><i style={{width:(100*count/Math.max(plan.boulders.length,1))+"%"}}/></div><strong>{count}</strong></div>)}{!counts.size&&<p className="small">No boulders yet.</p>}</div>})}</div></Panel>
      </>}
    </>}
    <details className="planning-help"><summary>Backup and Sharing Instructions</summary><p>Use JSON to transfer a complete competition or all local plans. Use CSV to exchange boulder assignments in Google Sheets or Excel, then import it using the exported column headings. Imported CSV rows match by round name and boulder number. Files can contain staff assignments, so share them only with authorized colleagues. This workspace does not publish anything to the public community board.</p><p>Free hosting serves the tool; your browser stores the data. Keep a JSON backup before each competition. The local plan is not a shared live leaderboard, and clearing browser data removes the local copy.</p></details>
  </div>;
}
