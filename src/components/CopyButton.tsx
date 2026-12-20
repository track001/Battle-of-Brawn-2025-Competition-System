import React, { useEffect, useRef, useState } from "react";

export default function CopyButton({ text, label="Copy Link", tiny=false }: { text:string; label?:string; tiny?:boolean }) {
  const [status,setStatus] = useState<"idle"|"copied"|"manual">("idle");
  const fallback = useRef<HTMLTextAreaElement>(null);
  useEffect(()=>{setStatus("idle");},[text]);
  useEffect(()=>{if(status==="manual"){fallback.current?.focus();fallback.current?.select();}if(status==="copied"){const id=window.setTimeout(()=>setStatus("idle"),2400);return()=>window.clearTimeout(id);}},[status]);
  async function copy() {
    try { if(!navigator.clipboard) throw new Error("Clipboard unavailable"); await navigator.clipboard.writeText(text); setStatus("copied"); }
    catch { setStatus("manual"); }
  }
  return <span className="copy-widget"><button type="button" className={"btn"+(tiny?" tiny":"")} onClick={()=>void copy()}>{status==="copied"?"Copied":label}</button><span className="sr-only" role="status">{status==="copied"?"Copied to clipboard":status==="manual"?"Select and copy the text below":""}</span>{status==="manual"&&<textarea className="copy-fallback" ref={fallback} readOnly value={text} aria-label="Text to copy manually" rows={text.includes("\n")?8:2}/>}</span>;
}
