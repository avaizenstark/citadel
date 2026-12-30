/* The Citadel: the rules, with no screen in them.
   The store is { v, goals, marks, deadlines, projects, checkins, accts, set }. Every part maps an id to a record, and every
   record carries `at`, when it was last edited. In a merge the newer record wins; a removed one stays as a marker (del).
     goals     { id, area, title, from, end, vers: [{ from, sched }], ord, dl }   sched: { k: "days", on: [0..6] }, { k: "week", n }
               or { k: "turn", group: "lang" | "skill", on }: takes turns with the others in its group, one a day
     marks     "<goal>|<day>": { s: "done" | "rest" | "sick" | "miss" | "", by }
     deadlines { id, title, course, day, time, done }
     projects  { id, kind: "video", title, acct, stage, topic, source, best, film, edit, post, posted }
               { id, kind: "gig", title, client, due, steps: [{ t, done }], end }     a freelance project, with steps of its own
     checkins  "<day>": { well, slip, first }
     accts     { id, label, about, ord }        set  "<name>": { val }
   Days are keys such as "2027-01-04", in the device's own time. A day ends when the person says it does (dayEnd, in minutes after midnight). */
var CT_V = 1, CT_PARTS = ["goals", "marks", "deadlines", "projects", "checkins", "accts", "set"];
var CT_AREAS = [["school", "School"], ["fit", "Fitness"], ["dance", "Dance"], ["fin", "Finances"], ["skills", "Skills"]];
var CT_SET = { dayEnd: 120, nudge: "18:00", quietFrom: "22:00", quietTo: "07:00", checkin: "21:00", theme: "auto", sheet: "" };
var CT_STAGES = [["idea", "Idea"], ["filming", "Filming"], ["editing", "Editing"], ["posted", "Posted"]];
var CT_FREEZE_EVERY = 7, CT_FREEZE_MAX = 2, CT_NUDGES = 3, CT_AHEAD = 14;

/* ---- days ---- */
function ctPad(n) { return (n < 10 ? "0" : "") + n; }
function ctKey(d) { return d.getFullYear() + "-" + ctPad(d.getMonth() + 1) + "-" + ctPad(d.getDate()); }
function ctDate(k) { var p = k.split("-"); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
function ctAdd(k, n) { var d = ctDate(k); d.setDate(d.getDate() + n); return ctKey(d); }
function ctWd(k) { return ctDate(k).getDay(); }
function ctWeek(k) { return ctAdd(k, -((ctWd(k) + 6) % 7)); }   /* weeks start on Monday */
function ctGap(a, b) { return Math.round((ctDate(b) - ctDate(a)) / 864e5); }
function ctMin(t) { var m = /^(\d\d):(\d\d)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; }
/* the day a moment belongs to: before dayEnd it is still the evening before. Read off the clock, so a clock change cannot shift it */
function ctToday(now, dayEnd) { var d = new Date(now), k = ctKey(d); return d.getHours() * 60 + d.getMinutes() < dayEnd ? ctAdd(k, -1) : k; }
/* minute m of day k as a moment, by the clock on the wall */
function ctAt(k, m) { var p = k.split("-"); return new Date(+p[0], +p[1] - 1, +p[2], 0, m).getTime(); }

/* ---- the store ---- */
function ctObj(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
function ctNew() { var s = { v: CT_V }; CT_PARTS.forEach(function (p) { s[p] = {}; }); return s; }
/* fills gaps, drops what is not a record, and keeps parts it has never heard of, so an older app cannot lose a newer one's data */
function ctNorm(x) {
  var out = Object.assign(ctNew(), ctObj(x) ? x : {});
  CT_PARTS.forEach(function (p) { var m = {}; if (ctObj(out[p])) Object.keys(out[p]).forEach(function (k) { if (ctObj(out[p][k])) m[k] = out[p][k]; }); out[p] = m; });
  Object.keys(out.goals).forEach(function (k) {
    var g = out.goals[k]; if (g.del) return;
    if (!/^\d{4}-\d\d-\d\d$/.test(g.from) || !Array.isArray(g.vers) || !g.vers.length || !g.vers.every(function (v) { return v && v.from && ctObj(v.sched); })) delete out.goals[k];
  });
  out.v = Math.max(CT_V, +out.v || 1); return out;
}
function ctCanon(x) {
  if (x === null || typeof x !== "object") return JSON.stringify(x) || "null"; if (Array.isArray(x)) return "[" + x.map(ctCanon).join() + "]";
  return "{" + Object.keys(x).filter(function (k) { return x[k] !== undefined; }).sort().map(function (k) { return JSON.stringify(k) + ":" + ctCanon(x[k]); }).join() + "}";
}
function ctNewer(a, b) { if (!a) return b; if (!b) return a; var x = +a.at || 0, y = +b.at || 0; return x !== y ? (x > y ? a : b) : ctCanon(a) >= ctCanon(b) ? a : b; }
function ctMerge(a, b) {
  a = ctNorm(a); b = ctNorm(b); var m = ctCanon(a) >= ctCanon(b) ? Object.assign({}, b, a) : Object.assign({}, a, b); m.v = Math.max(a.v, b.v);
  CT_PARTS.forEach(function (p) { m[p] = {}; Object.keys(a[p]).concat(Object.keys(b[p])).forEach(function (k) { m[p][k] = ctNewer(a[p][k], b[p][k]); }); });
  return m;
}
function ctGet(S, name) { var r = S.set[name]; return r && !r.del && r.val !== undefined ? r.val : CT_SET[name]; }
function ctList(S, part) { return Object.keys(S[part]).map(function (k) { return S[part][k]; }).filter(function (x) { return !x.del; }); }

/* ---- goals ---- */
function ctVer(g, k) { var v = null; g.vers.forEach(function (x) { if (x.from <= k) v = x; }); return v; }
function ctOn(g, k) { return !g.del && g.from <= k && (!g.end || k < g.end); }
function ctSched(g, k) { var v = ctVer(g, k); return v ? v.sched : g.vers[0].sched; }
function ctAsks(S, g, k) { var s = ctSched(g, k); return ctOn(g, k) && s.k !== "week" && s.on.indexOf(ctWd(k)) >= 0 && (s.k !== "turn" || ctTurn(S, s.group, k) === g.id); }
/* goals that take turns: one of a group a day. Who is up follows from the day alone, so every device agrees and a past day never changes;
   a swap for one day is kept under set "turn|<group>|<day>" */
function ctGroup(S, group, k) { return ctGoals(S, "", k).filter(function (g) { var s = ctSched(g, k); return s.k === "turn" && s.group === group; }); }
function ctTurn(S, group, k) {
  var all = ctGroup(S, group, k), wd = ctWd(k), up = all.filter(function (g) { return ctSched(g, k).on.indexOf(wd) >= 0; }), swap = S.set["turn|" + group + "|" + k]; if (!up.length) return "";
  if (swap && !swap.del && all.some(function (g) { return g.id === swap.val; })) return swap.val;
  var on = [1, 2, 3, 4, 5, 6, 0].filter(function (d) { return all.some(function (g) { return ctSched(g, k).on.indexOf(d) >= 0; }); }), n = Math.round(ctGap("2024-01-01", ctWeek(k)) / 7) * on.length + on.indexOf(wd);
  return up[((n % up.length) + up.length) % up.length].id;
}
function ctGoals(S, area, k) {
  return ctList(S, "goals").filter(function (g) { return (!area || g.area === area) && (!k || ctOn(g, k)); }).sort(function (a, b) { return (a.ord || 0) - (b.ord || 0) || (a.id < b.id ? -1 : 1); });
}
function ctMark(S, id, k) { var m = S.marks[id + "|" + k]; return m && !m.del ? m.s : ""; }
/* a changed schedule starts today; every day before it keeps the schedule it had */
function ctEdit(g, f, today) {
  var out = Object.assign({}, g, f), s = f.sched; delete out.sched;
  if (s && ctCanon(s) !== ctCanon(ctSched(g, today))) out.vers = g.vers.filter(function (v) { return v.from < today; }).concat([{ from: today > g.from ? today : g.from, sched: s }]);
  return out;
}
/* everything there is to know about one goal, worked out from its marks each time, so correcting a past day puts the rest right.
   days: { day: "done" | "extra" | "rest" | "sick" | "off" | "frozen" | "miss" | "open" | "none" }, weeks: { monday: "met" | "miss" | "open" | "skip" } */
function ctHistory(S, g, today) {
  var last = g.end && g.end <= today ? ctAdd(g.end, -1) : today, out = { days: {}, weeks: {}, n: 0, best: 0, freezes: 0, unit: ctSched(g, last).k === "week" ? "week" : "day" };
  var run = 0, count = 0, ice = 0, prev = "", weekFrom = null, bestDay = 0, k, s, m;
  for (k = g.from; k <= last; k = ctAdd(k, 1)) {
    s = ctSched(g, k); m = ctMark(S, g.id, k);
    if (s.k !== prev) { run = count = ice = 0; prev = s.k; if (s.k === "week") weekFrom = weekFrom || k; }
    if (s.k === "week") { out.days[k] = m === "done" || m === "rest" || m === "sick" ? m : "none"; continue; }
    if (!ctAsks(S, g, k)) { out.days[k] = m === "done" ? "extra" : "off"; continue; }
    if (m === "rest" || m === "sick") { out.days[k] = m; continue; }
    if (m === "done") { out.days[k] = m; run++; if (++count === CT_FREEZE_EVERY) { count = 0; ice = Math.min(CT_FREEZE_MAX, ice + 1); } bestDay = Math.max(bestDay, run); continue; }
    if (k === today) { out.days[k] = "open"; continue; }
    if (ice > 0) { ice--; out.days[k] = "frozen"; } else { out.days[k] = "miss"; run = count = 0; }
  }
  var wrun = 0, bestWeek = 0;
  if (weekFrom) for (var w = ctWeek(weekFrom); w <= last; w = ctAdd(w, 7)) {
    var end = ctAdd(w, 6), at = end < last ? end : last, done = 0, off = 0, sch = ctSched(g, at); if (sch.k !== "week") { wrun = 0; continue; }
    for (var i = 0; i < 7; i++) { m = out.days[ctAdd(w, i)]; if (m === "done" || m === "extra") done++; else if (m === "rest" || m === "sick") off++; }
    var need = Math.min(sch.n, 7 - off), open = end >= today, part = ctSched(g, w > g.from ? w : g.from).k !== "week" || g.from > w || last < end;
    if (need > 0 && done >= need) { wrun++; bestWeek = Math.max(bestWeek, wrun); out.weeks[w] = "met"; } else if (open) out.weeks[w] = "open"; else if (need <= 0 || part) out.weeks[w] = "skip"; else { out.weeks[w] = "miss"; wrun = 0; }
    if (open) out.week = { done: done, need: Math.max(0, need) };
  }
  out.n = out.unit === "week" ? wrun : run; out.best = out.unit === "week" ? bestWeek : bestDay; out.freezes = out.unit === "week" ? 0 : ice; return out;
}
/* an area: a day counts when everything scheduled in it that day is done. With only days-a-week goals it counts weeks */
function ctArea(S, area, today) {
  var all = ctGoals(S, area), now = all.filter(function (g) { return ctOn(g, today); }), H = all.map(function (g) { return ctHistory(S, g, today); }), run = 0, best = 0;
  var unit = now.length && !now.some(function (g) { return ctSched(g, today).k !== "week"; }) ? "week" : "day", part = unit === "week" ? "weeks" : "days", keys = {};
  H.forEach(function (h) { Object.keys(h[part]).forEach(function (k) { (keys[k] = keys[k] || []).push(h[part][k]); }); });
  Object.keys(keys).sort().forEach(function (k) {
    var L = keys[k], has = function (x) { return L.indexOf(x) >= 0; };
    if (has("miss")) { run = 0; return; } if (has("open") || has("frozen")) return;
    if (has("done") || has("met")) { run++; best = Math.max(best, run); }
  });
  return { unit: unit, n: run, best: best, goals: now.length, freezes: now.length ? Math.max.apply(null, now.map(function (g) { return H[all.indexOf(g)].freezes; })) : 0 };
}
/* what today asks for, in the order of the areas: { g, h, done, note, risk } */
function ctTodo(S, today) {
  var out = []; CT_AREAS.forEach(function (a) {
    ctGoals(S, a[0], today).forEach(function (g) {
      var h = ctHistory(S, g, today), s = ctSched(g, today), m = h.days[today];
      if (s.k === "week") {
        var left = h.week.need - h.week.done, days = 7 - ctGap(ctWeek(today), today) - (m === "done" ? 1 : 0);
        out.push({ g: g, h: h, done: m === "done" || left <= 0, today: m === "done", met: left <= 0, rest: m === "rest" || m === "sick", risk: left > 0 && left >= days, note: h.week.need ? Math.min(h.week.done, 99) + " of " + h.week.need + " this week" : "Resting this week" });
      } else if (ctAsks(S, g, today)) out.push({ g: g, h: h, turn: s.k === "turn" ? s.group : "", done: m === "done", today: m === "done", rest: m === "rest" || m === "sick", risk: m === "open" && ctSlipped(g, h, today), note: h.freezes ? h.freezes + (h.freezes === 1 ? " freeze saved" : " freezes saved") : "" });
    });
  });
  return out;
}
/* the last day it was asked for was missed (a freeze used counts too), and the one before it was not */
function ctSlipped(g, h, today) {
  var seen = [], k = ctAdd(today, -1), n = 0; for (; k >= g.from && seen.length < 2 && n < 60; k = ctAdd(k, -1), n++) if (["done", "miss", "frozen"].indexOf(h.days[k]) >= 0) seen.push(h.days[k]);
  return seen.length > 0 && seen[0] !== "done" && seen[1] !== "miss" && seen[1] !== "frozen";
}
/* the days something was done in an area: one star each */
function ctStars(S, area) { var d = {}; ctGoals(S, area).forEach(function (g) { Object.keys(S.marks).forEach(function (k) { var i = k.lastIndexOf("|"); if (k.slice(0, i) === g.id && S.marks[k].s === "done" && !S.marks[k].del) d[k.slice(i + 1)] = 1; }); }); return Object.keys(d).sort(); }

/* ---- deadlines ---- */
function ctDue(S) { return ctList(S, "deadlines").sort(function (a, b) { return !!a.done - !!b.done || (a.done ? (a.day > b.day ? -1 : 1) : a.day < b.day ? -1 : a.day > b.day ? 1 : (a.time || "99") < (b.time || "99") ? -1 : 1); }); }

/* a freelance project: how many steps are done, and the first that is not */
function ctGig(p) { var L = Array.isArray(p.steps) ? p.steps : [], n = L.filter(function (s) { return s.done; }).length; return { n: n, of: L.length, next: L.filter(function (s) { return !s.done; })[0] || null }; }
function ctGigs(S, ended) { return ctList(S, "projects").filter(function (p) { return p.kind === "gig" && !!p.end === !!ended; }).sort(function (a, b) { return ended ? (a.end > b.end ? -1 : 1) : (a.due || "9") < (b.due || "9") ? -1 : (a.due || "9") > (b.due || "9") ? 1 : a.id < b.id ? -1 : 1; }); }
/* everything still open that has a due day: school first, then freelance projects */
function ctOpen(S) { return ctDue(S).filter(function (d) { return !d.done; }).concat(ctGigs(S).filter(function (p) { return p.due; }).map(function (p) { return { id: p.id, title: p.title, day: p.due, gig: true }; })); }

/* ---- nudges: { id, at, day, kind, title, body, go }, for the next two weeks. At most three a day, never in quiet hours, school first ---- */
function ctQuiet(S, k, m) {   /* the nearest minute of day k that is not quiet: later in the morning, earlier in the evening. null when the whole day is */
  var a = ctMin(ctGet(S, "quietFrom")), b = ctMin(ctGet(S, "quietTo")); if (a === null || b === null || a === b) return m;
  var quiet = function (x) { return a < b ? x >= a && x < b : x >= a || x < b; }; if (!quiet(m)) return m;
  if (a < b) return m - a < b - m && a > 0 ? a - 15 : b < 1440 ? b : a - 15;
  return m >= a ? a - 15 : b;
}
function ctCut(s, n) { var c = Array.from(String(s).replace(/\s+/g, " ").trim()); return c.length > n ? c.slice(0, n - 1).join("").trim() + "…" : c.join(""); }
function ctClock(t) { var m = typeof t === "number" ? t : ctMin(t), h = Math.floor(m / 60) % 24; return (h % 12 || 12) + (m % 60 ? ":" + ctPad(m % 60) : "") + (h < 12 ? " am" : " pm"); }
function ctNudges(S, now) {
  var today = ctToday(now, ctGet(S, "dayEnd")), base = ctMin(ctGet(S, "nudge")), out = [], open = ctOpen(S);
  for (var i = 0, k = today; i < CT_AHEAD; i++, k = ctAdd(k, 1)) {
    var L = [], put = function (kind, m, title, body, go) { m = ctQuiet(S, k, m); L.push({ id: kind + ":" + k, at: ctAt(k, m), day: k, kind: kind, title: title, body: body, go: go }); };
    var names = function (x) { return ctCut(x.map(function (d) { return d.title + (d.time ? ", " + ctClock(d.time) : ""); }).join("; "), 140); };
    var due = open.filter(function (d) { return d.day === k; }), eve = open.filter(function (d) { return d.day === ctAdd(k, 1); });
    if (due.length) { var first = Math.min.apply(null, due.map(function (d) { return d.time ? ctMin(d.time) : 1439; })); put("due", Math.min(540, Math.max(0, first - 120)), due.length === 1 ? "Due today: " + ctCut(due[0].title, 50) : due.length + " deadlines today", due.length === 1 ? (due[0].time ? "Due at " + ctClock(due[0].time) + ". " : "") + "You have today to finish it." : names(due), due[0].gig ? "dance" : "school"); }
    /* today is known; tomorrow follows from it; later days are planned as if nothing is done yet, and planned again each time something is */
    var todo = i === 0 ? ctTodo(S, k).filter(function (t) { return !t.done && !t.rest; }) : ctPlanned(S, k, today), slip = i === 0 ? todo.filter(function (t) { return ctSched(t.g, k).k !== "week" && t.risk; }) : i === 1 ? ctWillSlip(S, today, k) : [];
    if (slip.length) put("miss", 720, "Pick " + ctCut(slip[0].g.title, 40) + " back up today", "One missed day is fine. A small start today keeps it at one.", slip[0].g.area);
    if (eve.length) put("eve", base, eve.length === 1 ? "Due tomorrow: " + ctCut(eve[0].title, 48) : eve.length + " deadlines tomorrow", eve.length === 1 ? (eve[0].time ? "Due at " + ctClock(eve[0].time) + ". " : "") + "A little time tonight will help." : names(eve), eve[0].gig ? "dance" : "school");
    var ask = todo.filter(function (t) { return ctSched(t.g, k).k !== "week" || t.risk; });
    if (ask.length) put("goal", base + (eve.length ? 60 : 0), "Next: " + ctCut(ask[0].g.title, 50), ask.length === 1 ? "It is the last beacon asked for today." : "Then " + ctCut(ask.slice(1).map(function (t) { return t.g.title; }).join(", "), 110) + ".", ask[0].g.area);
    if (!S.checkins[k] || S.checkins[k].del) { if (ctGet(S, "checkin")) put("check", ctMin(ctGet(S, "checkin")), "Time for your evening check-in", "Three quick questions, then the last lantern is lit.", "today"); }
    out = out.concat(L.slice(0, CT_NUDGES));
  }
  return out.sort(function (a, b) { return a.at - b.at || (a.id < b.id ? -1 : 1); });
}
function ctPlanned(S, k, today) {
  var out = []; CT_AREAS.forEach(function (a) {
    ctGoals(S, a[0], k).forEach(function (g) {
      var s = ctSched(g, k); if (ctMark(S, g.id, k)) return; if (s.k !== "week") { if (ctAsks(S, g, k)) out.push({ g: g }); return; }
      var w = ctWeek(k), done = 0; for (var i = 0; i < 7; i++) if (ctMark(S, g.id, ctAdd(w, i)) === "done") done++;
      var left = s.n - done; if (left > 0 && left >= 7 - ctGap(w, k)) out.push({ g: g, risk: true });
    });
  });
  return out;
}
function ctWillSlip(S, today, k) { return ctGoals(S, "", k).filter(function (g) { return ctAsks(S, g, k) && ctAsks(S, g, today) && !ctMark(S, g.id, today) && !ctSlipped(g, ctHistory(S, g, today), today); }).sort(function (a, b) { return ctRank(a.area) - ctRank(b.area); }).map(function (g) { return { g: g }; }); }
function ctRank(a) { for (var i = 0; i < CT_AREAS.length; i++) if (CT_AREAS[i][0] === a) return i; return 9; }

if (typeof module !== "undefined") module.exports = { ctNew: ctNew, ctNorm: ctNorm, ctMerge: ctMerge, ctGet: ctGet, ctList: ctList, ctKey: ctKey, ctAdd: ctAdd, ctWd: ctWd, ctWeek: ctWeek, ctGap: ctGap, ctToday: ctToday, ctAt: ctAt, ctEdit: ctEdit, ctHistory: ctHistory, ctArea: ctArea, ctTodo: ctTodo, ctStars: ctStars, ctDue: ctDue, ctGig: ctGig, ctGigs: ctGigs, ctOpen: ctOpen, ctNudges: ctNudges, ctClock: ctClock, ctQuiet: ctQuiet, ctOn: ctOn, ctAsks: ctAsks, ctTurn: ctTurn, ctGroup: ctGroup, ctGoals: ctGoals };
