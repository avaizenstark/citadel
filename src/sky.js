/* The picture. Every light stands for something real: a star is a day something was done in that area, a beacon is lit when
   today's part is done, and the lantern on the wall is the evening check-in. It is drawn to the size of its box. */
var SKY_PHASE = {
  dawn: { sky: ["#F3C9C8", "#F0B4B2", "#F9DDA6"], ink: "#3A1746", hill: "#D98892", join: "#8E5C86", star: "#4B2358", wall: "#7B4478", tower: "#5C2C63", trim: "#8E5C86", dim: "#3F1B49", ember: "#B4576A", glow: "#FFF1B8", edge: "#9A5A0C", lab: "#FFF4EA" },
  day: { sky: ["#C3CEF0", "#EBCBD6", "#F9E3BE"], ink: "#33174A", hill: "#C9839A", join: "#7E5590", star: "#432058", wall: "#74427A", tower: "#562A62", trim: "#8E5C86", dim: "#3F1B49", ember: "#B4576A", glow: "#FFF6CF", edge: "#9A5A0C", lab: "#FFF4EA" },
  dusk: { sky: ["#2B1F55", "#7A3F6D", "#D98892"], ink: "#FBEDE8", hill: "#5F2C5C", join: "#C9B2DC", star: "#FFE9B0", wall: "#351A43", tower: "#270F34", trim: "#6B3F75", dim: "#4A2A55", ember: "#C96A78", glow: "#FFD777", edge: "#FFD777", lab: "#F6E3DF" },
  night: { sky: ["#141C46", "#3A2458", "#7D4269"], ink: "#FBEDE8", hill: "#4A2453", join: "#B9A6D6", star: "#FFE9B0", wall: "#2A1337", tower: "#210E2D", trim: "#5B3566", dim: "#4A2A55", ember: "#B4576A", glow: "#FFD777", edge: "#FFD777", lab: "#F6E3DF" }
};
/* the constellations: a book, a barbell, a dancer, a key and a ladder. Stars arrive in this order, and a line joins two once both are there */
var SKY_SHAPE = {
  school: { p: [[.5, .2], [.5, .4], [.5, .6], [.5, .8], [.25, .05], [0, .2], [0, .8], [.25, .65], [.75, .05], [1, .2], [1, .8], [.75, .65]], e: [[0, 1], [1, 2], [2, 3], [0, 4], [4, 5], [5, 6], [6, 7], [7, 3], [0, 8], [8, 9], [9, 10], [10, 11], [11, 3]] },
  fit: { p: [[.16, .5], [.84, .5], [.16, .2], [.16, .8], [.84, .2], [.84, .8], [0, .34], [0, .66], [1, .34], [1, .66]], e: [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [2, 6], [6, 7], [7, 3], [4, 8], [8, 9], [9, 5]] },
  dance: { p: [[.5, 0], [.5, .22], [.48, .55], [.05, .05], [.98, .34], [.22, .68], [-.02, .55], [.6, .78], [.62, 1.02]], e: [[0, 1], [1, 2], [1, 3], [1, 4], [2, 5], [5, 6], [2, 7], [7, 8]] },
  fin: { p: [[0, .5], [.2, .25], [.42, .5], [.2, .75], [.72, .5], [1, .5], [.72, .75], [1, .78]], e: [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [4, 5], [4, 6], [5, 7]] },
  skills: { p: [[.22, 1], [.72, 1], [.25, .75], [.7, .75], [.28, .5], [.68, .5], [.31, .25], [.66, .25], [.34, 0], [.64, 0]], e: [[0, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 5], [4, 6], [5, 7], [6, 7], [6, 8], [7, 9]] }
};
var SKY_FLAME = "M0 0C-9 -4 -10 -13 -5 -20C-4 -16 -2 -16 -1 -18C-1 -25 2 -29 5 -33C5 -26 12 -20 11 -11C10 -4 6 0 0 0z";
function skyPhase(now, dark) { var h = new Date(now).getHours(), p = h < 5 || h >= 20 ? "night" : h < 8 ? "dawn" : h < 17 ? "day" : "dusk"; return dark && (p === "dawn" || p === "day") ? "dusk" : p; }
function skyN(v) { return String(Math.round(v * 10) / 10); }
/* n stars: which of them are in the constellation being drawn now, and how many are finished */
function skyCount(area, n) { var of = SKY_SHAPE[area].p.length, whole = n ? Math.floor((n - 1) / of) : 0; return { whole: whole, on: n - whole * of, of: of }; }
function skyShape(P, area, n, cx, cy, size, k, id) {
  var sh = SKY_SHAPE[area], at = sh.p.map(function (p) { return [cx + (p[0] - .5) * size, cy + (p[1] - .5) * size]; }), f = skyN;
  var lines = sh.e.filter(function (e) { return e[0] < n && e[1] < n; }).map(function (e) { return "M" + f(at[e[0]][0]) + " " + f(at[e[0]][1]) + "L" + f(at[e[1]][0]) + " " + f(at[e[1]][1]); }).join("");
  return '<path d="' + (lines || "M0 0") + '" fill="none" stroke="' + P.join + '" stroke-width="' + f(1.1 * k) + '"></path>' + at.slice(0, n).map(function (a, i) {
    return '<circle' + (id && i === n - 1 ? ' id="' + id + '"' : "") + ' cx="' + f(a[0]) + '" cy="' + f(a[1]) + '" r="' + f((i === n - 1 ? 3.4 : i % 3 ? 2.2 : 2.8) * k) + '" fill="' + P.star + '"></circle>';
  }).join("");
}
/* o: { w, h, phase, areas: [{ id, name, n: stars, lit, risk, any }], lantern } */
function skyDraw(o) {
  var P = SKY_PHASE[o.phase], W = o.w, H = o.h, f = skyN, k = Math.max(.8, Math.min(W / 390, H / 384, 2)), out = [], n = o.areas.length, hz = H - 82 * k, step = W / n;
  out.push('<defs><linearGradient id="skyg" x1="0" y1="0" x2="0" y2="1">' + P.sky.map(function (c, i) { return '<stop offset="' + [0, .55, .92][i] + '" stop-color="' + c + '"></stop>'; }).join("") + '</linearGradient></defs><rect width="' + W + '" height="' + H + '" fill="url(#skyg)"></rect>');
  out.push('<path d="M0 ' + f(hz - 14 * k) + "C" + f(W * .2) + " " + f(hz - 52 * k) + " " + f(W * .32) + " " + f(hz - 6 * k) + " " + f(W * .5) + " " + f(hz - 26 * k) + "S" + f(W * .84) + " " + f(hz - 58 * k) + " " + W + " " + f(hz - 20 * k) + "V" + H + 'H0z" fill="' + P.hill + '"></path>');
  var wy = hz - 30 * k, tooth = 15 * k, teeth = ""; for (var x = 0; x < W + tooth; x += tooth) teeth += "h" + f(tooth / 2) + "v" + f(-7 * k) + "h" + f(tooth / 2) + "v" + f(7 * k);
  out.push('<path d="M0 ' + f(wy) + teeth + "V" + H + 'H0z" fill="' + P.wall + '"></path>');
  var tall = [112, 84, 100, 74, 92], size = Math.min(step * .7, (hz - 190 * k) * .8 + 20 * k, 150), top = 64 + size / 2;
  o.areas.forEach(function (a, i) {
    var cx = step * (i + .5), w = Math.min(42 * k, step * .56), ty = hz - tall[i] * k, c = skyCount(a.id, a.n), crown = "", q, body = "";
    var cy = Math.min(top + (i % 2 ? 12 * k : 0), ty - 58 * k - size / 2); cy = Math.max(cy, 58 + size / 2);
    for (q = 0; q < 6; q++) crown += "h" + f(w / 7) + "v" + f((q % 2 ? -6 : 6) * k);
    body += '<path d="M' + f(cx - w / 2) + " " + H + "V" + f(ty) + crown + "h" + f(w / 7) + "V" + H + 'z" fill="' + P.tower + '"></path><path d="M' + f(cx - w / 2 - 3 * k) + " " + f(ty + 16 * k) + "h" + f(w + 6 * k) + "v" + f(4 * k) + "h" + f(-w - 6 * k) + 'z" fill="' + P.trim + '"></path>';
    var win = "M" + f(cx - 4 * k) + " " + f(ty + 46 * k) + "v" + f(-10 * k) + "a" + f(4 * k) + " " + f(4 * k) + " 0 0 1 " + f(8 * k) + " 0v" + f(10 * k) + "z", fy = ty - 5 * k;
    body += '<path d="' + win + '" fill="' + (a.lit ? "#FFD777" : P.dim) + '"></path><path d="M' + f(cx - 10 * k) + " " + f(fy) + "h" + f(20 * k) + "l" + f(-4 * k) + " " + f(8 * k) + "h" + f(-12 * k) + 'z" fill="' + P.trim + '"></path>';
    var flame = function (s, fill, more) { return '<path d="' + SKY_FLAME + '" transform="translate(' + f(cx) + " " + f(fy) + ") scale(" + f(s * k) + ')" fill="' + fill + '"' + (more || "") + "></path>"; };
    if (a.lit) body += '<circle cx="' + f(cx) + '" cy="' + f(fy - 15 * k) + '" r="' + f(30 * k) + '" fill="' + P.glow + '" opacity=".22"></circle><circle cx="' + f(cx) + '" cy="' + f(fy - 15 * k) + '" r="' + f(20 * k) + '" fill="' + P.glow + '" opacity=".32"></circle><g class="flame" id="flame-' + a.id + '">' + flame(1, "#FFD777", ' stroke="' + P.edge + '" stroke-width="1"') + flame(.5, "#FFF6DC") + "</g>";
    else if (a.any) body += '<g class="' + (a.risk ? "flicker" : "") + '">' + flame(.42, P.ember) + "</g>";
    out.push('<a href="#' + a.id + '" aria-label="' + a.name + ": " + (a.lit ? "done today" : a.any ? "not done yet" : "no goals yet") + ", " + a.n + (a.n === 1 ? " star" : " stars") + '"><rect x="' + f(cx - step / 2) + '" y="' + f(cy - size / 2) + '" width="' + f(step) + '" height="' + f(H - cy + size / 2) + '" fill="#000" fill-opacity="0"></rect>' + (a.n ? skyShape(P, a.id, c.on, cx, cy, size, Math.sqrt(k), "star-" + a.id) : "") + body +
      '<text x="' + f(cx) + '" y="' + f(hz + 8 * k) + '" text-anchor="middle" font-size="' + f(Math.max(13, Math.min(17, 12.5 * k))) + '" font-weight="700" fill="' + P.lab + '">' + a.name + "</text></a>");
  });
  /* the last lantern, by the gate */
  var lx = step * 3, ly = hz + 38 * k, on = o.lantern;
  out.push('<g aria-hidden="true"><path d="M' + f(lx) + " " + f(ly - 16 * k) + "v" + f(-8 * k) + '" stroke="' + P.trim + '" stroke-width="' + f(2 * k) + '"></path>' + (on ? '<circle cx="' + f(lx) + '" cy="' + f(ly - 6 * k) + '" r="' + f(22 * k) + '" fill="#FFD777" opacity=".25"></circle>' : "") + '<path id="lantern" d="M' + f(lx - 7 * k) + " " + f(ly - 14 * k) + "h" + f(14 * k) + "l" + f(3 * k) + " " + f(16 * k) + "h" + f(-20 * k) + 'z" fill="' + (on ? "#FFD777" : P.dim) + '" stroke="' + P.trim + '" stroke-width="' + f(2 * k) + '"></path></g>');
  return '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="group" aria-label="The citadel tonight">' + out.join("") + "</svg>";
}
/* an area's own page: each finished constellation, then the one being drawn */
function skyRow(area, n, phase) {
  var P = SKY_PHASE[phase], c = skyCount(area, n), show = Math.min(c.whole, 3), W = 350, H = 92, out = "", i, cx = 46;
  for (i = 0; i < show; i++) { out += skyShape(P, area, c.of, cx, 46, 50, .7); cx += 78; }
  if (n) out += skyShape(P, area, c.on, cx + 8, 46, 62, 1);
  return '<svg class="row" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + n + ' stars"><defs><linearGradient id="skyr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + P.sky[0] + '"></stop><stop offset="1" stop-color="' + P.sky[1] + '"></stop></linearGradient></defs><rect width="' + W + '" height="' + H + '" rx="14" fill="url(#skyr)"></rect>' + out + "</svg>";
}
if (typeof module !== "undefined") module.exports = { SKY_SHAPE: SKY_SHAPE, skyCount: skyCount, skyPhase: skyPhase };
