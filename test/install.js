/* node test/install.js: the built site is installable, opens with no internet, keeps its data, and picks up a new version. */
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path"), assert = require("assert");
let pw; try { pw = require("playwright"); } catch (e) { pw = require("/opt/node-tools/node_modules/playwright"); }
const root = fs.mkdtempSync(os.tmpdir() + "/citadel-"), types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
fs.cpSync(path.join(__dirname, "../dist"), root, { recursive: true });
(async () => {
  const srv = http.createServer((q, r) => { let u = q.url.split("?")[0].replace(/^\/citadel\//, ""); fs.readFile(path.join(root, u || "index.html"), (e, b) => { r.writeHead(e ? 404 : 200, { "content-type": types[path.extname(u || "x.html")] || "text/plain" }); r.end(e ? "" : b); }); }).listen(0); await new Promise(r => srv.once("listening", r));
  const url = "http://localhost:" + srv.address().port + "/citadel/", b = await pw.chromium.launch(), c = await b.newContext(), p = await c.newPage(), errs = []; p.on("console", m => m.type() === "error" && errs.push(m.text())); p.on("pageerror", e => errs.push(e.stack));
  await p.goto(url); await p.evaluate(() => navigator.serviceWorker.ready); const cdp = await c.newCDPSession(p), bad = (await cdp.send("Page.getInstallabilityErrors")).installabilityErrors.filter(e => e.errorId !== "in-incognito"); assert.deepEqual(bad, []);
  assert.deepEqual((await cdp.send("Page.getAppManifest")).errors, []);
  await p.click("text=Clear them"); await p.click("text=Add a goal for school"); await p.fill("[name=title]", "Small goal"); await p.selectOption("[name=kind]", "week"); await p.click("#dlg button[type=submit]"); await p.click("#main .main");
  srv.closeAllConnections(); await new Promise(r => srv.close(r)); await p.goto(url); await p.reload(); assert.match(await p.locator("#main").innerText(), /Small goal/); assert.ok(await p.evaluate(() => document.fonts.load("700 20px Philosopher").then(f => f.length))); assert.equal(await p.locator(".tick.on").count(), 1);
  assert.deepEqual(errs, []);
  /* a new version arrives, and nothing typed is lost */
  fs.appendFileSync(root + "/app.js", "\ndocument.title='New';"); fs.writeFileSync(root + "/sw.js", fs.readFileSync(root + "/sw.js", "utf8").replace(/citadel-files-[0-9a-f]+/, "citadel-files-next")); const port = +new URL(url).port; await new Promise(r => srv.listen(port, r));
  await p.reload(); for (let i = 0, k; i < 40 && k !== "citadel-files-next"; i++) { await p.waitForTimeout(250); k = await p.evaluate(() => caches.keys().then(k => k.join())); } await p.reload(); assert.equal(await p.title(), "New"); assert.match(await p.locator("#main").innerText(), /Small goal/);
  await b.close(); srv.closeAllConnections(); srv.close(); fs.rmSync(root, { recursive: true }); console.log("install, offline and update passed");
})().catch(e => { console.error(e); process.exit(1); });
