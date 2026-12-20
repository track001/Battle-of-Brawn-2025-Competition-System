import assert from "node:assert/strict";
import {parseRoster,parseDelimited,shirtStatus,eligibleToCheckIn,googleSheetId,wristbandPolicy} from "../src/lib/checkinLogic.ts";
const sheet=[
 ["Open Category","","","","","","Citizen Category"],
 ["Men's","","","Women's","","","Men's","","","","","Women's"],
 ["Name","Shirt Size","Email Address","Name","Shirt Size","Email Address","Name","Division","Session","Shirt Size","Email Address","Name","Division","Session","Shirt Size","Email Address"],
 ["Open Sample","L","discard@example.test","Open Sample 2","S","discard@example.test","Youth Sample","Youth","Wave 1","M","discard@example.test","Citizen Sample","Int","Wave 3","XL","discard@example.test"],
 ["Open Sample","L","","","","","","","","","","","","","",""]
];
let p=parseRoster(sheet);
assert.equal(p.rows.length,4);assert.equal(p.duplicates,1);assert.equal(p.rows[2].age_group,"Under 18");
assert.equal(p.rows[3].division,"Intermediate");assert.equal(p.rows[3].session,"Wave 3");
assert.equal(p.rows[0].round,"Open");assert.equal(p.rows[0].registered_on,"");assert(!JSON.stringify(p).includes("discard@"));
let flat=parseRoster(parseDelimited('Name,Registration Type,Division,Session,Shirt Size,Timestamp,Age,ASCL\n"Fixture, Person",Citizens,Rec,Wave 2,M,10/1/2026,16,Yes\nASCL Athlete,ASCL Only,Youth,Wave 1,S,,17,Yes'));
assert.equal(flat.rows[0].name,"Fixture, Person");assert.equal(flat.rows[0].registered_on,"2026-10-01");assert.equal(flat.rows[0].ascl,"Yes");assert.equal(flat.rows[1].round,"ASCL Only");
const event={shirt_cutoff:"2026-10-01",ascl_finals:"confirm",spectator_fee:5};
assert.equal(shirtStatus(flat.rows[0],event),"Eligible");assert.equal(shirtStatus({...flat.rows[0],registered_on:"2026-10-02"},event),"Not Eligible");assert.equal(shirtStatus({...flat.rows[0],registered_on:""},event),"Review");
assert.equal(eligibleToCheckIn({...flat.rows[0],waiver:"Unverified"}),false);assert.equal(eligibleToCheckIn({...flat.rows[0],waiver:"Verified"}),true);assert.equal(eligibleToCheckIn({...flat.rows[0],waiver:"Verified",ascl:"Unknown"}),false);
assert.match(wristbandPolicy(flat.rows[0],event),/free entry/);assert.match(wristbandPolicy(flat.rows[1],event),/confirm/);
assert.equal(googleSheetId("https://docs.google.com/spreadsheets/d/1234567890/edit"),"1234567890");assert.throws(()=>googleSheetId("https://malicious.test"));
console.log("PASS: four-block and flat import, duplicate preservation, privacy minimization, cutoff, waiver and minor/ASCL validation, wristband policy.");
