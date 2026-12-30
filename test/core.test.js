const test = require("node:test"), assert = require("node:assert"), { execFileSync } = require("node:child_process");
const C = require("../src/core.js"), D = [1, 2, 3, 4, 5], ALL = [0, 1, 2, 3, 4, 5, 6];
const MON = "2027-02-01";   // a Monday
function goal(S, id, area, sched, from, more) { S.goals[id] = Object.assign({ id, area, title: id, from: from || MON, vers: [{ from: from || MON, sched }], at: 1 }, more); return S.goals[id]; }
function mark(S, id, k, s = "done", at = 1) { S.marks[id + "|" + k] = { s, at }; }
function run(S, id, from, n, s) { for (let i = 0; i < n; i++) mark(S, id, C.ctAdd(from, i), s); }
const days = on => ({ k: "days", on }), week = n => ({ k: "week", n });

test("days that are not scheduled never break a streak", () => {
  const S = C.ctNew(), g = goal(S, "a", "school", days(D)); run(S, "a", MON, 5); run(S, "a", "2027-02-08", 2);
  assert.equal(C.ctHistory(S, g, "2027-02-09").n, 7);
});
test("today is not a miss until it ends", () => {
  const S = C.ctNew(), g = goal(S, "a", "school", days(ALL)); run(S, "a", MON, 3);
  let h = C.ctHistory(S, g, "2027-02-04"); assert.equal(h.n, 3); assert.equal(h.days["2027-02-04"], "open");
  h = C.ctHistory(S, g, "2027-02-05"); assert.equal(h.n, 0); assert.equal(h.days["2027-02-04"], "miss"); assert.equal(h.best, 3);
});
test("seven in a row earn a freeze, two at most, and a miss uses one by itself", () => {
  const S = C.ctNew(), g = goal(S, "a", "school", days(ALL)); run(S, "a", MON, 6);
  assert.equal(C.ctHistory(S, g, "2027-02-06").freezes, 0); run(S, "a", MON, 7); assert.equal(C.ctHistory(S, g, "2027-02-07").freezes, 1);
  run(S, "a", MON, 28); assert.equal(C.ctHistory(S, g, "2027-02-28").freezes, 2);
  let h = C.ctHistory(S, g, "2027-03-02"); assert.equal(h.days["2027-03-01"], "frozen"); assert.equal(h.n, 28); assert.equal(h.freezes, 1);
  h = C.ctHistory(S, g, "2027-03-04"); assert.equal(h.days["2027-03-03"], "miss"); assert.equal(h.n, 0); assert.equal(h.best, 28);
});
test("rest and sick days hold the streak and spend no freeze", () => {
  const S = C.ctNew(), g = goal(S, "a", "fit", days(ALL)); run(S, "a", MON, 7); mark(S, "a", "2027-02-08", "sick"); mark(S, "a", "2027-02-09", "rest"); mark(S, "a", "2027-02-10");
  const h = C.ctHistory(S, g, "2027-02-10"); assert.equal(h.n, 8); assert.equal(h.freezes, 1);
});
test("correcting a past day puts the streak and the freezes right", () => {
  const S = C.ctNew(), g = goal(S, "a", "school", days(ALL)); run(S, "a", MON, 10); mark(S, "a", "2027-02-04", "");
  assert.equal(C.ctHistory(S, g, "2027-02-10").n, 6); mark(S, "a", "2027-02-04", "done", 2);
  const h = C.ctHistory(S, g, "2027-02-10"); assert.equal(h.n, 10); assert.equal(h.freezes, 1);
});
test("a number of days a week keeps a streak of weeks, without freezes", () => {
  const S = C.ctNew(), g = goal(S, "a", "fit", week(3));
  for (const w of [0, 7, 14]) for (const d of [0, 2, 5]) mark(S, "a", C.ctAdd(MON, w + d));
  let h = C.ctHistory(S, g, "2027-02-21"); assert.equal(h.unit, "week"); assert.equal(h.n, 3); assert.equal(h.freezes, 0);
  h = C.ctHistory(S, g, "2027-02-28"); assert.equal(h.n, 3); assert.equal(h.weeks["2027-02-22"], "open");
  h = C.ctHistory(S, g, "2027-03-01"); assert.equal(h.n, 0); assert.equal(h.best, 3);
});
test("a goal begun in the middle of a week does not start with a miss, and sick days lower the week", () => {
  const S = C.ctNew(), g = goal(S, "a", "fit", week(3), "2027-02-05"); mark(S, "a", "2027-02-06");
  assert.equal(C.ctHistory(S, g, "2027-02-08").weeks[MON], "skip");
  for (const d of [8, 9, 10, 11, 12]) mark(S, "a", "2027-02-" + C.ctAdd("2027-02-01", d - 1).slice(8), "sick"); mark(S, "a", "2027-02-13"); mark(S, "a", "2027-02-14");
  assert.equal(C.ctHistory(S, g, "2027-02-15").n, 1);
});
test("changing a goal leaves the days before it alone", () => {
  const S = C.ctNew(); goal(S, "a", "school", days(D)); run(S, "a", MON, 5); run(S, "a", "2027-02-08", 5);
  const before = C.ctHistory(S, S.goals.a, "2027-02-14").days; S.goals.a = C.ctEdit(S.goals.a, { title: "b", sched: days(ALL) }, "2027-02-15"); run(S, "a", "2027-02-15", 2);
  const h = C.ctHistory(S, S.goals.a, "2027-02-16"); for (const k in before) assert.equal(h.days[k], before[k]); assert.equal(h.n, 12);
  S.goals.a = C.ctEdit(S.goals.a, { sched: week(2) }, "2027-02-17"); const w = C.ctHistory(S, S.goals.a, "2027-02-17"); assert.equal(w.unit, "week"); for (const k in before) assert.equal(w.days[k], before[k]);
});
test("editing twice on one day keeps only the last", () => { const S = C.ctNew(); let g = goal(S, "a", "school", days(D)); g = C.ctEdit(g, { sched: week(2) }, "2027-02-10"); g = C.ctEdit(g, { sched: week(4) }, "2027-02-10"); assert.equal(g.vers.length, 2); assert.equal(g.vers[1].sched.n, 4); });
test("an area counts a day when all that is scheduled in it is done", () => {
  const S = C.ctNew(); goal(S, "a", "school", days(ALL)); goal(S, "b", "school", days([1])); run(S, "a", MON, 8);
  assert.equal(C.ctArea(S, "school", "2027-02-08").n, 6);   // Monday the 1st missed b; the 8th is still open
  mark(S, "b", MON); mark(S, "b", "2027-02-08"); assert.equal(C.ctArea(S, "school", "2027-02-08").n, 8);
});
test("an ended goal stops counting and keeps its past", () => {
  const S = C.ctNew(); goal(S, "a", "school", days(ALL)); goal(S, "b", "school", days(ALL), MON, { end: "2027-02-03" }); run(S, "a", MON, 5); run(S, "b", MON, 2);
  assert.equal(C.ctArea(S, "school", "2027-02-05").n, 5); assert.equal(C.ctTodo(S, "2027-02-05").length, 1);
});
test("a late night belongs to the evening before", () => {
  const at = (d, h, m) => new Date(2027, 1, d, h, m).getTime();
  assert.equal(C.ctToday(at(5, 23, 59), 120), "2027-02-05"); assert.equal(C.ctToday(at(6, 0, 0), 120), "2027-02-05"); assert.equal(C.ctToday(at(6, 1, 59), 120), "2027-02-05"); assert.equal(C.ctToday(at(6, 2, 0), 120), "2027-02-06"); assert.equal(C.ctToday(at(6, 0, 0), 0), "2027-02-06");
});
test("two devices editing offline: the newest edit of each record wins, in any order", () => {
  const base = C.ctNew(); goal(base, "a", "school", days(ALL)); const x = structuredClone(base), y = structuredClone(base);
  mark(x, "a", MON, "done", 10); mark(y, "a", "2027-02-02", "done", 11); mark(x, "a", "2027-02-03", "done", 20); mark(y, "a", "2027-02-03", "", 30); y.goals.a = { ...y.goals.a, title: "new", at: 40 };
  const m = C.ctMerge(x, y); assert.deepEqual(m, C.ctMerge(y, x)); assert.deepEqual(C.ctMerge(m, x), m); assert.equal(m.marks["a|2027-02-03"].s, ""); assert.equal(m.goals.a.title, "new"); assert.equal(Object.keys(m.marks).length, 3);
  x.goals.a = { id: "a", del: true, at: 50 }; assert.equal(C.ctList(C.ctMerge(x, y), "goals").length, 0);
});
test("damaged or newer data is not lost or fatal", () => {
  const S = C.ctNorm({ v: 3, later: { a: 1 }, goals: { a: null, b: { id: "b", at: 1 } }, marks: [] }); assert.equal(S.v, 3); assert.deepEqual(S.later, { a: 1 }); assert.deepEqual(S.goals, {}); assert.deepEqual(C.ctNorm(null), C.ctNew());
});
function full() {
  const S = C.ctNew(); goal(S, "study", "school", days(ALL)); goal(S, "clip", "dance", days(ALL)); goal(S, "gym", "fit", week(3));
  S.deadlines.d = { id: "d", title: "Essay", day: "2027-02-03", time: "23:59", at: 1 }; S.deadlines.e = { id: "e", title: "Quiz", day: "2027-02-02", at: 1 }; return S;
}
test("never more than three nudges a day, none in quiet hours, two weeks ahead", () => {
  const S = full(), N = C.ctNudges(S, new Date(2027, 1, 1, 8).getTime()), by = {}; N.forEach(n => { by[n.day] = (by[n.day] || 0) + 1; const h = new Date(n.at).getHours(); assert.ok(h >= 7 && h < 22, n.id + " " + h); });
  assert.ok(Math.max(...Object.values(by)) <= 3); assert.equal(Object.keys(by).length, 14);
});
test("school goes first, and a deadline is told the evening before and on the day", () => {
  const S = full(), N = C.ctNudges(S, new Date(2027, 1, 1, 8).getTime()), ids = N.map(n => n.id);
  assert.ok(ids.includes("eve:2027-02-01") && ids.includes("due:2027-02-02") && ids.includes("eve:2027-02-02") && ids.includes("due:2027-02-03")); assert.match(N.find(n => n.kind === "goal").title, /study/);
});
test("finishing something cancels its nudge", () => {
  const S = full(), now = new Date(2027, 1, 1, 8).getTime(), has = id => C.ctNudges(S, now).some(n => n.id === id); assert.ok(has("goal:" + MON)); mark(S, "study", MON); mark(S, "clip", MON); assert.ok(!has("goal:" + MON));
  S.deadlines.e.done = MON; assert.ok(!has("eve:" + MON)); S.checkins[MON] = { at: 1 }; assert.ok(!has("check:" + MON));
});
test("one friendly nudge after one miss, not after two", () => {
  const S = C.ctNew(); goal(S, "study", "school", days(ALL)); run(S, "study", MON, 2); const at = d => new Date(2027, 1, d, 8).getTime(), miss = d => C.ctNudges(S, at(d)).filter(n => n.kind === "miss" && n.day === "2027-02-0" + d).length;
  assert.equal(miss(3), 0); assert.equal(miss(4), 1); assert.equal(miss(5), 0);
});
test("a week goal nudges only when the week is running out", () => {
  const S = C.ctNew(); goal(S, "gym", "fit", week(3)); const k = d => C.ctNudges(S, new Date(2027, 1, d, 8).getTime()).some(n => n.kind === "goal" && n.day === "2027-02-0" + d); assert.ok(!k(1)); assert.ok(k(5));
});
test("a freelance project counts its own steps, and its due day joins the nudges after school's", () => {
  const S = C.ctNew(); S.projects.p = { id: "p", kind: "gig", title: "Mural", due: "2027-02-02", steps: [{ t: "Sketch", done: MON }, { t: "Paint" }], at: 1 }; S.deadlines.e = { id: "e", title: "Quiz", day: "2027-02-02", at: 1 };
  assert.deepEqual([C.ctGig(S.projects.p).n, C.ctGig(S.projects.p).of, C.ctGig(S.projects.p).next.t], [1, 2, "Paint"]); const now = new Date(2027, 1, 1, 8).getTime(), eve = () => C.ctNudges(S, now).find(n => n.id === "eve:" + MON);
  assert.match(eve().body, /^Quiz; Mural/); S.projects.p.end = MON; assert.match(eve().title, /Quiz/); assert.equal(C.ctGigs(S, true).length, 1);
});
function skills() { const S = C.ctNew(), turn = g => ({ k: "turn", group: g, on: ALL }); goal(S, "es", "skills", turn("lang")); goal(S, "asl", "skills", turn("lang")); goal(S, "dj", "skills", turn("skill")); goal(S, "chess", "skills", turn("skill")); goal(S, "edit", "skills", turn("skill")); return S; }
test("one language and one skill a day, taking turns, after school", () => {
  const S = skills(); goal(S, "study", "school", days(ALL)); const seen = {};
  for (let i = 0; i < 12; i++) { const T = C.ctTodo(S, C.ctAdd(MON, i)).map(t => t.g.id); assert.equal(T.length, 3); assert.equal(T[0], "study"); assert.equal(T.filter(x => x === "es" || x === "asl").length, 1); T.forEach(x => seen[x] = (seen[x] || 0) + 1); }
  assert.deepEqual(seen, { study: 12, es: 6, asl: 6, dj: 4, chess: 4, edit: 4 });
});
test("a skill that is not up today neither shows as undone nor breaks its streak", () => {
  const S = skills(); for (let i = 0; i < 9; i++) { const k = C.ctAdd(MON, i); mark(S, C.ctTurn(S, "lang", k), k); mark(S, C.ctTurn(S, "skill", k), k); }
  const end = C.ctAdd(MON, 8); for (const id of ["dj", "chess", "edit"]) { const h = C.ctHistory(S, S.goals[id], end); assert.equal(h.n, 3); assert.ok(!Object.values(h.days).includes("miss")); } assert.equal(C.ctArea(S, "skills", end).n, 9);
});
test("a new skill, an ended one and a swap leave past turns alone", () => {
  const S = skills(), was = [0, 1, 2, 3, 4, 5].map(i => C.ctTurn(S, "skill", C.ctAdd(MON, i))), now = "2027-02-07"; goal(S, "draw", "skills", { k: "turn", group: "skill", on: ALL }, now); S.goals.dj.end = now;
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(i => C.ctTurn(S, "skill", C.ctAdd(MON, i))), was);
  const other = C.ctGroup(S, "skill", now).find(g => g.id !== C.ctTurn(S, "skill", now)).id; S.set["turn|skill|" + now] = { val: other, at: 1 }; assert.equal(C.ctTurn(S, "skill", now), other); assert.equal(C.ctTodo(S, now).filter(t => t.turn === "skill").length, 1);
});
test("turns are fair on three days a week too", () => { const S = C.ctNew(), on = [1, 3, 5]; for (const id of ["a", "b"]) goal(S, id, "skills", { k: "turn", group: "skill", on }); const L = [0, 2, 4, 7, 9, 11].map(i => C.ctTurn(S, "skill", C.ctAdd(MON, i))); assert.equal(L.filter(x => x === "a").length, 3); assert.equal(C.ctTurn(S, "skill", C.ctAdd(MON, 1)), ""); });
test("no nudge blames", () => { for (const n of C.ctNudges(full(), new Date(2027, 1, 1, 8).getTime())) assert.doesNotMatch(n.title + n.body, /fail|lazy|disappoint|broke|shame|should have/i); });
test("one star for each day something was done", () => { const S = full(); run(S, "study", MON, 3); goal(S, "two", "school", days(ALL)); mark(S, "two", MON); assert.equal(C.ctStars(S, "school").length, 3); });

if (!process.env.CT_ZONE) test("the same rules hold in other time zones and over clock changes", () => {
  const code = `const C=require(${JSON.stringify(require.resolve("../src/core.js"))}),a=require("node:assert");
    let k="2027-01-01",n=0,seen=new Set();for(;n<400;n++){a.ok(!seen.has(k));seen.add(k);const x=C.ctAdd(k,1);a.equal(C.ctGap(k,x),1);a.equal(C.ctAdd(x,-1),k);a.equal((C.ctWd(k)+1)%7,C.ctWd(x));k=x}
    const S=C.ctNew();S.goals.g={id:"g",area:"school",title:"g",from:"2027-01-04",vers:[{from:"2027-01-04",sched:{k:"days",on:[0,1,2,3,4,5,6]}}],at:1};
    for(let t=C.ctAt("2027-01-04",600),i=0;i<330;i++){const d=C.ctToday(C.ctAt(C.ctAdd("2027-01-04",i),600),120);a.equal(d,C.ctAdd("2027-01-04",i));S.marks["g|"+d]={s:"done",at:1}}
    a.equal(C.ctHistory(S,S.goals.g,C.ctAdd("2027-01-04",329)).n,330);
    let last="";for(let t=Date.UTC(2027,0,1),e=Date.UTC(2028,0,1);t<e;t+=18e5){const d=C.ctToday(t,120);a.ok(!last||d===last||d===C.ctAdd(last,1),last+" "+d);last=d}
    for(const x of C.ctNudges(S,C.ctAt("2027-03-10",480)))a.ok(new Date(x.at).getHours()>=7&&new Date(x.at).getHours()<22)`;
  for (const TZ of ["America/Chicago", "Europe/London", "Asia/Kolkata", "Australia/Lord_Howe", "Pacific/Kiritimati", "America/St_Johns", "UTC"]) execFileSync(process.execPath, ["-e", code], { env: { ...process.env, TZ } });
});
