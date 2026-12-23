// Release-fix regression: P0 bugs from 68-case audit (adb7b47)
const fs = require("fs"), assert = require("assert");
const html = fs.readFileSync(__dirname + "/../index.html", "utf8");
const core = html.match(/\/\*CORE-START\*\/([\s\S]*?)\/\*CORE-END\*\//)[1];
const { phaseForEnergy, applyJobPayment, settlementPending, tradingFrozen, solvent, memeMilestone } =
  new Function(core + "; return {phaseForEnergy,applyJobPayment,settlementPending,tradingFrozen,solvent,memeMilestone};")();

// settlement pending blocks job payment (double reward)
let st = { day: 5, wallet: 12.10, energy: 100, receipts: [], stats: { gigs: 0, earned: 0 }, pendingNextDay: true };
assert.strictEqual(applyJobPayment(st, { id: "job:d5:x", name: "X", cost: 15 }, 0.9), null);
assert.strictEqual(st.wallet, 12.10); assert.strictEqual(st.energy, 100);
st.pendingNextDay = false; st.finalPending = true;
assert.strictEqual(applyJobPayment(st, { id: "job:d5:x", name: "X", cost: 15 }, 0.9), null);
st.finalPending = false;
assert.ok(applyJobPayment(st, { id: "job:d5:x", name: "X", cost: 15 }, 0.9));
assert.strictEqual(applyJobPayment(st, { id: "job:d5:x", name: "X", cost: 15 }, 0.9), null, "once-only");

// solvent / Survivor gate
assert.strictEqual(solvent({ wallet: -0.60, savings: 0, tokenUnits: 0, tokenPrice: 0.5, loan: 0 }), false);
assert.strictEqual(solvent({ wallet: 5, savings: 0, tokenUnits: 0, tokenPrice: 0.5, loan: 0 }), true);
assert.ok(html.includes('if (solvent(S)) grantBadge("survivor")'));
assert.ok(!html.includes('grantBadge("survivor");\n    showSummary'));

// trading freeze logic
assert.strictEqual(tradingFrozen({ day: 28, tradingFrozenDay: 28 }), true);
assert.strictEqual(tradingFrozen({ day: 29, tradingFrozenDay: 28 }), false);
assert.ok((html.match(/if \(tradingFrozen\(S\)\)/g) || []).length >= 2, "buy+sell guards");
assert.ok((html.match(/tradingFrozen\(S\) \|\|/g) || []).length >= 2, "buy+sell UI disabled");

// SUI OG deferred
assert.ok(html.includes("S.ogPending = true"));
assert.ok(!/finaleGlory[\s\S]{0,200}grantBadge\("suiOg"\)/.test(html.split("function phoneEventDue")[0].split("finaleGlory")[1] || ""));
assert.ok(html.includes("entering Day 30"));

// phone mandatory: not consumed on open, locked modal
assert.ok(!html.includes("S.usedEvents.push(ev0.id);\n  if (ev0.id"));
assert.ok(html.includes('card.dataset.locked = "phone"'));
assert.ok(html.includes('card.dataset.locked = "settlement"'));
assert.ok(html.includes("dataset.locked) { toast"));

// final report reload resume
assert.ok(html.includes("presentSavedSettlement()"));
assert.ok(html.includes("settlementAlreadyApplied(S,S.day)"));
assert.ok(html.includes("S.finalPending = true"));

// WebGL fallback
assert.ok(html.includes("window.__noWebGL = true"));
assert.ok(html.includes("location list"));

// parcel three stops, no instant pay
assert.ok(html.includes("function parcelRoute(gig)"));
assert.ok(html.includes("parcelStops >= 3"));
assert.ok(html.includes("No pay until all three"));

// meme milestones
assert.strictEqual(memeMilestone(3), "Rare frame");
assert.strictEqual(memeMilestone(5), "Rare frame");
assert.strictEqual(memeMilestone(6), "Moon Rider");
assert.strictEqual(memeMilestone(10), "Meme Lord");
assert.ok(html.includes("not a scored badge"));

// controller
assert.ok(html.includes("navigator.getGamepads"));

// phone scripts: 14 stories, 29 choices (incl heatAudit variants counted in source labels=29)
const scripts = html.match(/\{ id:"[a-zA-Z]+", day:\d+, tab:/g) || [];
assert.strictEqual(scripts.length, 14, "14 phone stories: " + scripts.length);
const labels = html.match(/label:"/g) || [];
assert.ok(labels.length >= 29, "choices >=29: " + labels.length);
// 12 scored badges
const badges = (html.match(/var BADGES = \[([\s\S]*?)\];/)[1].match(/\{ id:/g) || []);
assert.strictEqual(badges.length, 12, "12 badges");
// energy phases
assert.strictEqual(phaseForEnergy(100), "morning");
assert.strictEqual(phaseForEnergy(65), "afternoon");
assert.strictEqual(phaseForEnergy(30), "night");
assert.strictEqual(phaseForEnergy(0), "night");
// single alpine loader
assert.strictEqual((html.match(/ui\/alpine\.js/g) || []).length, 1);
console.log("release-fix: all assertions passed");
