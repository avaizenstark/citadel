/* The screens. Rules live in core.js and the picture in sky.js; this file draws what they say and saves what changes.
   Everything typed by a person goes through esc() before it becomes part of the page. */
var APP_KEY = "citadel-v1", APP_SEEN = "citadel-nudges-v1", S = null, held = "", memory = null, last = null, flash = "", month = "", dlgSave = null, toastTimer = 0;
var $ = function (q) { return document.querySelector(q); };
function esc(x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function newId() { return Array.from(crypto.getRandomValues(new Uint8Array(9)), function (x) { return (x % 36).toString(36); }).join(""); }
function today() { return ctToday(Date.now(), ctGet(S, "dayEnd")); }
function put(part, id, x) { S[part][id] = Object.assign({}, x, { at: Date.now() }); }
function setPref(k, v) { put("set", k, { val: v }); }
function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); return true; } catch (e) { return v === undefined ? null : false; } }

/* ---- keeping it ---- */
function load() {
  var raw = store(APP_KEY); if (!raw) { S = exMake(ctToday(Date.now(), CT_SET.dayEnd)); return; }
  try { var x = JSON.parse(raw); S = ctNorm(x); if (S.v > CT_V) held = "This device has an older version of The Citadel than the one that saved your data. Reload to update it. Nothing is changed until then."; }
  catch (e) { store(APP_KEY + ".damaged", raw); S = ctNew(); held = "The data saved on this device could not be read. A copy was kept, and nothing is saved over it. Restore a backup under Set up."; }
}
/* another tab may have saved since: merge with it rather than write over it */
function save(whole) {
  if (held && !whole) { toast("Not saved. " + held); return false; }
  if (!whole) try { var raw = store(APP_KEY), gone = exGone; if (raw) { var o = ctNorm(JSON.parse(raw)); if (gone) exClear(o); S = ctMerge(o, S); } } catch (e) {}
  if (store(APP_KEY, JSON.stringify(S))) return true;
  toast("Not saved: this browser is not letting the page keep data."); return false;
}
var exGone = false;
/* do something, save it, and offer to take it back */
function act(words, fn) {
  var was = JSON.parse(JSON.stringify(S)); fn(); if (!save()) { S = was; draw(); return; } draw();
  toast(words, function () {
    CT_PARTS.forEach(function (p) { Object.keys(S[p]).forEach(function (k) { var a = was[p][k], b = S[p][k]; if (ctCanon(a) === ctCanon(b)) return; S[p][k] = a ? Object.assign({}, a, { at: Date.now() }) : p === "marks" ? { s: "", at: Date.now() } : { id: b.id, del: true, at: Date.now() }; }); });
    save(); draw(); say("Undone.");
  });
}
function toast(words, undo) {
  var t = $("#toast"); t.innerHTML = "<span>" + esc(words) + "</span>" + (undo ? '<button type="button">Undo</button>' : ""); t.hidden = false; clearTimeout(toastTimer);
  if (undo) t.querySelector("button").onclick = function () { t.hidden = true; undo(); }; toastTimer = setTimeout(function () { t.hidden = true; }, 7000);
}
function say(words) { toast(words); }

/* ---- words ---- */
var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function longDay(k) { var d = ctDate(k); return DAYS[d.getDay()] + ", " + MONTHS[d.getMonth()] + " " + d.getDate(); }
function shortDay(k) { var n = ctGap(today(), k), d = ctDate(k); return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 1 && n < 7 ? DAYS[d.getDay()] : MONTHS[d.getMonth()].slice(0, 3) + " " + d.getDate() + (d.getFullYear() !== ctDate(today()).getFullYear() ? ", " + d.getFullYear() : ""); }
function dueWords(d) { var n = ctGap(today(), d.day); return (n < 0 ? "Was due " : "Due ") + shortDay(d.day) + (d.time ? " at " + ctClock(d.time) : ""); }
function many(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
function streakWords(h) { return h.n + "-" + h.unit + " streak"; }
function schedWords(s) {
  if (s.k === "week") return s.n === 7 ? "Every day of the week" : many(s.n, "day") + " a week";
  var on = s.on.slice().sort(function (a, b) { return (a + 6) % 7 - (b + 6) % 7; }), w = on.length === 7 ? "every day" : ctCanon(on) === "[1,2,3,4,5]" ? "Monday to Friday" : on.map(function (d) { return DAYS[d].slice(0, 3); }).join(", ");
  return s.k === "turn" ? "Takes turns, one " + (s.group === "lang" ? "language" : "skill") + " a day, " + w : w.charAt(0).toUpperCase() + w.slice(1);
}
function areaName(id) { return CT_AREAS.filter(function (a) { return a[0] === id; })[0][1]; }
function acct(id) { var a = S.accts[id]; return a && !a.del ? a : null; }
function accts() { return ctList(S, "accts").sort(function (a, b) { return (a.ord || 0) - (b.ord || 0) || (a.id < b.id ? -1 : 1); }); }
var CHECK = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12.5l4.6 4.7L19 7.4"></path></svg>';
function btn(a, id, words, cls, more) { return '<button type="button" class="' + (cls || "") + '" data-a="' + a + '" data-id="' + esc(id) + '"' + (more || "") + ">" + esc(words) + "</button>"; }
function tick(a, id, on, name) { return '<button type="button" class="tick' + (on ? " on" : "") + '" data-a="' + a + '" data-id="' + esc(id) + '" aria-pressed="' + !!on + '" aria-label="' + esc(name) + '">' + CHECK + "</button>"; }

/* ---- the picture ---- */
function dark() { var t = ctGet(S, "theme"); return t === "dark" || t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches; }
function drawSky(T) {
  var box = $("#sky"), k = today(), w = Math.round(box.clientWidth), h = Math.round(box.clientHeight), phase = skyPhase(Date.now(), dark()); if (!w || !h) return;
  var areas = CT_AREAS.map(function (a) { var L = T.filter(function (t) { return t.g.area === a[0]; }); return { id: a[0], name: a[1], n: ctStars(S, a[0]).length, any: ctGoals(S, a[0], k).length > 0, lit: L.length > 0 && L.every(function (t) { return t.done || t.rest; }) && L.some(function (t) { return t.done; }), risk: L.some(function (t) { return t.risk && !t.done; }) }; });
  var c = S.checkins[k]; $("#scene").innerHTML = skyDraw({ w: w, h: h, phase: phase, areas: areas, lantern: !!c && !c.del }); box.dataset.phase = phase; document.documentElement.dataset.theme = dark() ? "dark" : "light";
  if (flash) { shine(flash); flash = ""; }
}
/* the one big moment: the beacon flares and its star rises into place */
function shine(area) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (area === "lantern") { var l = $("#lantern"); if (l && l.animate) l.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: .5 }, { opacity: 1 }], 1100); return; }
  var f = document.getElementById("flame-" + area), s = document.getElementById("star-" + area); if (f && f.animate) { f.style.transformBox = "fill-box"; f.style.transformOrigin = "50% 100%"; f.animate([{ transform: "scale(.1)" }, { transform: "scale(1.7)", offset: .45 }, { transform: "scale(.92)", offset: .7 }, { transform: "scale(1)" }], { duration: 900, easing: "ease-out" }); }
  if (s && s.animate) { var a = s.getBoundingClientRect(), b = (f || s.closest("a").querySelector("text")).getBoundingClientRect(), dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top - a.top; s.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "translate(" + dx * .3 + "px," + dy * .4 + "px)", offset: .5 }, { transform: "none" }], { duration: 1300, easing: "cubic-bezier(.3,0,.2,1)" }); }
}

/* ---- Today ---- */
function nudge(T) {
  var now = Date.now(), seen = {}; try { seen = JSON.parse(store(APP_SEEN) || "{}"); } catch (e) {} var k = today(), rank = ["due", "miss", "eve", "goal", "check"];
  var L = ctNudges(S, now).filter(function (n) { return n.day === k && n.at <= now && !seen[n.id]; }).sort(function (a, b) { return rank.indexOf(a.kind) - rank.indexOf(b.kind); }); return L[0] || null;
}
function planned(k) {   /* the filming, editing and posting set for today or earlier and not done yet */
  var out = []; ctList(S, "projects").forEach(function (p) { if (p.kind === "gig") return; var at = videoAt(p), f = [["film", "Film"], ["edit", "Edit"], ["post", "Post"]]; if (p.stage === "posted") return; if (p[f[at][0]] && p[f[at][0]] <= k) out.push({ p: p, word: f[at][1] }); }); return out;
}
/* a video's next step: 0 film, 1 edit, 2 post, 3 posted */
function videoAt(p) { return p.stage === "posted" ? 3 : p.cut ? 2 : p.stage === "editing" ? 1 : 0; }
var STEP = [["Film", "Filmed"], ["Edit", "Edited"], ["Post", "Posted"]];
function row(t) {
  var g = t.g, sub = t.rest ? "Resting today" : t.note;
  return '<li class="item' + (t.done ? " done" : "") + '"><div class="what"><b>' + esc(g.title) + "</b><span>" + esc(t.turn ? (t.turn === "lang" ? "Today's language" : "Today's skill") : areaName(g.area)) + (t.turn && !t.done && ctGroup(S, t.turn, today()).length > 1 ? " " + btn("swap", t.turn, "Swap", "link") : "") + '</span></div><div class="how"><b>' + streakWords(t.h) + "</b><span>" + esc(sub) + "</span></div>" + tick("mark", g.id, t.today || t.met, (t.today ? "Undo: " : "Mark done: ") + g.title) + "</li>";
}
function viewToday() {
  var k = today(), T = ctTodo(S, k), open = T.filter(function (t) { return !t.done && !t.rest; }), n = open[0], out = "", c = S.checkins[k], y = S.checkins[ctAdd(k, -1)], now = new Date(), late = now.getHours() * 60 + now.getMinutes(), ci = ctMin(ctGet(S, "checkin")), done = c && !c.del;
  if (exAny(S)) out += '<div class="note"><p>These are made-up examples, so you can look around.</p>' + btn("clear", "", "Clear them", "small") + "</div>";
  var nu = T.length ? nudge(T) : null; if (nu) out += '<div class="note nudge" role="status"><p><b>' + esc(nu.title) + "</b><br>" + esc(nu.body) + "</p>" + btn("hush", nu.id, "OK", "small") + "</div>";
  var evening = !done && (late >= ci || ctKey(now) !== k);
  if (!T.length && !ctList(S, "goals").length) return out + '<h1>Light the first beacon</h1><p class="lead">Add one small goal to start. School is a good first one.</p><div class="stack">' + CT_AREAS.map(function (a, i) { return btn("goal", "new:" + a[0], "Add a goal for " + a[1].toLowerCase(), i ? "wide quiet" : "wide main"); }).join("") + "</div>";
  if (n) out += "<h1>" + esc(n.g.title) + '</h1><p class="lead">' + esc(areaName(n.g.area) + ". " + (n.note && ctSched(n.g, k).k === "week" ? n.note + ". " : "") + "Your streak is " + many(n.h.n, n.h.unit) + ".") + "</p>" + btn("mark", n.g.id, "Mark done", "wide main");
  else out += "<h1>" + (T.length ? "That is everything today" : "Nothing is asked of you today") + '</h1><p class="lead">' + (done ? "Every light is lit, the last lantern too." : "The evening check-in lights the last lantern.") + "</p>" + (done ? "" : btn("checkin", k, "Do the evening check-in", "wide main"));
  if (n && evening) out += btn("checkin", k, "Do the evening check-in", "wide quiet");
  if (y && !y.del && y.first) out += '<p class="first"><b>First today:</b> ' + esc(y.first) + "</p>";
  out += '<ul class="list">' + T.map(row).join("") + "</ul>";
  var P = planned(k); if (P.length) out += '<h2>Video steps for today</h2><ul class="list">' + P.map(function (x) { return '<li class="item"><div class="what"><b>' + x.word + ": " + esc(x.p.title) + "</b><span>" + esc((acct(x.p.acct) || {}).label || "Dance") + "</span></div>" + btn("step", x.p.id, STEP[videoAt(x.p)][1], "small") + "</li>"; }).join("") + "</ul>";
  var D = ctOpen(S).filter(function (d) { return ctGap(k, d.day) <= 7; }); if (D.length) out += '<h2>Coming up</h2><ul class="list">' + D.slice(0, 5).map(function (d) { return '<li class="item"><div class="what"><b>' + esc(d.title) + "</b><span" + (ctGap(k, d.day) <= 1 ? ' class="soon"' : "") + ">" + esc(dueWords(d)) + (d.course ? ", " + esc(d.course) : "") + "</span></div>" + (d.gig ? '<a class="small button" href="#dance">Open</a>' : tick("deadline", d.id, false, "Mark finished: " + d.title)) + "</li>"; }).join("") + "</ul>";
  if (!evening && n) out += '<p class="foot">' + (done ? "The evening check-in is done. " + btn("checkin", k, "Read or change it", "link") : "The evening check-in opens at " + ctClock(ctGet(S, "checkin")) + ". " + btn("checkin", k, "Do it now", "link")) + "</p>";
  return out;
}

/* ---- an area ---- */
var LOOK = { done: "Done", extra: "Done", met: "Done", frozen: "Freeze used", miss: "Missed", rest: "Rest", sick: "Sick" };
function dayState(area, k) {
  var L = ctGoals(S, area).filter(function (g) { return ctOn(g, k); }).map(function (g) { return ctHistory(S, g, today()).days[k]; }), has = function (x) { return L.indexOf(x) >= 0; };
  return has("miss") ? "miss" : has("frozen") ? "frozen" : has("done") || has("extra") ? "done" : has("rest") ? "rest" : has("sick") ? "sick" : "";
}
function calendar(area) {
  var k = today(), m = month || k.slice(0, 7), first = m + "-01", start = ctWeek(first), p = m.split("-"), len = new Date(+p[0], +p[1], 0).getDate(), end = m + "-" + ctPad(len), cells = "", d, H = {}, L = ctGoals(S, area), hs = L.map(function (g) { return ctHistory(S, g, k).days; });
  for (d = start; d <= end || ctWd(d) !== 1; d = ctAdd(d, 1)) {
    if (d.slice(0, 7) !== m) { cells += "<span></span>"; continue; }
    var st = hs.map(function (h) { return h[d]; }), has = function (x) { return st.indexOf(x) >= 0; }, s = has("miss") ? "miss" : has("frozen") ? "frozen" : has("done") || has("extra") ? "done" : has("rest") ? "rest" : has("sick") ? "sick" : ""; H[s] = 1;
    cells += '<button type="button" class="day ' + s + (d === k ? " today" : "") + '" data-a="day" data-id="' + area + ":" + d + '"' + (d > k ? " disabled" : "") + ' aria-label="' + esc(longDay(d) + (LOOK[s] ? ": " + LOOK[s] : "")) + '">' + +d.slice(8) + "</button>";
  }
  return '<div class="monthbar">' + btn("month", "-1", "Earlier", "small") + "<h2>" + MONTHS[+p[1] - 1] + " " + p[0] + "</h2>" + btn("month", "1", "Later", "small", m >= k.slice(0, 7) ? " disabled" : "") + '</div><div class="cal"><i>Mon</i><i>Tue</i><i>Wed</i><i>Thu</i><i>Fri</i><i>Sat</i><i>Sun</i>' + cells + '</div><p class="key">' + ["done", "frozen", "miss", "rest", "sick"].filter(function (s) { return H[s]; }).map(function (s) { return '<span><em class="day ' + s + '"></em>' + LOOK[s] + "</span>"; }).join("") + '</p><p class="hint">Tap a past day to correct it.</p>';
}
function goalCard(g) {
  var k = today(), h = ctHistory(S, g, k), t = ctTodo(S, k).filter(function (x) { return x.g.id === g.id; })[0], n = Object.keys(h.days).filter(function (d) { return h.days[d] === "done" || h.days[d] === "extra"; }).length;
  return '<li class="goal"><div class="item"><div class="what"><b>' + esc(g.title) + "</b><span>" + esc(schedWords(ctSched(g, k))) + "</span></div>" + tick("mark", g.id, h.days[k] === "done" || h.days[k] === "extra", "Done today: " + g.title) + '</div><dl><div><dt>Streak</dt><dd>' + many(h.n, h.unit) + "</dd></div><div><dt>Best</dt><dd>" + many(h.best, h.unit) + "</dd></div><div><dt>" + (h.unit === "week" ? "This week" : "Freezes") + "</dt><dd>" + (h.unit === "week" ? (h.week ? h.week.done + " of " + h.week.need : "0") : h.freezes + " of 2") + "</dd></div><div><dt>Days done</dt><dd>" + n + "</dd></div></dl>" + (t && t.risk && !t.done ? '<p class="soon">A small start today keeps it going.</p>' : "") + '<div class="row-btns">' + btn("goal", g.id, "Change", "small") + btn("rest", g.id, h.days[k] === "rest" ? "Not a rest day" : "Rest day", "small") + btn("sick", g.id, h.days[k] === "sick" ? "Not a sick day" : "Sick day", "small") + "</div></li>";
}
function viewArea(id) {
  var k = today(), a = ctArea(S, id, k), G = ctGoals(S, id, k), stars = ctStars(S, id).length, out = "<h1>" + areaName(id) + '</h1><p class="lead">' + (G.length ? "Streak: " + many(a.n, a.unit) + ". Best: " + many(a.best, a.unit) + "." : "No goals here yet.") + "</p>";
  if (stars) { var c = skyCount(id, stars); out += skyRow(id, stars, dark() ? "night" : "day") + '<p class="hint">' + many(stars, "star") + ", one for each day you did something. " + (c.on < c.of ? many(c.of - c.on, "more star") + " until this constellation is whole." : "This constellation is whole.") + "</p>"; }
  if (id === "fin") { var L = ctGet(S, "sheet"); out += L ? '<a class="button wide main" href="' + esc(L) + '" target="_blank" rel="noopener noreferrer">Open my spreadsheet</a>' : btn("tosetup", "", "Add the link to my spreadsheet", "wide quiet"); }
  if (id === "school") out += viewDeadlines(); if (id === "dance") out += viewGigs() + viewVideos();
  out += "<h2>" + (id === "skills" ? "Skills" : "Goals") + '</h2><ul class="cards">' + G.map(goalCard).join("") + "</ul>" + btn("goal", "new:" + id, id === "skills" ? "Add a skill" : "Add a goal", "wide " + (G.length ? "quiet" : "main"));
  return out + (ctGoals(S, id).length ? calendar(id) : "");
}
function viewDeadlines() {
  var D = ctDue(S), open = D.filter(function (d) { return !d.done; }), fin = D.filter(function (d) { return d.done; }).slice(0, 5), one = function (d) { return '<li class="item' + (d.done ? " done" : "") + '"><div class="what"><b>' + esc(d.title) + "</b><span" + (!d.done && ctGap(today(), d.day) <= 1 ? ' class="soon"' : "") + ">" + esc(d.done ? "Finished " + shortDay(d.done) : dueWords(d)) + (d.course ? ", " + esc(d.course) : "") + "</span></div>" + btn("due", d.id, "Edit", "link", ' aria-label="Edit ' + esc(d.title) + '"') + tick("deadline", d.id, d.done, (d.done ? "Not finished: " : "Mark finished: ") + d.title) + "</li>"; };
  return "<h2>Deadlines</h2>" + (open.length ? '<ul class="list">' + open.map(one).join("") + "</ul>" : '<p class="hint">Nothing is due. Add what you know and the app reminds you the evening before and on the day.</p>') + btn("due", "new", "Add a deadline", "wide quiet") + (fin.length ? "<details><summary>Finished lately</summary><ul class=\"list\">" + fin.map(one).join("") + "</ul></details>" : "");
}
function viewGigs() {
  var L = ctGigs(S), old = ctGigs(S, true);
  return "<h2>Projects and connections</h2>" + (L.length ? '<ul class="cards">' + L.map(function (p) {
    var c = ctGig(p); return '<li class="goal"><div class="item"><div class="what"><b>' + esc(p.title) + "</b><span>" + esc([{ brand: "Brand partnership", teach: "Teaching connection" }[p.type] || "", p.client, p.due ? dueWords({ day: p.due }) : ""].filter(Boolean).join(". ")) + "</span></div>" + btn("gig", p.id, "Edit", "link", ' aria-label="Edit ' + esc(p.title) + '"') + "</div>" + (c.of ? '<div class="prog"><progress max="' + c.of + '" value="' + c.n + '" aria-label="Steps done"></progress><span>' + c.n + " of " + c.of + " steps</span></div>" : "") + '<ul class="steps">' + p.steps.map(function (s, i) { return '<li class="' + (s.done ? "done" : "") + '">' + tick("gigstep", p.id + ":" + i, s.done, s.t) + "<span>" + esc(s.t) + "</span></li>"; }).join("") + "</ul>" + (!c.next ? btn("gigend", p.id, "Finish this project", "wide main") : "") + "</li>";
  }).join("") + "</ul>" : '<p class="hint">Add freelance work, brand partnerships and places you want to teach. Each has its own steps.</p>') + btn("gig", "new", "Add a project", "wide quiet") + (old.length ? "<details><summary>Finished projects (" + old.length + ')</summary><ul class="list">' + old.map(function (p) { return '<li class="item"><div class="what"><b>' + esc(p.title) + "</b><span>" + esc([p.client, "finished " + shortDay(p.end)].filter(Boolean).join(", ")) + "</span></div>" + btn("gigend", p.id, "Open again", "small") + "</li>"; }).join("") + "</ul></details>" : "");
}
function viewVideos() {
  var all = ctList(S, "projects").filter(function (p) { return p.kind !== "gig"; }).sort(function (a, b) { return videoAt(b) - videoAt(a) || (a.id < b.id ? -1 : 1); }), work = all.filter(function (p) { return p.stage === "filming" || p.stage === "editing"; }), ideas = all.filter(function (p) { return p.stage === "idea"; }), out = all.filter(function (p) { return p.stage === "posted"; }).sort(function (a, b) { return a.posted > b.posted ? -1 : 1; }), wk = ctWeek(today()), n = out.filter(function (p) { return p.posted >= wk; }).length;
  var tag = function (p) { var a = acct(p.acct); return a ? '<span class="tag">' + esc(a.label) + "</span>" : ""; }, plan = function (p) { return [["film", "Film"], ["edit", "Edit"], ["post", "Post"]].filter(function (f, i) { return p[f[0]] && i >= videoAt(p); }).map(function (f) { return f[1] + " " + shortDay(p[f[0]]); }).join(", "); };
  return "<h2>Videos</h2>" + '<p class="hint">' + many(n, "post") + " this week.</p>" + (work.length ? '<ul class="cards">' + work.map(function (p) {
    var at = videoAt(p); return '<li class="goal"><div class="item"><div class="what"><b>' + esc(p.title) + "</b><span>" + tag(p) + esc(plan(p)) + "</span></div>" + btn("video", p.id, "Edit", "link", ' aria-label="Edit ' + esc(p.title) + '"') + '</div><ol class="track">' + STEP.map(function (s, i) { return '<li class="' + (i < at ? "done" : i === at ? "now" : "") + '">' + s[i < at ? 1 : 0] + "</li>"; }).join("") + "</ol>" + btn("step", p.id, "Mark " + STEP[at][1].toLowerCase(), "wide quiet") + "</li>";
  }).join("") + "</ul>" : "") + btn("video", "new:filming", "Add a video", "wide quiet") +
  "<h2>Ideas</h2>" + (ideas.length ? '<ul class="list">' + ideas.map(function (p) { return '<li class="item"><div class="what"><b>' + esc(p.title) + "</b><span>" + tag(p) + esc(p.topic || "") + "</span></div>" + btn("video", p.id, "Edit", "link", ' aria-label="Edit ' + esc(p.title) + '"') + btn("start", p.id, "Start", "small") + "</li>"; }).join("") + "</ul>" : "") + '<div class="pair">' + btn("video", "new:idea", "Add an idea", "wide quiet") + btn("ideas", "", "Get ideas from Claude", "wide quiet") + "</div>" +
  (out.length ? "<details" + (work.length ? "" : " open") + "><summary>Posted (" + out.length + ')</summary><ul class="list">' + out.slice(0, 30).map(function (p) { return '<li class="item"><div class="what"><b>' + esc(p.title) + "</b><span>" + tag(p) + "Posted " + esc(shortDay(p.posted)) + "</span></div>" + btn("best", p.id, p.best ? "In portfolio" : "Add to portfolio", "small" + (p.best ? " on" : ""), ' aria-pressed="' + !!p.best + '"') + "</li>"; }).join("") + "</ul></details>" : "");
}

/* ---- Set up ---- */
function viewSetup() {
  var opt = function (L, v) { return L.map(function (x) { return '<option value="' + x[0] + '"' + (String(x[0]) === String(v) ? " selected" : "") + ">" + x[1] + "</option>"; }).join(""); }, ends = [[0, "Midnight"], [60, "1 am"], [120, "2 am"], [180, "3 am"], [240, "4 am"]];
  return '<h1>Set up</h1><form id="prefs" class="form"><label>Look<select name="theme">' + opt([["auto", "Follow this device"], ["light", "Light"], ["dark", "Dark"]], ctGet(S, "theme")) + '</select></label><label>My day ends at<select name="dayEnd">' + opt(ends, ctGet(S, "dayEnd")) + '</select></label><div class="pair"><label>Nudge me at<input type="time" name="nudge" required value="' + esc(ctGet(S, "nudge")) + '"></label><label>Evening check-in<input type="time" name="checkin" required value="' + esc(ctGet(S, "checkin")) + '"></label></div><div class="pair"><label>Quiet from<input type="time" name="quietFrom" required value="' + esc(ctGet(S, "quietFrom")) + '"></label><label>Quiet until<input type="time" name="quietTo" required value="' + esc(ctGet(S, "quietTo")) + '"></label></div><label>Link to my spreadsheet<input type="url" name="sheet" inputmode="url" placeholder="https://" value="' + esc(ctGet(S, "sheet")) + '"></label><p class="hint">For now, nudges show at the top of the Today page while the app is open. Phone notifications come in a later stage.</p></form>' +
    '<h2>Accounts I post to</h2><ul class="list">' + accts().map(function (a) { return '<li class="item"><div class="what"><b>' + esc(a.label) + "</b><span>" + esc(a.about || "") + "</span></div>" + btn("acct", a.id, "Edit", "link", ' aria-label="Edit ' + esc(a.label) + '"') + "</li>"; }).join("") + "</ul>" + btn("acct", "new", "Add an account", "wide quiet") +
    '<h2>Backup</h2><p class="hint">A backup is plain, readable text with everything in it. Keep it somewhere private.</p><div class="pair">' + btn("copy", "", "Copy a backup", "wide quiet") + btn("restore", "", "Restore a backup", "wide quiet") + "</div>" + (exAny(S) ? '<h2>Examples</h2>' + btn("clear", "", "Clear the made-up examples", "wide quiet") : "");
}

/* ---- drawing ---- */
function route() { var h = location.hash.slice(1); return h === "setup" || CT_AREAS.some(function (a) { return a[0] === h; }) ? h : "today"; }
function draw(top) {
  var v = route(), k = today(), T = ctTodo(S, k); $("#date").textContent = longDay(k); document.body.dataset.view = v; drawSky(T);
  $("#main").innerHTML = (held ? '<div class="note"><p>' + esc(held) + "</p></div>" : "") + (v === "today" ? viewToday() : v === "setup" ? viewSetup() : viewArea(v));
  $("#nav").innerHTML = [["today", "Today"]].concat(CT_AREAS).map(function (a) { return '<a href="#' + a[0] + '"' + (a[0] === v ? ' aria-current="page"' : "") + ">" + a[1] + "</a>"; }).join("");
  if (top) { scrollTo(0, 0); $("#main").scrollTop = 0; } last = k;
}

/* ---- forms ---- */
function dialog(title, html, words, done, more) {
  dlgSave = done; $("#dlg").innerHTML = '<form method="dialog" class="form" novalidate><h2>' + esc(title) + "</h2>" + html + '<p class="err" role="alert"></p><div class="row-btns"><button type="submit" class="wide main" value="ok">' + esc(words) + '</button><button type="button" class="wide quiet" data-a="close">Cancel</button>' + (more || "") + "</div></form>"; $("#dlg").showModal();
}
function field(label, name, val, more, type) { return "<label>" + label + '<input name="' + name + '" type="' + (type || "text") + '" value="' + esc(val || "") + '" ' + (more || "") + "></label>"; }
function pick(label, name, L, v) { return "<label>" + label + '<select name="' + name + '">' + L.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === v ? " selected" : "") + ">" + esc(x[1]) + "</option>"; }).join("") + "</select></label>"; }
function need(f, name, words) { if (String(f.get(name) || "").trim()) return true; $("#dlg .err").textContent = words; $("#dlg [name=" + name + "]").focus(); return false; }
function goalForm(id) {
  var fresh = id.slice(0, 4) === "new:", area = fresh ? id.slice(4) : S.goals[id].area, g = fresh ? null : S.goals[id], k = today(), s = g ? ctSched(g, k) : area === "school" ? { k: "days", on: [1, 2, 3, 4, 5] } : area === "skills" ? { k: "turn", group: "skill", on: [0, 1, 2, 3, 4, 5, 6] } : { k: "week", n: area === "fin" ? 1 : 3 }, on = s.on || [1, 2, 3, 4, 5];
  var kinds = [["days", "On set days"], ["week", "A number of days a week"]]; if (area === "skills") kinds.push(["lang", "Takes turns: one language a day"], ["skill", "Takes turns: one other skill a day"]); var kind = s.k === "turn" ? s.group : s.k;
  dialog(fresh ? (area === "skills" ? "Add a skill" : "Add a goal for " + areaName(area).toLowerCase()) : "Change this goal", field("The smallest thing that counts as done", "title", g && g.title, 'maxlength="80" placeholder="' + { school: "Study for 20 minutes", fit: "One workout", dance: "15 minutes on a video", fin: "Update the sheet", skills: "Practice for 10 minutes" }[area] + '"') + pick("How often", "kind", kinds, kind) +
    '<fieldset class="wk" data-for="days"><legend>Which days</legend>' + [1, 2, 3, 4, 5, 6, 0].map(function (d) { return '<label class="chip"><input type="checkbox" name="on" value="' + d + '"' + (on.indexOf(d) >= 0 ? " checked" : "") + "><span>" + DAYS[d].slice(0, 3) + "</span></label>"; }).join("") + '</fieldset><div data-for="week">' + pick("Days a week", "n", [1, 2, 3, 4, 5, 6, 7].map(function (n) { return [String(n), String(n)]; }), String(s.n || 3)) + "</div>" + (area === "school" ? '<label class="check"><input type="checkbox" name="dl"' + (!g || g.dl ? " checked" : "") + "> Finishing a deadline also counts</label>" : "") + (g ? '<p class="hint">A change starts today. Days already recorded stay as they are.</p>' : ""), fresh ? "Add it" : "Save", function (f) {
    if (!need(f, "title", "Write what counts as done.")) return false; var kd = f.get("kind"), days = f.getAll("on").map(Number).sort(); if (kd !== "week" && !days.length) { $("#dlg .err").textContent = "Pick at least one day."; return false; }
    var sched = kd === "week" ? { k: "week", n: +f.get("n") } : kd === "days" ? { k: "days", on: days } : { k: "turn", group: kd, on: days }, t = f.get("title").trim();
    if (fresh) { var nid = newId(); act("Goal added.", function () { put("goals", nid, { id: nid, area: area, title: t, from: k, vers: [{ from: k, sched: sched }], ord: Date.now(), dl: f.get("dl") === "on" }); }); } else act("Goal saved.", function () { put("goals", id, ctEdit(S.goals[id], { title: t, sched: sched, dl: f.get("dl") === "on" }, k)); });
  }, g ? '<button type="button" class="wide quiet" data-a="endgoal" data-id="' + esc(id) + '">' + (g.from === k ? "Delete this goal" : "End this goal and keep its history") + "</button>" : ""); kindShown();
}
function kindShown() { var s = $("#dlg [name=kind]"); if (!s) return; document.querySelectorAll("#dlg [data-for]").forEach(function (x) { x.hidden = (x.dataset.for === "week") !== (s.value === "week"); }); }
function dueForm(id) {
  var d = id === "new" ? null : S.deadlines[id], names = {}; ctList(S, "deadlines").forEach(function (x) { if (x.course) names[x.course] = 1; });
  dialog(d ? "Edit deadline" : "Add a deadline", field("What is due", "title", d && d.title, 'maxlength="120"') + field("Class (optional)", "course", d && d.course, 'maxlength="60" list="courses"') + '<datalist id="courses">' + Object.keys(names).map(function (n) { return '<option value="' + esc(n) + '">'; }).join("") + '</datalist><div class="pair">' + field("Day", "day", d ? d.day : ctAdd(today(), 1), "", "date") + field("Time (optional)", "time", d && d.time, "", "time") + "</div>", d ? "Save" : "Add it", function (f) {
    if (!need(f, "title", "Write what is due.") || !need(f, "day", "Pick the day it is due.")) return false; var nid = d ? id : newId();
    act(d ? "Deadline saved." : "Deadline added.", function () { put("deadlines", nid, Object.assign({}, S.deadlines[nid], { id: nid, title: f.get("title").trim(), course: f.get("course").trim(), day: f.get("day"), time: f.get("time") || "" })); });
  }, d ? drop("deadlines", id) : "");
}
function drop(part, id) { return '<button type="button" class="wide quiet" data-a="drop" data-id="' + part + ":" + esc(id) + '">Delete</button>'; }
function videoForm(id) {
  var fresh = id.slice(0, 4) === "new:", p = fresh ? { stage: id.slice(4) } : S.projects[id], idea = p.stage === "idea";
  dialog(fresh ? (idea ? "Add an idea" : "Add a video") : "Edit", field("Title", "title", p.title, 'maxlength="120"') + (accts().length ? pick("For which account", "acct", [["", "Not sure yet"]].concat(accts().map(function (a) { return [a.id, a.label]; })), p.acct || "") : "") + field("Topic (optional)", "topic", p.topic, 'maxlength="160"') + field("Study or source (optional)", "source", p.source, 'maxlength="300"') + '<fieldset><legend>Plan the days (optional)</legend><div class="trio">' + field("Film", "film", p.film, "", "date") + field("Edit", "edit", p.edit, "", "date") + field("Post", "post", p.post, "", "date") + "</div></fieldset>", fresh ? "Add it" : "Save", function (f) {
    if (!need(f, "title", "Give it a title.")) return false; var nid = fresh ? newId() : id, x = {}; ["title", "acct", "topic", "source", "film", "edit", "post"].forEach(function (n) { x[n] = String(f.get(n) || "").trim(); });
    act(fresh ? "Added." : "Saved.", function () { put("projects", nid, Object.assign({ kind: "video", stage: p.stage }, S.projects[nid], x, { id: nid })); });
  }, fresh ? "" : drop("projects", id));
}
var GIG_STEPS = { free: ["Inquiry", "Booked", "Choreographing", "Rehearsals", "Performance or filming", "Paid"], brand: ["Pitched", "In talks", "Terms agreed", "Content made", "Brand approved it", "Posted with the ad label", "Paid"], teach: ["Reached out", "Talked or visited", "Trial class set", "Trial class taught", "Schedule and pay agreed"] };
function gigForm(id) {
  var p = id === "new" ? null : S.projects[id];
  dialog(p ? "Edit project" : "Add a project", pick("What kind", "type", [["free", "Freelance work"], ["brand", "Brand partnership"], ["teach", "Teaching connection"]], p && p.type || "free") + field("Project", "title", p && p.title, 'maxlength="120"') + field("Client, brand or studio (optional)", "client", p && p.client, 'maxlength="80"') + field("Due (optional)", "due", p && p.due, "", "date") + '<label>Steps, one on each line<textarea name="steps" rows="7">' + esc((p ? p.steps.map(function (s) { return s.t; }) : GIG_STEPS.free).join("\n")) + "</textarea></label>" + (p ? "" : '<p class="hint">These are only a start. Change, add or remove any line.</p>'), p ? "Save" : "Add it", function (f) {
    if (!need(f, "title", "Give the project a name.")) return false; var nid = p ? id : newId(), old = p ? p.steps.slice() : [], steps = f.get("steps").split("\n").map(function (t) { return t.trim().slice(0, 120); }).filter(Boolean).map(function (t) { var i = old.findIndex(function (s) { return s.t === t; }), was = i < 0 ? null : old.splice(i, 1)[0]; return was && was.done ? { t: t, done: was.done } : { t: t }; });
    act(p ? "Project saved." : "Project added.", function () { put("projects", nid, Object.assign({ kind: "gig" }, S.projects[nid], { id: nid, title: f.get("title").trim(), type: f.get("type"), client: f.get("client").trim(), due: f.get("due") || "", steps: steps })); });
  }, p ? drop("projects", id) : "");
  /* a new project starts with the steps for its kind, until the steps are edited */
  var kind = $("#dlg [name=type]"), box = $("#dlg [name=steps]"), was = kind.value; if (!p) kind.onchange = function () { if (box.value === GIG_STEPS[was].join("\n")) box.value = GIG_STEPS[kind.value].join("\n"); was = kind.value; };
}
function acctForm(id) {
  var a = id === "new" ? null : S.accts[id]; dialog(a ? "Edit account" : "Add an account", field("Name", "label", a && a.label, 'maxlength="40"') + field("What it is about", "about", a && a.about, 'maxlength="200" placeholder="Used when you ask for ideas"'), a ? "Save" : "Add it", function (f) {
    if (!need(f, "label", "Give the account a name.")) return false; var nid = a ? id : newId(); act("Saved.", function () { put("accts", nid, Object.assign({ ord: Date.now() }, S.accts[nid], { id: nid, label: f.get("label").trim(), about: f.get("about").trim() })); });
  }, a ? drop("accts", id) : "");
}
function checkForm(k) {
  var c = S.checkins[k]; c = c && !c.del ? c : {}; var a = function (label, n) { return "<label>" + label + '<textarea name="' + n + '" rows="2" maxlength="400">' + esc(c[n]) + "</textarea></label>"; };
  dialog("Evening check-in", '<p class="hint">' + esc(longDay(k)) + "</p>" + a("What went well?", "well") + a("What slipped?", "slip") + a("What is first tomorrow?", "first"), "Light the last lantern", function (f) {
    if (!["well", "slip", "first"].some(function (n) { return f.get(n).trim(); })) { $("#dlg .err").textContent = "Write a few words in at least one."; return false; }
    flash = "lantern"; act("The last lantern is lit.", function () { put("checkins", k, { well: f.get("well").trim(), slip: f.get("slip").trim(), first: f.get("first").trim() }); });
  });
}
function dayForm(id) {
  var i = id.indexOf(":"), area = id.slice(0, i), k = id.slice(i + 1), G = ctGoals(S, area).filter(function (g) { return ctOn(g, k); }), early = ctGoals(S, area, today());
  if (!G.length) { if (!early.length) return; dialog(longDay(k), '<p class="hint">No goal had started yet on this day.</p>' + pick("Start one from this day", "g", early.map(function (g) { return [g.id, g.title]; })), "Start it then", function (f) { var g = S.goals[f.get("g")]; act("It now starts on " + shortDay(k) + ".", function () { put("goals", g.id, Object.assign({}, g, { from: k, vers: g.vers.map(function (v, n) { return n ? v : { from: k, sched: v.sched }; }) })); }); }); return; }
  dialog(longDay(k), G.map(function (g) { var m = ctMark(S, g.id, k); return pick(esc(g.title), "g" + g.id, [["", k === today() ? "Not done yet" : "Not done"], ["done", "Done"], ["rest", "Rest day"], ["sick", "Sick day"]], m); }).join(""), "Save", function (f) { act("Day corrected.", function () { G.forEach(function (g) { var v = f.get("g" + g.id); if (v !== ctMark(S, g.id, k)) put("marks", g.id + "|" + k, { s: v }); }); }); });
}
function ideaForm() {
  var L = accts(), prompt = function (id, topic) { var a = acct(id), had = ctList(S, "projects").filter(function (p) { return p.kind !== "gig" && (!id || p.acct === id); }).map(function (p) { return p.title; }).slice(-15); return "Give me 10 ideas for short videos" + (a ? " for my account" + (a.about ? ", which is about " + a.about : "") : "") + (topic ? ". Make them all about " + topic : "") + ". Each one should be quick to film alone and quick to edit. For any idea that makes a factual claim, say what I should look up first." + (had.length ? " I already have these, so don't repeat them: " + had.join("; ") + "." : "") + " Answer with one idea on each line, no numbers and nothing else."; };
  dialog("Get ideas from Claude", (L.length ? pick("For which account", "acct", L.map(function (a) { return [a.id, a.label]; }), L[0].id) : "") + field("Topic (optional)", "topic", "", 'maxlength="160" placeholder="Leave empty for a mix"') + '<label>1. Copy this into Claude<textarea id="ask" rows="6" readonly>' + esc(prompt(L[0] && L[0].id)) + '</textarea></label><button type="button" class="wide quiet" data-a="copyask">Copy it</button><label>2. Paste the ideas you like, one on each line<textarea name="got" rows="5"></textarea></label>', "Save these ideas", function (f) {
    var T = f.get("got").split("\n").map(function (t) { return t.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim().slice(0, 120); }).filter(Boolean).slice(0, 30); if (!T.length) { $("#dlg .err").textContent = "Paste at least one idea first."; return false; }
    act(many(T.length, "idea") + " saved.", function () { T.forEach(function (t) { var id = newId(); put("projects", id, { id: id, kind: "video", stage: "idea", title: t, topic: String(f.get("topic") || "").trim(), acct: f.get("acct") || "" }); }); });
  }); var s = $("#dlg [name=acct]"), t = $("#dlg [name=topic]"), again = function () { $("#ask").value = prompt(s && s.value, t.value.trim()); }; if (s) s.onchange = again; t.oninput = again;
}
function restoreForm() {
  dialog("Restore a backup", '<label>Paste the backup<textarea name="txt" rows="8"></textarea></label><p class="hint">It is merged with what is here. The newest edit of each thing wins.</p>', "Restore", function (f) {
    var x; try { x = JSON.parse(f.get("txt")); } catch (e) { x = null; } if (!ctObj(x) || !ctObj(x.goals) || !ctObj(x.marks)) { $("#dlg .err").textContent = "That is not a whole Citadel backup. Copy all of it and try again."; return false; } if (+x.v > CT_V) { $("#dlg .err").textContent = "That backup comes from a newer version. Update the app first."; return false; }
    held = ""; exClear(S); S = ctMerge(S, x); save(true); draw(); say("Backup restored.");
  });
}

/* ---- what a tap does ---- */
function setMark(id, on, by) { var k = today(); put("marks", id + "|" + k, on ? (by ? { s: "done", by: by } : { s: "done" }) : { s: "" }); }
/* a finished step or deadline also counts for the area's first goal that is still open today */
function countFor(area, by) { var k = today(), g = ctTodo(S, k).filter(function (t) { return t.g.area === area && !t.today && !t.rest && (area !== "school" || t.g.dl); })[0]; if (!g || ctList({ marks: S.marks }, "marks").some(function (m) { return m.by === by && m.s === "done"; })) return; setMark(g.g.id, true, by); flash = area; }
function copy(text, words) { var no = function () { dialog("Copy this", '<label>Select it all and copy<textarea rows="10" readonly>' + esc(text) + "</textarea></label>", "Done", function () {}); }; try { navigator.clipboard.writeText(text).then(function () { say(words); }, no); } catch (e) { no(); } }
var DO = {
  mark: function (id) { var g = S.goals[id], on = ctMark(S, id, today()) === "done"; if (!on) flash = g.area; act(on ? "Marked as not done." : "Done: " + g.title, function () { setMark(id, !on); }); },
  rest: function (id) { var on = ctMark(S, id, today()) === "rest"; act(on ? "Not a rest day." : "Rest day. Your streak is safe.", function () { put("marks", id + "|" + today(), { s: on ? "" : "rest" }); }); },
  sick: function (id) { var on = ctMark(S, id, today()) === "sick"; act(on ? "Not a sick day." : "Sick day. Your streak is safe. Feel better.", function () { put("marks", id + "|" + today(), { s: on ? "" : "sick" }); }); },
  swap: function (group) { var k = today(), L = ctGroup(S, group, k), i = L.findIndex(function (g) { return g.id === ctTurn(S, group, k); }), g = L[(i + 1) % L.length]; act("Today: " + g.title, function () { put("set", "turn|" + group + "|" + k, { val: g.id }); }); },
  deadline: function (id) { var d = S.deadlines[id], k = today(); act(d.done ? "Not finished yet." : "Finished: " + d.title, function () { put("deadlines", id, Object.assign({}, d, { done: d.done ? "" : k })); if (!d.done) countFor("school", id); else Object.keys(S.marks).forEach(function (m) { if (S.marks[m].by === id && S.marks[m].s === "done") put("marks", m, { s: "" }); }); }); },
  step: function (id) { var p = S.projects[id], at = videoAt(p); act(STEP[at][1] + ": " + p.title, function () { put("projects", id, Object.assign({}, p, at === 0 ? { stage: "editing" } : at === 1 ? { cut: true } : { stage: "posted", posted: today() })); countFor("dance", id + ":" + at); }); },
  start: function (id) { act("Moved to videos.", function () { put("projects", id, Object.assign({}, S.projects[id], { stage: "filming" })); }); },
  best: function (id) { var p = S.projects[id]; act(p.best ? "Taken out of your portfolio." : "Added to your portfolio.", function () { put("projects", id, Object.assign({}, p, { best: !p.best })); }); },
  gigstep: function (id) { var i = id.lastIndexOf(":"), p = S.projects[id.slice(0, i)], n = +id.slice(i + 1), was = p.steps[n].done; act(was ? "Step opened again." : "Step done: " + p.steps[n].t, function () { put("projects", p.id, Object.assign({}, p, { steps: p.steps.map(function (s, j) { return j !== n ? s : was ? { t: s.t } : { t: s.t, done: today() }; }) })); }); },
  gigend: function (id) { var p = S.projects[id]; act(p.end ? "Project opened again." : "Project finished. Well done.", function () { put("projects", id, Object.assign({}, p, { end: p.end ? "" : today() })); }); },
  endgoal: function (id) { $("#dlg").close(); var g = S.goals[id], k = today(); act(g.from === k ? "Goal deleted." : "Goal ended.", function () { put("goals", id, g.from === k ? { id: id, del: true } : Object.assign({}, g, { end: k })); }); },
  drop: function (x) { $("#dlg").close(); var i = x.indexOf(":"); act("Deleted.", function () { put(x.slice(0, i), x.slice(i + 1), { id: x.slice(i + 1), del: true }); }); },
  goal: goalForm, due: dueForm, video: videoForm, gig: gigForm, acct: acctForm, checkin: checkForm, day: dayForm, ideas: ideaForm, restore: restoreForm,
  copyask: function () { copy($("#ask").value, "Copied. Paste it into Claude."); },
  copy: function () { copy(JSON.stringify(S), "Backup copied. Paste it somewhere private."); },
  month: function (n) { var m = (month || today().slice(0, 7)).split("-"), d = new Date(+m[0], +m[1] - 1 + +n, 1, 12), y = scrollY; month = ctKey(d).slice(0, 7); draw(); scrollTo(0, y); },
  hush: function (id) { var x = {}; try { x = JSON.parse(store(APP_SEEN) || "{}"); } catch (e) {} var keep = {}; Object.keys(x).slice(-30).forEach(function (k) { keep[k] = 1; }); keep[id] = 1; store(APP_SEEN, JSON.stringify(keep)); draw(); },
  clear: function () { exGone = true; exClear(S); if (save()) { location.hash = "today"; draw(true); say("The examples are gone. Everything from here is yours."); } },
  tosetup: function () { location.hash = "setup"; }, close: function () { $("#dlg").close(); }
};
document.addEventListener("click", function (e) { var b = e.target.closest("[data-a]"); if (b && DO[b.dataset.a]) { e.preventDefault(); DO[b.dataset.a](b.dataset.id); } });
document.addEventListener("change", function (e) {
  if (e.target.name === "kind") kindShown(); var f = e.target.closest("#prefs"); if (!f) return; var n = e.target.name, v = e.target.value.trim();
  if (n === "sheet" && v && !/^https:\/\/[^\s]+$/i.test(v)) { say("That is not a full link. It should start with https://"); return; } if (n !== "sheet" && !v) return;
  setPref(n, n === "dayEnd" ? +v : v); if (save()) say("Saved."); drawSky(ctTodo(S, today()));
});
document.addEventListener("submit", function (e) { e.preventDefault(); if (e.target.id === "prefs") return; var f = new FormData(e.target), fn = dlgSave; if (fn && fn(f) === false) return; $("#dlg").close(); });
addEventListener("hashchange", function () { month = ""; draw(true); });
addEventListener("storage", function (e) { if (e.key === APP_KEY && e.newValue) { try { S = ctNorm(JSON.parse(e.newValue)); } catch (x) { return; } if (!$("#dlg").open && route() !== "setup") draw(); } });
/* a new day, a new sky, or a nudge that is due: look again when the app comes back and once a minute */
function again() { if (!$("#dlg").open && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "") && route() === "today" || last !== today() && !$("#dlg").open) draw(); }
document.addEventListener("visibilitychange", function () { if (!document.hidden) again(); }); setInterval(again, 60000);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { draw(); });
load(); draw(); var skyWatch = new ResizeObserver(function () { drawSky(ctTodo(S, today())); }); skyWatch.observe($("#sky"));
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
