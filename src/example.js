/* Made-up data to look around with. Its ids start with "ex-", so one tap clears it and touches nothing else. */
function exMake(today) {
  var S = ctNew(), from = ctAdd(ctWeek(today), -56), t = 1, days = { k: "days", on: [1, 2, 3, 4, 5] };
  function goal(id, area, title, sched, more) { S.goals["ex-" + id] = Object.assign({ id: "ex-" + id, area: area, title: title, from: from, vers: [{ from: from, sched: sched }], ord: t, at: t }, more); }
  function put(part, id, x) { S[part]["ex-" + id] = Object.assign({ id: "ex-" + id, at: t }, x); }
  goal("study", "school", "Read for 30 minutes", days, { dl: true }); goal("move", "fit", "Move for 20 minutes", { k: "week", n: 3 }); goal("video", "dance", "Work on a video", { k: "week", n: 3 });
  goal("sheet", "fin", "Look over the budget", { k: "week", n: 1 }); ["Italian", "Greek"].forEach(function (x, i) { goal("l" + i, "skills", "Practice " + x, { k: "turn", group: "lang", on: [1, 2, 3, 4, 5] }); }); ["guitar", "sketching", "juggling"].forEach(function (x, i) { goal("s" + i, "skills", "Practice " + x, { k: "turn", group: "skill", on: [1, 2, 3, 4, 5] }); });
  for (var k = from, i = 0; k < today; k = ctAdd(k, 1), i++) {
    var w = ctWd(k), mark = function (id, s) { S.marks["ex-" + id + "|" + k] = { s: s || "done", at: t }; };
    if (w > 0 && w < 6 && i !== 16 && i !== 38) mark("study"); if (w === 1 || w === 3 || w === 6 && i !== 26) mark("move"); if (w === 2 || w === 4 || w === 0) mark("video"); if (w === 0) mark("sheet"); if (i !== 30) ["lang", "skill"].forEach(function (g) { var id = ctTurn(S, g, k); if (id) mark(id.slice(3)); });
  }
  put("deadlines", "a", { title: "Reading response", course: "Seminar", day: ctAdd(today, 1), time: "23:59" }); put("deadlines", "b", { title: "Group outline", course: "Workshop", day: ctAdd(today, 5), time: "" });
  put("accts", "one", { label: "Main account", about: "dance videos", ord: 1 }); put("accts", "two", { label: "Second account", about: "short lessons", ord: 2 });
  put("projects", "v1", { kind: "video", title: "Rooftop routine", acct: "ex-one", stage: "editing", edit: today, post: ctAdd(today, 2) }); put("projects", "v2", { kind: "video", title: "Three warm-ups", acct: "ex-two", stage: "filming", topic: "Warming up", film: ctAdd(today, 1) });
  put("projects", "v3", { kind: "video", title: "One song, five styles", acct: "ex-one", stage: "idea" }); put("projects", "v4", { kind: "video", title: "Studio showcase", acct: "ex-one", stage: "posted", posted: ctAdd(today, -3), best: true });
  put("projects", "g1", { kind: "gig", title: "Poster for a cafe", client: "Corner Cafe", due: ctAdd(today, 9), steps: [{ t: "Agree the brief", done: ctAdd(today, -4) }, { t: "First sketch", done: ctAdd(today, -1) }, { t: "Final art" }, { t: "Send the invoice" }] });
  S.checkins[ctAdd(today, -1)] = { well: "Finished the first cut", slip: "Started late", first: "Open the reading before lunch", at: t, ex: true };
  return S;
}
function exIs(k) { return k.slice(0, 3) === "ex-"; }
function exAny(S) { return CT_PARTS.some(function (p) { return Object.keys(S[p]).some(function (k) { return exIs(k) || S[p][k].ex; }); }); }
function exClear(S) { CT_PARTS.forEach(function (p) { Object.keys(S[p]).forEach(function (k) { if (exIs(k) || S[p][k].ex) delete S[p][k]; }); }); return S; }
