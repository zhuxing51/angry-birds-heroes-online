#!/usr/bin/env node
/* Build a single-file, fully offline version of the game. */
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
const escapedScript = (source) => source.replace(/<\/script/gi, "<\\/script");
const escapedStyle = (source) => source.replace(/<\/style/gi, "<\\/style");

function walk(dir, prefix) {
  let out = {};
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name);
    const stat = fs.statSync(file);
    if (stat.isDirectory()) {
      out = Object.assign(out, walk(file, prefix + name + "/"));
    } else if (/\.(jpe?g|png|webp|svg)$/i.test(name)) {
      const mime = /\.svg$/i.test(name)
        ? "image/svg+xml"
        : /\.png$/i.test(name)
          ? "image/png"
          : /\.webp$/i.test(name)
            ? "image/webp"
            : "image/jpeg";
      out[prefix + name] = `data:${mime};base64,${fs.readFileSync(file).toString("base64")}`;
    }
  }
  return out;
}

let html = read("index.html");

// Inline favicon
const iconBuffer = fs.readFileSync(path.join(root, "assets/favicon.svg"));
html = html.replace(
  /<link rel="icon"[^>]*>/,
  () => `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${iconBuffer.toString("base64")}">`
);

// Inline CSS
const css = escapedStyle(read("css/style.css"));
if (!html.includes('<link rel="stylesheet" href="css/style.css">')) throw new Error("stylesheet link not found");
html = html.replace('<link rel="stylesheet" href="css/style.css">', () => `<style>\n${css}\n</style>`);

// Inline all photos as data URIs for file:// play and the card compendium.
const photos = walk(path.join(root, "assets/photos"), "photos/");
const photoScript = `<script>window.__ABH_PHOTO_DATA__=${JSON.stringify(photos)};</script>`;

// Inline scripts in declared order
const scriptTags = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)];
for (const [tag, rel] of scriptTags) {
  const source = escapedScript(read(rel));
  // Use a function replacement: source code contains "$$" which a string replacement would collapse.
  html = html.replace(tag, () => `<script>\n${source}\n</script>`);
}
if (!html.includes("<script src=")) {
  // Good: everything is inline now.
}
html = html.replace('<script src="js/data.js"></script>', ""); // no-op if already replaced
html = html.replace("</body>", () => `${photoScript}\n</body>`);
html = html.replace(
  "<head>",
  `<head>\n<!-- 愤怒的小鸟英雄传 · 离线单文件版；所有图片、样式、脚本已内嵌。 -->`
);

// photoScript is currently at the end of body, after ui.js would have run.
// Move it before the game scripts so photoUrl() can see the map immediately.
html = html.replace(`${photoScript}\n</body>`, "</body>");
html = html.replace("<script>\n/* 愤怒的小鸟英雄传", () => `${photoScript}\n<script>\n/* 愤怒的小鸟英雄传`);

const standaloneName = "愤怒的小鸟英雄传-离线版.html";
const standalone = path.join(root, standaloneName);
// The offline file has no stable, shareable http(s) URL for invite links, so mark it only for the
// single-file download; dist/index.html (if hosted over https) remains online-capable.
const offlineHtml = html.replace("<head>", '<head>\n<script>window.__ABH_OFFLINE_FILE__=true;</script>');
fs.writeFileSync(standalone, offlineHtml, "utf8");

// dist/index.html is the same single-file page, convenient for static hosting.
const dist = path.join(root, "dist");
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, "index.html"), html, "utf8");
fs.writeFileSync(path.join(dist, ".nojekyll"), "");

console.log(`已生成 ${standaloneName}（${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} MB）`);
console.log(`已同步 dist/index.html 与 dist/.nojekyll；内嵌照片 ${Object.keys(photos).length} 张`);
