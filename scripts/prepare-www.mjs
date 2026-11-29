import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "www");

const ITEMS = [
  "index.html",
  "manifest.json",
  "sw.js",
  "logo_el_rayo.png",
  "css",
  "js",
  "assets"
];

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

let fileCount = 0;
function copyRecursive(src, dst) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (entry === "test_car") continue;
      copyRecursive(path.join(src, entry), path.join(dst, entry));
    }
  } else {
    fs.copyFileSync(src, dst);
    fileCount++;
  }
}

for (const item of ITEMS) {
  const src = path.join(root, item);
  if (fs.existsSync(src)) {
    copyRecursive(src, path.join(outDir, item));
  }
}

console.log(`Bundle Capacitor listo en ./www (${fileCount} archivos copiados).`);
