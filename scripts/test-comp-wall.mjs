// Node 22.15+ with TypeScript stripping.
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
registerHooks({resolve(specifier,context,nextResolve){if(specifier==="../config/constants"&&context.parentURL?.endsWith("/operatingSchedule.ts"))return nextResolve(specifier+".ts",context);return nextResolve(specifier,context)}});
const {nextCompWall,upcomingCompWalls,parseCompWallPlan,isThursday}=await import("../src/lib/operatingSchedule.ts");
assert.equal(nextCompWall("2026-12-19"),"2026-12-31");
assert.deepEqual(upcomingCompWalls("2026-12-19"),["2026-12-31"]);
assert.deepEqual(upcomingCompWalls("2026-12-31"),["2026-12-31","2027-01-21"]);
assert.equal(nextCompWall("2027-01-01"),"2027-01-21");
assert.deepEqual(upcomingCompWalls("2026-12-19","2027-01-07"),["2027-01-07"]);
assert.deepEqual(upcomingCompWalls("2027-01-07","2027-01-07"),["2027-01-07","2027-01-28"]);
assert.equal(nextCompWall("2027-01-29","2027-01-07"),"2027-02-18");
assert.ok(isThursday("2027-01-07"));assert.ok(!isThursday("2027-01-08"));assert.ok(!isThursday("2027-02-30"));
assert.deepEqual(parseCompWallPlan(JSON.stringify({anchor:"2027-01-07",confirmed:["2027-01-07","2027-01-14","2027-01-28"]})),{anchor:"2027-01-07",confirmed:["2027-01-07","2027-01-28"]});
assert.deepEqual(parseCompWallPlan("{}"),{anchor:"2026-12-31",confirmed:[]});
console.log("Comp Wall recurrence, date validation, and per-date confirmation tests passed.");
