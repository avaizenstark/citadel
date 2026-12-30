/* node test/screens.js: opens dist/ in a real browser, at phone, tablet and computer sizes, and uses it. Needs Playwright. */
const http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");
let pw; try { pw = require("playwright"); } catch (e) { pw = require("/opt/node-tools/node_modules/playwright"); }
const root = path.join(__dirname, "../dist"), out = process.env.SHOTS || "", types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const sizes = { iphone: [440, 956], ipad: [820, 1180], mac: [1440, 900] };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === "/" ? "index.html" : q.url.split("?")[0]); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "content-type": types[path.extname(f)] || "text/plain" }); r.end(e ? "" : b); }); }).listen(0); await new Promise(r => srv.once("listening", r));
  const url = "http://localhost:" + srv.address().port + "/", br = await pw.chromium.launch(), errs = [];
  const open = async (size, scheme, at) => { const c = await br.newContext({ viewport: { width: sizes[size][0], height: sizes[size][1] }, colorScheme: scheme, hasTouch: size !== "mac", timezoneId: "America/Chicago" }), p = await c.newPage(); p.on("console", m => m.type() === "error" && !/favicon/.test(m.location().url) && errs.push(size + ": " + m.text())); p.on("pageerror", e => errs.push(size + ": " + e.stack)); await p.clock.install({ time: new Date(at || "2027-03-10T15:00:00-06:00") }); await p.goto(url); return p; };
  for (const size of Object.keys(sizes)) for (const scheme of ["dark", "light"]) {
    const p = await open(size, scheme);
    for (const v of ["today", "school", "fit", "dance", "fin", "skills", "setup"]) {
      await p.evaluate(h => { location.hash = h; }, v); await p.waitForTimeout(60);
      const bad = await p.evaluate(() => { const o = []; if (document.documentElement.scrollWidth > innerWidth) o.push("page scrolls sideways"); document.querySelectorAll("#main button,#main a,nav a,#gear").forEach(b => { const r = b.getBoundingClientRect(); if (r.width && (r.height < 27 || r.width < 40 || r.right > innerWidth + 1)) o.push(b.textContent + " " + Math.round(r.width) + "x" + Math.round(r.height)); }); return o; });
      if (bad.length) errs.push([size, scheme, v, bad.join("; ")].join(" ")); if (out) await p.screenshot({ path: `${out}/${size}-${scheme}-${v}.png`, fullPage: size !== "mac" });
    }
    await p.context().close();
  }
  /* what the brief asks for: add a goal, finish it, undo it, and see the right streak after closing and reopening */
  const go = async (p, t) => { await p.click("nav >> text=" + t); await p.waitForSelector(`nav a[aria-current]:text-is("${t}")`); };
  const p = await open("iphone", "dark"), txt = s => p.locator(s).first().innerText(), dlg = p.locator("#dlg"), S = () => p.evaluate(() => JSON.parse(localStorage["citadel-v1"]));
  await p.click("text=Clear them"); assert.match(await txt("#main"), /Light the first beacon/); await p.reload(); assert.match(await txt("#main"), /Light the first beacon/);
  await p.click("text=Add a goal for school"); await dlg.locator("button[type=submit]").click(); assert.match(await dlg.innerText(), /Write what counts/);
  await dlg.locator("[name=title]").fill('Read <b>"one"</b> page'); if (out) await p.screenshot({ path: out + "/dlg-goal.png" }); await dlg.locator("button[type=submit]").click(); assert.match(await txt("h1"), /Read <b>"one"<\/b> page/);
  await p.click("#main .main"); assert.match(await txt(".list"), /1-day streak/); if (out) await p.waitForTimeout(500), await p.screenshot({ path: out + "/done.png" });
  await p.reload(); assert.match(await txt(".list"), /1-day streak/);
  await p.click(".tick"); assert.match(await txt(".list"), /0-day streak/); await p.reload(); assert.match(await txt(".list"), /0-day streak/);
  await p.click(".tick"); await p.click("#toast button"); assert.match(await txt(".list"), /0-day streak/); await p.click(".tick");
  await p.clock.setSystemTime(new Date("2027-03-11T09:00:00-06:00")); await p.reload(); assert.match(await txt("h1"), /Read/); await p.click("#main .main"); assert.match(await txt(".list"), /2-day streak/);
  /* a missed day, then a correction */
  await p.clock.setSystemTime(new Date("2027-03-15T09:00:00-05:00")); await p.reload(); assert.match(await txt(".list"), /0-day streak/);
  await go(p, "School"); await p.click('[data-id="school:2027-03-12"]'); await dlg.locator("select").first().selectOption("done"); await dlg.locator("button[type=submit]").click(); assert.match(await txt(".lead"), /Streak: 3 days/);
  /* a deadline, which also counts for school */
  await p.click("text=Add a deadline"); await dlg.locator("[name=title]").fill("Paper"); await dlg.locator("[name=day]").fill("2027-03-16"); await dlg.locator("[name=time]").fill("23:59"); await dlg.locator("button[type=submit]").click(); assert.match(await txt("#main"), /Due tomorrow at 11:59/);
  await p.click('[aria-label="Mark finished: Paper"]'); assert.match(await txt(".lead"), /Streak: 4 days/); await p.click("#toast button"); assert.match(await txt(".lead"), /Streak: 3 days/);
  /* freelance steps, a video through its three steps, and pasted ideas */
  await go(p, "Dance"); await p.click("text=Add a project"); await dlg.locator("[name=title]").fill("Mural"); assert.match(await dlg.locator("[name=steps]").inputValue(), /^Inquiry\n.*\nChoreographing/); if (out) await p.screenshot({ path: out + "/dlg-gig.png" }); await dlg.locator("[name=type]").selectOption("teach"); assert.match(await dlg.locator("[name=steps]").inputValue(), /^Reached out/); await dlg.locator("[name=type]").selectOption("brand"); assert.match(await dlg.locator("[name=steps]").inputValue(), /^Pitched/); if (out) await p.screenshot({ path: out + "/dlg-brand.png" }); await dlg.locator("[name=steps]").fill("Mine"); await dlg.locator("[name=type]").selectOption("free"); assert.equal(await dlg.locator("[name=steps]").inputValue(), "Mine"); await dlg.locator("[name=type]").selectOption("brand"); await dlg.locator("[name=steps]").fill("Sketch\n\nPaint"); await dlg.locator("button[type=submit]").click(); assert.match(await txt("#main"), /Brand partnership[^]*0 of 2 steps/);
  await p.click('[aria-label="Sketch"]'); assert.match(await txt("#main"), /1 of 2 steps/); await p.click('[aria-label="Paint"]'); await p.click("text=Finish this project"); assert.match(await txt("#main"), /Finished projects \(1\)/);
  await p.click("text=Add a video"); await dlg.locator("[name=title]").fill("Clip"); await dlg.locator("[name=edit]").fill("2027-03-15"); await dlg.locator("button[type=submit]").click();
  await p.click("text=Mark filmed"); await go(p, "Today"); assert.match(await txt("#main"), /Edit: Clip/); await p.click("#main >> text=Edited"); await p.reload(); await go(p, "Dance"); await p.click("text=Mark posted"); assert.match(await txt("#main"), /Posted \(1\)/);
  await p.click("text=Get ideas from Claude"); await dlg.locator("[name=topic]").fill("strength"); assert.match(await dlg.locator("#ask").inputValue(), /all about strength\./); await dlg.locator("[name=got]").fill("1. One\n- Two\n\n"); if (out) await p.screenshot({ path: out + "/dlg-ideas.png" }); await dlg.locator("button[type=submit]").click(); assert.deepEqual(Object.values((await S()).projects).filter(x => x.stage === "idea").map(x => x.title).sort(), ["One", "Two"]); assert.match(await txt("#main"), /strength/);
  /* skills take turns, and the swap button */
  await go(p, "Skills"); for (const [t, k] of [["Lang A", "lang"], ["Lang B", "lang"], ["Skill A", "skill"], ["Skill B", "skill"]]) { await p.click("text=Add a skill"); await dlg.locator("[name=title]").fill(t); await dlg.locator("[name=kind]").selectOption(k); await dlg.locator("button[type=submit]").click(); }
  await go(p, "Today"); let a = await txt(".list"); assert.equal((a.match(/Lang [AB]/g) || []).length, 1); assert.equal((a.match(/Skill [AB]/g) || []).length, 1); await p.locator("text=Swap").first().click(); assert.notEqual((await txt(".list")).match(/Lang [AB]/)[0], a.match(/Lang [AB]/)[0]);
  /* the evening check-in, and its first job the next day */
  await p.clock.setSystemTime(new Date("2027-03-15T21:30:00-05:00")); await p.reload(); assert.ok(await p.locator(".nudge").count()); if (out) await p.screenshot({ path: out + "/evening.png", fullPage: true });
  await p.click("text=Do the evening check-in"); await dlg.locator("[name=first]").fill("Print the form"); await dlg.locator("button[type=submit]").click(); await p.clock.setSystemTime(new Date("2027-03-16T09:00:00-05:00")); await p.reload(); assert.match(await txt("#main"), /First today: Print the form/);
  /* settings stick; a bad link is refused; backup and restore */
  await p.click("#gear"); await p.selectOption("[name=theme]", "light"); await p.fill("[name=sheet]", "javascript:alert(1)"); await p.locator("[name=sheet]").blur(); assert.match(await txt("#toast"), /not a full link/); await p.fill("[name=sheet]", "https://example.com/sheet"); await p.locator("[name=sheet]").blur(); await p.reload(); assert.equal(await p.locator("html").getAttribute("data-theme"), "light");
  await go(p, "Finances"); assert.equal(await p.locator("a.button").first().getAttribute("href"), "https://example.com/sheet");
  const kept = JSON.stringify(await S()), q = await open("ipad", "dark", "2027-03-16T09:05:00-05:00"); await q.click("#gear"); await q.click("text=Restore a backup"); await q.fill("[name=txt]", "nope"); await q.click("#dlg button[type=submit]"); assert.match(await q.locator("#dlg").innerText(), /not a whole Citadel backup/); await q.fill("[name=txt]", kept); await q.click("#dlg button[type=submit]"); await go(q, "School"); assert.match(await q.locator("#main").innerText(), /Read <b>/); assert.doesNotMatch(JSON.stringify(await q.evaluate(() => Object.values(JSON.parse(localStorage["citadel-v1"]).goals).filter(g => !g.del).map(g => g.id))), /ex-/);
  /* damaged data is kept, never written over */
  await q.evaluate(() => { localStorage["citadel-v1"] = "{broken"; }); await q.reload(); assert.match(await q.locator("#main").innerText(), /could not be read/); await q.click("text=Add a goal"); await q.fill("[name=title]", "x"); await q.click("#dlg button[type=submit]"); assert.equal(await q.evaluate(() => localStorage["citadel-v1"]), "{broken");
  await br.close(); srv.close(); if (errs.length) { console.log(errs.join("\n")); process.exit(1); } console.log("all screens and buttons passed");
})().catch(e => { console.error(e); process.exit(1); });
