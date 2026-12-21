import fs from "node:fs";
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
process.chdir("training");
const pages = fs
  .readFileSync("guide.txt", "utf8")
  .trim()
  .replaceAll("\r", "")
  .split("\n#\n")
  .map((s) => s.split("\n").map((r) => r.split("|")));
const x = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const n = (i) => String(i + 1).padStart(2, "0");
const flow = (s) =>
  '<div class="flow">' +
  s
    .split(" > ")
    .map((t) => "<span>" + x(t) + "</span>")
    .join("<b>→</b>") +
  "</div>";
const palette = [
  "#0c897f",
  "#346498",
  "#d28337",
  "#6e68ac",
  "#698099",
  "#9a5767",
  "#437c95",
  "#48645d",
];
function chart(s) {
  const rows = s.split(",").map((a) => a.split("=")),
    max = Math.max(...rows.map((r) => +r[1]));
  return (
    '<div class="bars">' +
    rows
      .map(
        ([k, v], i) =>
          "<div><span>" +
          k +
          '</span><section><i style="width:' +
          (100 * v) / max +
          "%;background:" +
          palette[i] +
          '"></i></section><b>' +
          v +
          "</b></div>",
      )
      .join("") +
    "</div>"
  );
}
function block([title, s], i) {
  const k = title[0],
    t = x(title.slice(1));
  if (k === "!") return "<aside><b>" + t + "</b><p>" + x(s) + "</p></aside>";
  if (k === "~")
    return (
      '<figure><img src="data:image/jpeg;base64,' +
      fs.readFileSync("../tour/" + title.slice(1) + ".jpg").toString("base64") +
      '"><figcaption>' +
      x(s) +
      "</figcaption></figure>"
    );
  if (k === "@" || k === "%")
    return (
      '<div class="graph"><h3>' +
      t +
      "</h3>" +
      (k === "@" ? flow(s) : chart(s)) +
      "</div>"
    );
  return (
    "<article><em>" +
    n(i) +
    "</em><div><h3>" +
    x(title) +
    "</h3><p>" +
    x(s) +
    "</p></div></article>"
  );
}
const css = `@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;color:#102c45;font:16px/1.45 "Segoe UI",Arial,sans-serif;-webkit-print-color-adjust:exact}main{width:210mm;height:296.7mm;padding:13mm 15mm 16mm;position:relative;break-after:page}main:last-child{break-after:auto}header,footer,.flow,.bars div{display:flex;align-items:center;justify-content:space-between}header{font-weight:700;font-size:14px}header b{background:#0a8079;color:white;padding:4px 8px;margin-right:9px;border-radius:7px}header small,footer{letter-spacing:1.3px;font-size:11px;font-weight:600;color:#506981}footer{position:absolute;bottom:10mm;left:15mm;right:15mm;border-top:1px solid #cddde4;padding-top:9px}h1{font-size:31px;line-height:1.14;margin:6px 0 8px;letter-spacing:-.7px}h2{font-size:12px;color:#80e5d8;margin:0;text-transform:uppercase;letter-spacing:2px}.hero{padding:21px 24px;border-radius:15px;background:#112e48;color:white;margin:20px 0 14px}.hero div{color:#deecf4;font-size:14px}.flow{gap:6px;color:#118379}.flow span{flex:1;text-align:center;background:#e5f6f3;color:#0c625f;font-size:14px;line-height:1.25;border-radius:8px;padding:11px 3px;font-weight:650}.body{margin-top:10px}article{display:flex;gap:14px;padding:12px 0;border-bottom:1px solid #e2e9ed}em{font-size:13px;color:#0b726b;font-style:normal;font-weight:700;background:#e9f5f5;width:30px;flex:none;text-align:center;line-height:29px;border-radius:8px;align-self:flex-start}h3,p,figure{margin:0}h3{font-size:1.07em;line-height:1.3}p{color:#324d64;margin-top:3px}aside{margin-top:15px;background:#eef5fa;border-left:4px solid #3485aa;border-radius:6px;padding:12px 16px;font-size:.95em}figure{text-align:center;margin-top:12px}img{max-width:100%;max-height:320px;border:1px solid #cadce5;border-radius:9px}figcaption{font-size:13px;color:#476279}.bars div{font-size:14px;gap:12px;margin:2px 0}.bars span{width:151px}.bars b{width:26px;text-align:right}.bars section{flex:1;background:#edf2f6;border-radius:6px}.bars i{display:block;height:10px;border-radius:6px}.graph{margin:14px 0 5px}.graph h3{margin-bottom:8px}.body a{color:inherit;text-decoration:none}`;
let html =
  '<meta charset="UTF-8"><title>Hospital Management System | Admin aur staff training</title><style>' +
  css +
  "</style>" +
  pages
    .map(
      ([[section, title, sub, path], ...rows], i) =>
        '<main id="p' +
        (i + 1) +
        '"><header><span><b>+</b>Hospital Management System</span><small>ADMIN &amp; STAFF GUIDE</small></header><div class="hero"><h2>' +
        n(i) +
        " / " +
        x(section) +
        "</h2><h1>" +
        x(title) +
        "</h1><div>" +
        x(sub) +
        "</div></div>" +
        flow(path) +
        '<div class="body">' +
        rows
          .map((r, j) =>
            i === 1 && r[0][0] !== "!"
              ? '<a href="#p' + parseInt(r[0]) + '">' + block(r, j) + "</a>"
              : block(r, j),
          )
          .join("") +
        "</div><footer><span>TRAINING EDITION   /   SYNTHETIC DATA</span><span>" +
        n(i) +
        "   /   " +
        pages.length +
        "</span></footer></main>",
    )
    .join("");
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ deviceScaleFactor: 1.5 });
await page.setContent(html);
const sizes = await page.evaluate(() =>
  [...document.querySelectorAll("main")].map((m) => {
    const b = m.querySelector(".body"),
      f = m.querySelector("footer");
    let size = 16;
    while (
      b.getBoundingClientRect().bottom > f.getBoundingClientRect().top - 12 &&
      size > 12
    ) {
      size -= 0.25;
      b.style.fontSize = size + "px";
      b.style.lineHeight = 1.35;
    }
    return [
      size,
      Math.round(
        f.getBoundingClientRect().top - b.getBoundingClientRect().bottom,
      ),
    ];
  }),
);
console.log(
  "pages",
  pages.length,
  "minimum gap",
  Math.min(...sizes.map((r) => r[1])),
  "font",
  Math.min(...sizes.map((r) => r[0])),
);
if (sizes.some((r) => r[1] < 0)) console.log(sizes);
await page.pdf({
  path: "HMS-Staff-Guide.pdf",
  printBackground: true,
  preferCSSPageSize: true,
  outline: true,
});
console.log(
  "PDF count",
  fs
    .readFileSync("HMS-Staff-Guide.pdf")
    .toString("latin1")
    .match(/\/Type \/Page\b/g)?.length,
);
const root = "word-source/";
fs.mkdirSync(root + "word/_rels", { recursive: true });
fs.mkdirSync(root + "_rels", { recursive: true });
fs.mkdirSync(root + "word/media", { recursive: true });
const write = (p, v) => fs.writeFileSync(root + p, v);
const rel =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const a = "http://schemas.openxmlformats.org/drawingml/2006/";
const relations = (s) =>
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  s +
  "</Relationships>";
write(
  "[Content_Types].xml",
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
);
write(
  "_rels/.rels",
  relations(
    '<Relationship Id="rId1" Type="' +
      rel +
      '/officeDocument" Target="word/document.xml"/>',
  ),
);
let doc = "",
  links = "",
  idx = 0;
function para(
  t,
  size = 22,
  color = "304B60",
  bold = false,
  before = 0,
  br = false,
  bg = "",
) {
  doc +=
    "<w:p><w:pPr>" +
    (br ? "<w:pageBreakBefore/>" : "") +
    (bg ? '<w:shd w:fill="' + bg + '"/>' : "") +
    '<w:spacing w:before="' +
    before +
    '" w:after="65" w:line="263" w:lineRule="auto"/>' +
    (size > 30 ? '<w:outlineLvl w:val="0"/>' : "") +
    '</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>' +
    (bold ? "<w:b/>" : "") +
    '<w:color w:val="' +
    color +
    '"/><w:sz w:val="' +
    size +
    '"/></w:rPr><w:t xml:space="preserve">' +
    x(t) +
    "</w:t></w:r></w:p>";
}
async function figure(el, desc) {
  idx++;
  const img = await el.screenshot({ animations: "disabled" });
  write("word/media/" + idx + ".png", img);
  const ratio = img.readUInt32BE(16) / img.readUInt32BE(20);
  const w = Math.round(Math.min(6000000, 2740000 * ratio)),
    h = Math.round(w / ratio);
  links +=
    '<Relationship Id="rId' +
    idx +
    '" Type="' +
    rel +
    '/image" Target="media/' +
    idx +
    '.png"/>';
  doc += `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent cx="${w}" cy="${h}"/><wp:docPr id="${idx}" name="Figure ${idx}" descr="${x(desc)}"/><a:graphic><a:graphicData uri="${a}picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${idx}" name="Image ${idx}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId${idx}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}
for (const [i, [[section, title, sub, path], ...rows]] of pages.entries()) {
  para(
    "HOSPITAL MANAGEMENT SYSTEM      /      STAFF TRAINING     •     " +
      n(i) +
      "     /     " +
      section.toUpperCase(),
    18,
    "08776E",
    true,
    0,
    i > 0,
  );
  para(title, 38, "102D46", true, 90);
  para(sub, 21, "476078");
  para(
    "  " + path.replaceAll(" > ", "    →    "),
    21,
    "126B65",
    true,
    100,
    false,
    "E6F6F3",
  );
  let g = 0;
  for (const [j, [t, v]] of rows.entries()) {
    const el = page.locator("main").nth(i);
    if (t.startsWith("~")) {
      await figure(el.locator("img"), v);
      para(v, 18);
      continue;
    }
    if (["@", "%"].includes(t[0])) {
      await figure(el.locator(".graph").nth(g++), v);
      continue;
    }
    const tip = t.startsWith("!");
    para(
      tip ? t.slice(1) : n(j) + "    " + t,
      23,
      tip ? "096A66" : "113554",
      true,
      100,
    );
    para(v, 21, "304B60", false, 0, false, tip ? "EAF5F6" : "");
  }
}
write("word/_rels/document.xml.rels", relations(links));
write(
  "word/document.xml",
  `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${rel}" xmlns:a="${a}main" xmlns:wp="${a}wordprocessingDrawing" xmlns:pic="${a}picture"><w:body>${doc}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="870" w:bottom="870" w:left="1010" w:right="1010" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr></w:body></w:document>`,
);
await browser.close();
execFileSync(
  "powershell.exe",
  [
    "-NoProfile",
    "-Command",
    `Add-Type -AssemblyName System.IO.Compression.FileSystem; $file=[IO.File]::Open('HMS-Staff-Guide.docx','Create');$archive=New-Object IO.Compression.ZipArchive($file,[IO.Compression.ZipArchiveMode]::Create);$root=(Resolve-Path word-source).Path;Get-ChildItem word-source -Recurse -File -Force | ForEach-Object {[void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$_.FullName,$_.FullName.Substring($root.Length+1).Replace([char]92,[char]47))};$archive.Dispose();$file.Dispose()`.replace(
      "Add-Type -AssemblyName System.IO.Compression.FileSystem",
      "Add-Type -AssemblyName System.IO.Compression; Add-Type -AssemblyName System.IO.Compression.FileSystem",
    ),
  ],
  { windowsHide: true },
);
