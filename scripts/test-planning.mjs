// Run with Node 22.6+ (node --experimental-strip-types scripts/test-planning.mjs).
import assert from "node:assert/strict";
import {durationLabel} from "../src/lib/boulderScoring.ts";
assert.equal(durationLabel(180), "180 min (3 hours)");
assert.equal(durationLabel(90), "90 min (1 hour 30 min)");
assert.equal(durationLabel(4), "4 min");
import {
  newCompetition, generateBoulders, validateWorkspace, routeCsv, importRouteCsv, parseCsv, loadWorkspace, STORAGE_KEY,
} from "../src/lib/competitionPlanning.ts";
globalThis.window = { crypto: globalThis.crypto };
const memory = new Map();
globalThis.localStorage = { getItem: k => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) };
const plan = newCompetition("Test competition", "SCC", "2027-01-01", "2027-01-02", true);
assert.equal(plan.rounds.length, 2);
assert.equal(generateBoulders(plan, plan.rounds[0]).length, 30);
plan.boulders = generateBoulders(plan, plan.rounds[0]);
assert.equal(generateBoulders(plan, plan.rounds[0]).length, 0);
plan.boulders[0].notes = 'Quoted, note "hello"\nnext line';
plan.boulders[0].setter = "=danger";
const workspace = { version: 1, selectedId: plan.id, competitions: [plan] };
assert.deepEqual(validateWorkspace(workspace), workspace);
const csv = routeCsv(plan);
assert.ok(csv.includes("'=danger"));
const merged = importRouteCsv(plan, csv);
assert.equal(merged.length, plan.boulders.length);
assert.equal(merged[0].setter, "=danger");
assert.equal(merged[0].notes, plan.boulders[0].notes);
assert.throws(() => validateWorkspace({ ...workspace, competitions: [{ ...plan, boulders: [...plan.boulders, plan.boulders[0]] }] }), /Duplicate/);
assert.throws(() => validateWorkspace({ ...workspace, competitions: [{ ...plan, end: "2026-12-31" }] }), /before/);
assert.throws(() => importRouteCsv(plan, csv.replace("Citizens qualifiers", "Unknown round")), /Unknown round/);
assert.throws(() => parseCsv('"unfinished'), /Unclosed/);
assert.throws(() => validateWorkspace({ ...workspace, version: 2 }), /Unsupported/);
memory.set(STORAGE_KEY, JSON.stringify(workspace));
assert.deepEqual(loadWorkspace().workspace, workspace);
memory.set(STORAGE_KEY, "not JSON");
assert.ok(loadWorkspace().error);
console.log("Competition planning tests passed.");
