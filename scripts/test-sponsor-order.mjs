// Run with Node 22.6+ (node --experimental-strip-types scripts/test-sponsor-order.mjs).
import assert from "node:assert/strict";
import {normalizeSponsorOrder,orderedSponsors,alphabetizeSponsors,moveSponsor} from "../src/lib/sponsorOrder.ts";
const catalog=[
 {id:"arc",name:"Arc'teryx"},
 {id:"tension",name:"Tension Climbing"},
 {id:"bent",name:"BENT"},
 {id:"custom",name:"A New Sponsor"},
 {id:"escape",name:"Escape Climbing"}
];
const selected=["custom","escape","tension","arc","tension","missing"];
assert.deepEqual(normalizeSponsorOrder(catalog,selected),["custom","escape","tension","arc"]);
assert.deepEqual(normalizeSponsorOrder(catalog,selected,true),["arc","tension","custom","escape"],"old print layout is preserved");
assert.deepEqual(alphabetizeSponsors(catalog,selected),["custom","arc","escape","tension"],"only checked logos are sorted");
assert.deepEqual(alphabetizeSponsors(catalog,["tension","bent","arc"]),["arc","bent","tension"]);
const a=["arc","tension","custom","escape"];
assert.deepEqual(moveSponsor(a,"arc",3),["tension","custom","escape","arc"]);
assert.deepEqual(moveSponsor(a,"escape",0),["escape","arc","tension","custom"]);
assert.deepEqual(moveSponsor(a,"tension",1),a);
assert.deepEqual(moveSponsor(a,"missing",1),a);
assert.deepEqual(moveSponsor(a,"arc",-1),a);
assert.deepEqual(moveSponsor(a,"arc",4),a);
assert.deepEqual(a,["arc","tension","custom","escape"],"reorder does not mutate stored state");
const order=moveSponsor(alphabetizeSponsors(catalog,selected),"tension",0);
assert.deepEqual(orderedSponsors(catalog,order).map(s=>s.id),order,"preview and print follow manual order");
assert.deepEqual(normalizeSponsorOrder(catalog,JSON.parse(JSON.stringify(order))),order,"order survives reload");
assert.deepEqual(normalizeSponsorOrder(catalog,null),[]);
console.log("Sponsor order tests passed.");
