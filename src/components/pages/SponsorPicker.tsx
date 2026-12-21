import React,{useState} from "react";
import {alphabetizeSponsors,moveSponsor,normalizeSponsorOrder,orderedSponsors} from "../../lib/sponsorOrder";

type Crop=[number,number,number,number];
type Sponsor={id:string;name:string;crop?:Crop;image?:string;asset?:string};
export type SponsorSettings={enabled:boolean;selected:string[];custom:Sponsor[];overrides:Record<string,string>};
const KEY="scc.scorecard.sponsors.v1";
const SHEET=process.env.PUBLIC_URL+"/sponsor-reference.webp";
// Cropped from the supplied SCC sponsor sheet. The unidentifiable pale mark is omitted.
const PREVIOUS:Sponsor[]=[
 {id:"arcteryx",name:"Arc'teryx",crop:[212,38,375,235]},
 {id:"essential",name:"Essential Climbing",crop:[225,343,168,62]},
 {id:"foothills",name:"Foothills Dental",crop:[405,309,175,132]},
 {id:"goatpatch",name:"Goat Patch Brewing Co.",crop:[220,498,177,123]},
 {id:"rockrimmon",name:"Rockrimmon Chiropractic",crop:[420,510,151,80]},
 {id:"tension",name:"Tension Climbing",crop:[235,701,150,76]},
 {id:"bent",name:"BENT",crop:[400,690,186,105]},
 {id:"escape",name:"Escape Climbing",crop:[220,894,180,61]},
 {id:"innersmiles",name:"Inner Smiles Orthodontics",crop:[405,849,181,146]},
 {id:"organic",name:"Organic Climbing USA",crop:[225,1074,172,68]},
 {id:"baselisk",name:"Baselisk",crop:[224,1233,172,78]},
 {id:"secret",name:"SECRET Holds (Warsaw, Poland)",asset:process.env.PUBLIC_URL+"/secret-holds.webp"}
];
const validImage=(x:unknown):x is string=>typeof x==="string"&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x)&&x.length<500000;
export function readSponsors():SponsorSettings{
 const empty:SponsorSettings={enabled:false,selected:[],custom:[],overrides:{}};
 try{
  const raw=JSON.parse(localStorage.getItem(KEY)||"null");
  if(!raw)return empty;
  const custom:Sponsor[]=Array.isArray(raw.custom)?raw.custom.filter((x:Sponsor)=>typeof x.id==="string"&&typeof x.name==="string"&&validImage(x.image)).slice(0,20):[];
  const overrides:Record<string,string>={};
  for(const item of PREVIOUS)if(validImage(raw.overrides?.[item.id]))overrides[item.id]=raw.overrides[item.id];
  return {enabled:raw.enabled===true,selected:normalizeSponsorOrder([...PREVIOUS,...custom],raw.selected,raw.orderVersion!==1),custom,overrides};
 }catch{return empty}
}
export function saveSponsors(settings:SponsorSettings){localStorage.setItem(KEY,JSON.stringify({...settings,orderVersion:1}))}
const sponsors=(s:SponsorSettings)=>[...PREVIOUS.map(x=>({...x,image:s.overrides[x.id]})),...s.custom];
function SponsorArt({s}:{s:Sponsor}){
 if(s.image||s.asset)return <img className="sponsor-upload-art" src={s.image||s.asset} alt={s.name}/>;
 if(s.crop){const [x,y,w,h]=s.crop;return <span className="sponsor-crop" role="img" aria-label={s.name} style={{aspectRatio:w+"/"+h,width:"min(100%, "+(46*w/h)+"px)"}}><img alt="" src={SHEET} style={{width:(716/w*100)+"%",left:(-x/w*100)+"%",top:(-y/h*100)+"%"}}/></span>}
 return <span className="sponsor-name-art">{s.name}</span>;
}
export function SponsorFooter({s}:{s:SponsorSettings}){
 const selected=orderedSponsors(sponsors(s),s.selected);
 if(!s.enabled||!selected.length)return null;
 return <footer className="paper-sponsors"><strong>Supported by</strong><div className="paper-sponsor-grid">{selected.map(x=><div key={x.id} data-sponsor-id={x.id} className="paper-sponsor-item"><SponsorArt s={x}/></div>)}</div></footer>;
}
// Convert a raster logo on-device. Remove a uniform, edge-connected background;
// if the remaining logo is predominantly white, convert those light pixels to dark ink.
export async function prepareLogo(file:File,mode:"auto"|"original"|"black"):Promise<string>{
 if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>10*1024*1024)throw new Error("Choose a PNG, JPG, or WebP image under 10 MB.");
 const url=URL.createObjectURL(file);const img=new Image();
 try{
  await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(new Error("That image could not be opened."));img.src=url});
  const scale=Math.min(1,360/img.naturalWidth,200/img.naturalHeight),w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
  const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Image processing is unavailable.");
  ctx.drawImage(img,0,0,w,h);
  if(mode==="original")return canvas.toDataURL("image/png");
  const data=ctx.getImageData(0,0,w,h);const a=data.data;
  const corners=[0,(w-1)*4,(h-1)*w*4,(w*h-1)*4];
  const dist=(i:number,j:number)=>Math.max(Math.abs(a[i]-a[j]),Math.abs(a[i+1]-a[j+1]),Math.abs(a[i+2]-a[j+2]));
  const edge=corners.find(i=>a[i+3]>240&&corners.filter(j=>a[j+3]>240&&dist(i,j)<28).length>=3);
  if(edge!==undefined){
   const bg=[a[edge],a[edge+1],a[edge+2]];
   const visited=new Uint8Array(w*h),queue:number[]=[];
   const push=(p:number)=>{if(visited[p])return;visited[p]=1;const i=p*4;if(a[i+3]<15||Math.max(Math.abs(a[i]-bg[0]),Math.abs(a[i+1]-bg[1]),Math.abs(a[i+2]-bg[2]))<=36){queue.push(p);a[i+3]=0}};
   for(let x=0;x<w;x++){push(x);push((h-1)*w+x)}for(let y=0;y<h;y++){push(y*w);push(y*w+w-1)}
   for(let k=0;k<queue.length;k++){const p=queue[k],x=p%w,y=Math.floor(p/w);if(x>0)push(p-1);if(x<w-1)push(p+1);if(y>0)push(p-w);if(y<h-1)push(p+w)}
  }
  let visible=0,light=0;
  for(let i=0;i<a.length;i+=4)if(a[i+3]>64){visible++;if(Math.min(a[i],a[i+1],a[i+2])>185)light++}
  if(!visible)throw new Error("The logo disappeared during background removal. Try Keep original, or a transparent logo.");
  const whiteMark=light/visible>.55;
  // White lettering on transparent or dark-background marks must remain visible on paper.
  const removedDarkBg=edge!==undefined&&Math.max(a[edge],a[edge+1],a[edge+2])<100;
  const whiteOnTransparent=edge===undefined&&light>0;
  if(mode==="black"||whiteMark||removedDarkBg||whiteOnTransparent)for(let i=0;i<a.length;i+=4){if(mode==="black"||Math.min(a[i],a[i+1],a[i+2])>160){a[i]=0;a[i+1]=0;a[i+2]=0}}
  ctx.putImageData(data,0,0);
  // Trim transparent margins so the logo prints at a useful size.
  let x0=w,y0=h,x1=-1,y1=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[(y*w+x)*4+3]>32){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  if(x1>=x0&&y1>=y0){const out=document.createElement("canvas");out.width=x1-x0+1;out.height=y1-y0+1;out.getContext("2d")?.drawImage(canvas,x0,y0,out.width,out.height,0,0,out.width,out.height);return out.toDataURL("image/png")}
  return canvas.toDataURL("image/png");
 }finally{URL.revokeObjectURL(url)}
}
export default function SponsorPicker({s,update}:{s:SponsorSettings;update:(p:Partial<SponsorSettings>)=>void}){
 const [target,setTarget]=useState("new");const [name,setName]=useState("");const [mode,setMode]=useState<"auto"|"original"|"black">("auto");const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 const all=sponsors(s);
 const ordered=orderedSponsors(all,s.selected);
 const [dragging,setDragging]=useState<string|null>(null);
 const [dropTarget,setDropTarget]=useState<string|null>(null);
 const [orderNotice,setOrderNotice]=useState("");
 function reorder(id:string,index:number){
  const current=ordered.findIndex(item=>item.id===id);
  if(current<0||index<0||index>=ordered.length||current===index)return;
  update({selected:moveSponsor(ordered.map(item=>item.id),id,index)});
  setOrderNotice(ordered[current].name+" moved to position "+(index+1)+".");
 }
 function sortAlphabetically(){
  update({selected:alphabetizeSponsors(all,s.selected)});
  setOrderNotice("Selected sponsors sorted A to Z.");
 }
 function finishDrag(){setDragging(null);setDropTarget(null)}

 function toggle(id:string,checked:boolean){update({...(checked?{enabled:true}:{}),selected:checked?Array.from(new Set([...s.selected,id])):s.selected.filter(x=>x!==id)})}
 async function upload(file:File){
  if(target==="new"&&s.custom.length>=20){setMessage("Maximum 20 custom sponsors. Remove a custom entry before adding another.");return}
  setBusy(true);setMessage("");
  try{const img=await prepareLogo(file,mode);
   if(target==="new"){const id="custom-"+Date.now()+"-"+Math.random().toString(36).slice(2,8);update({enabled:true,custom:[...s.custom,{id,name:(name.trim()||file.name.replace(/\.[^.]+$/,"").replace(/[_-]+/g," ")).slice(0,100),image:img}],selected:[...s.selected,id]});setName("")}
   else if(PREVIOUS.some(x=>x.id===target)){update({enabled:true,overrides:{...s.overrides,[target]:img},selected:Array.from(new Set([...s.selected,target]))})}
   else{update({enabled:true,custom:s.custom.map(x=>x.id===target?{...x,image:img}:x),selected:Array.from(new Set([...s.selected,target]))})}
   setMessage("Logo added. Check the white-paper preview before printing.");
  }catch(e){setMessage(e instanceof Error?e.message:"Could not process image.")}finally{setBusy(false)}
 }
 return <section className="sponsor-picker" id="scorecard-sponsor-settings"><h3>Scorecard Sponsors</h3><label className="score-field check"><input type="checkbox" checked={s.enabled} onChange={e=>update({enabled:e.target.checked})}/> Show Selected Sponsors on Scorecard</label>
 <p className="small">Check confirmed sponsors or upload a logo below. Selecting a sponsor enables the footer automatically. Past sponsors are available as options, not automatic endorsements. Logos are saved in this browser.</p><div className="sponsor-checklist">{all.map(x=><div key={x.id} className={"sponsor-option"+(s.selected.includes(x.id)?" selected":"")}><label><input type="checkbox" checked={s.selected.includes(x.id)} onChange={e=>toggle(x.id,e.target.checked)}/><span className="sponsor-sample" aria-hidden="true"><SponsorArt s={x}/></span><span>{x.name}</span></label>{x.id.startsWith("custom-")&&<button className="sponsor-remove" type="button" onClick={()=>{if(target===x.id)setTarget("new");update({custom:s.custom.filter(y=>y.id!==x.id),selected:s.selected.filter(y=>y!==x.id)})}}>Remove Custom Entry</button>}</div>)}</div>
 <section className="sponsor-order-panel" aria-labelledby="sponsor-order-heading">
  <div className="sponsor-order-heading"><h4 id="sponsor-order-heading">Logo Print Order</h4><button type="button" className="btn tiny" disabled={ordered.length<2} onClick={sortAlphabetically}>Alphabetize A to Z</button></div>
  {ordered.length?<><p className="small">Drag logos to rearrange them, or use Move Up and Move Down. The scorecard preview and PDF use this order from left to right.</p>
  <ol className="sponsor-order-list">{ordered.map((item,index)=><li key={item.id} data-sponsor-id={item.id} className={"sponsor-order-row"+(dragging===item.id?" is-dragging":"")+(dropTarget===item.id&&dragging!==item.id?" is-drop-target":"")} draggable={ordered.length>1}
   onDragStart={event=>{event.dataTransfer.effectAllowed="move";event.dataTransfer.setData("text/plain",item.id);setDragging(item.id)}}
   onDragOver={event=>{if(dragging&&dragging!==item.id){event.preventDefault();event.dataTransfer.dropEffect="move";setDropTarget(item.id)}}}
   onDragLeave={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setDropTarget(current=>current===item.id?null:current)}}
   onDrop={event=>{event.preventDefault();if(dragging)reorder(dragging,index);finishDrag()}} onDragEnd={finishDrag}>
    <span className="sponsor-drag-grip" aria-hidden="true" title="Drag to reorder"><svg viewBox="0 0 16 20" width="16" height="20" fill="currentColor">{[4,10,16].map(y=><React.Fragment key={y}><circle cx="5" cy={y} r="1.5"/><circle cx="11" cy={y} r="1.5"/></React.Fragment>)}</svg></span>
    <span className="sponsor-order-position" aria-label={"Position "+(index+1)}>{index+1}</span>
    <span className="sponsor-sample sponsor-order-logo" aria-hidden="true"><SponsorArt s={item}/></span>
    <span className="sponsor-order-name">{item.name}</span>
    <div className="sponsor-order-buttons"><button type="button" className="btn tiny" disabled={index===0} aria-label={"Move "+item.name+" up"} onClick={()=>reorder(item.id,index-1)}>Up</button><button type="button" className="btn tiny" disabled={index===ordered.length-1} aria-label={"Move "+item.name+" down"} onClick={()=>reorder(item.id,index+1)}>Down</button></div>
  </li>)}</ol></>:<p className="small">Select sponsors above to arrange their logos.</p>}
  <span className="sponsor-order-announcement" role="status" aria-live="polite">{orderNotice}</span>
 </section>
 <div className="sponsor-upload-panel"><h4>Add a Sponsor or Replace a Logo</h4><div className="score-fields"><label className="score-field wide">Sponsor<select disabled={busy} value={target} onChange={e=>setTarget(e.target.value)}><option value="new">Add a new sponsor</option>{all.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label>{target==="new"&&<label className="score-field wide">Sponsor Name (Optional)<input value={name} maxLength={100} onChange={e=>setName(e.target.value)} disabled={busy} placeholder="Defaults to the filename"/></label>}<label className="score-field wide">Print Image Treatment<select value={mode} onChange={e=>setMode(e.target.value as typeof mode)} disabled={busy}><option value="auto">Automatic: remove solid background, darken light marks</option><option value="black">Black ink: remove solid background and use black</option><option value="original">Keep original image</option></select></label><label className="score-field wide">Upload Logo (PNG, JPG, or WebP)<input disabled={busy} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);e.target.value=""}}/></label></div><p className="small">The scorecard uses a white background. Automatic cleanup removes solid backgrounds and darkens white lettering. Use Black Ink for a single-color logo, or Keep Original if cleanup changes important details. Check the preview before printing.</p></div>
 {busy&&<p role="status">Preparing logo…</p>}{message&&<p role="status" className="small">{message}</p>}<p className="small">{s.selected.length} selected. {s.enabled?"Selected sponsors appear on the scorecard.":"Sponsor footer is turned off."}</p>
 </section>
}
