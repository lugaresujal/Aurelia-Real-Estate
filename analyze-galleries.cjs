// Analyze PROJECT_IMAGES galleries for intra-gallery duplicates (by content hash)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, 'aurelia-frontend');
const src = fs.readFileSync(path.join(root, 'src/data/projectImages.ts'), 'utf8');
const imgDir = path.join(root, 'src/assets/images');

// Parse galleries: 'id': [ 'a.jpg', ... ],
const galleries = {};
const entryRe = /'([a-z0-9\-]+)':\s*\[([^\]]*)\]/g;
let m;
while ((m = entryRe.exec(src))) {
  const id = m[1];
  const files = [...m[2].matchAll(/'([^']+)'/g)].map(x => x[1]);
  galleries[id] = files;
}

const hashCache = {};
const hashOf = (f) => {
  if (hashCache[f] !== undefined) return hashCache[f];
  const p = path.join(imgDir, f);
  if (!fs.existsSync(p)) return (hashCache[f] = 'MISSING');
  return (hashCache[f] = crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex'));
};

let dupCount = 0;
console.log('=== INTRA-GALLERY CONTENT DUPLICATES ===');
for (const [id, files] of Object.entries(galleries)) {
  const seen = {};
  const dups = [];
  for (const f of files) {
    const h = hashOf(f);
    if (seen[h]) dups.push(`${f} (dup of ${seen[h]})`);
    else seen[h] = f;
  }
  if (dups.length) {
    dupCount += dups.length;
    console.log(`${id}:`);
    dups.forEach(d => console.log(`   - ${d}`));
  }
}
console.log(`total duplicate entries: ${dupCount}`);

// Same base name different extension (likely same image)
console.log('\n=== SAME BASE-NAME PAIRS (different ext) ===');
for (const [id, files] of Object.entries(galleries)) {
  const byBase = {};
  for (const f of files) {
    const base = f.replace(/\.[^.]+$/, '');
    (byBase[base] = byBase[base] || []).push(f);
  }
  for (const [base, fs2] of Object.entries(byBase)) {
    if (fs2.length > 1) {
      const hashes = fs2.map(hashOf);
      const same = hashes.every(h => h === hashes[0]);
      console.log(`${id}: ${fs2.join(' , ')} -> ${same ? 'IDENTICAL' : 'different content'}`);
    }
  }
}

// Missing files
console.log('\n=== MISSING FILES ===');
let missing = 0;
for (const [id, files] of Object.entries(galleries)) {
  for (const f of files) {
    if (hashOf(f) === 'MISSING') { console.log(`${id}: ${f}`); missing++; }
  }
}
console.log(`missing: ${missing}`);
console.log(`galleries: ${Object.keys(galleries).length}, total refs: ${Object.values(galleries).reduce((a, b) => a + b.length, 0)}, unique files: ${new Set(Object.values(galleries).flat()).size}`);
