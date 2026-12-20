import React, { useEffect, useState } from "react";

export default function SectionShell({toc, children, standard}: {
  toc: Array<{id:string;label:string}>;
  children: React.ReactNode;
  standard?: React.ReactNode;
}) {
  const [hash,setHash] = useState(window.location.hash);
  useEffect(() => {
    const sync=()=>setHash(window.location.hash);
    window.addEventListener("hashchange",sync);
    return ()=>window.removeEventListener("hashchange",sync);
  },[]);
  const [route="", section="overview"] = hash.replace(/^#/,"").split("/");
  const active = toc.some(t=>t.id===section) ? section : toc[0]?.id;
  useEffect(()=>{
    const element=document.getElementById(active);
    if(element) {
      if(active==="overview") window.scrollTo(0,0);
      else element.scrollIntoView({block:"start"});
    }
  },[route,active]);
  return <div className="shell">
    <nav className="side" aria-label="Procedure contents">
      <div className="label">On this page</div>
      <ul className="toc">{toc.map(t=><li key={t.id}><a href={"#"+route+"/"+t.id} aria-current={active===t.id?"location":undefined}>{t.label}</a></li>)}</ul>
      <div className="mobile-toc"><label htmlFor="procedure-section">Jump to a section</label><select id="procedure-section" value={active} onChange={e=>{window.location.hash=route+"/"+e.target.value;}}>{toc.map(t=><option value={t.id} key={t.id}>{t.label}</option>)}</select></div>
      {standard&&<aside className="callout"><strong>Key requirements</strong>{standard}</aside>}
    </nav>
    <article className="doc">{children}</article>
  </div>;
}
