import React,{useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import {act} from "react-dom/test-utils";
import SponsorPicker,{SponsorFooter,readSponsors,saveSponsors} from "./SponsorPicker";

const key="scc.scorecard.sponsors.v1";
const ids=selector=>Array.from(document.querySelectorAll(selector),el=>el.dataset.sponsorId);
function assertOrder(order){
 expect(ids(".sponsor-order-row")).toEqual(order);
 expect(ids(".paper-sponsor-item")).toEqual(order);
 expect(readSponsors().selected).toEqual(order);
}
function Harness(){
 const [settings,setSettings]=useState(readSponsors);
 useEffect(()=>saveSponsors(settings),[settings]);
 return <><SponsorPicker s={settings} update={patch=>setSettings(old=>({...old,...patch}))}/><SponsorFooter s={settings}/></>;
}
function click(button){act(()=>button.click())}
function drag(source,target){
 const transfer={effectAllowed:"",dropEffect:"",setData:jest.fn()};
 const fire=(el,type)=>{const event=new Event(type,{bubbles:true,cancelable:true});Object.defineProperty(event,"dataTransfer",{value:transfer});act(()=>el.dispatchEvent(event))};
 fire(source,"dragstart");
 fire(target,"dragover");
 fire(target,"drop");
 fire(source,"dragend");
}
test("alphabetical, keyboard, and drag order all update print footer and saved settings",()=>{
 localStorage.setItem(key,JSON.stringify({enabled:true,selected:["bent","arcteryx","tension"],custom:[],overrides:{}}));
 const host=document.createElement("div");document.body.appendChild(host);
 const root=createRoot(host);
 global.IS_REACT_ACT_ENVIRONMENT=true;
 try{
  act(()=>root.render(<Harness/>));
  assertOrder(["arcteryx","tension","bent"]); // old drafts retain the visual order
  click(Array.from(host.querySelectorAll("button")).find(el=>el.textContent==="Alphabetize A to Z"));
  assertOrder(["arcteryx","bent","tension"]);
  click(host.querySelector('[aria-label="Move Arc\'teryx down"]'));
  assertOrder(["bent","arcteryx","tension"]);
  const source=host.querySelector('.sponsor-order-row[data-sponsor-id="tension"]');
  const target=host.querySelector('.sponsor-order-row[data-sponsor-id="bent"]');
  expect(source.draggable).toBe(true);
  drag(source,target);
  assertOrder(["tension","bent","arcteryx"]);
  expect(host.querySelector('[aria-label="Move Tension Climbing up"]').disabled).toBe(true);
  expect(host.querySelector('[aria-label="Move Arc\'teryx down"]').disabled).toBe(true);
 }finally{
  act(()=>root.unmount());host.remove();localStorage.removeItem(key);delete global.IS_REACT_ACT_ENVIRONMENT;
 }
});
