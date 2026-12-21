/* Controllo veloce delle tavole 3D senza browser: per ogni file *3d.js che esporta buildScene()
   costruisce la scena in Node e controlla che ci siano parti, che nessun vertice sia NaN/infinito e che
   la scena abbia vertici (le parti dinamiche, riempite durante l'animazione, possono partire vuote). Non sostituisce la prova nel browser (rotazione, comandi, quiz).
   Uso:  node strumenti/verifica.js            (tutte le tavole)
         node strumenti/verifica.js glia3d.js   (solo quelle indicate) */
'use strict';
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..');
process.chdir(DIR);
global.X3D = require(path.join(DIR, 'x3d.js'));
global.CERV = require(path.join(DIR, 'cervellogeo.js'));
try { global.CUORE = require(path.join(DIR, 'cuoregeo.js')); } catch (e) { /* facoltativo */ }

const args = process.argv.slice(2);
const files = args.length ? args : fs.readdirSync(DIR).filter((f) => /3d\.js$/.test(f) && f !== 'x3d.js').sort();
let bad = 0;
for (const f of files) {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8');
  if (!/buildScene/.test(src)) { console.log('·  ' + f + ': non esporta buildScene (tavola più vecchia, prova solo nel browser)'); continue; }
  try {
    const mod = require(path.join(DIR, f));
    if (!mod || typeof mod.buildScene !== 'function') throw new Error('module.exports.buildScene mancante');
    if (mod.buildScene.length > 0) { console.log('·  ' + f + ': buildScene vuole parametri, prova solo nel browser'); continue; }
    const out = mod.buildScene(), scene = out && (out.parts ? out : out.scene), parts = scene && scene.parts;
    if (!parts || !parts.length) throw new Error('la scena non ha parti');
    let verts = 0, empty = 0;
    parts.forEach((p, i) => {
      const P = p.mesh && p.mesh.p;
      if (!P || !P.length) { empty++; return; } /* parti dinamiche riempite dopo: ammesse */
      for (let k = 0; k < P.length; k++) if (!Number.isFinite(P[k])) throw new Error('parte ' + i + ' (' + (p.kind || '?') + '): vertice non finito');
      verts += P.length / 3;
    });
    if (!verts) throw new Error('nessuna parte ha vertici');
    console.log('ok ' + f + ': ' + parts.length + ' parti, ' + verts + ' vertici' + (empty ? ' (' + empty + ' dinamiche vuote)' : ''));
  } catch (e) { bad++; console.log('ERRORE ' + f + ': ' + e.message); }
}
if (bad) { console.log(bad + ' tavole con errori'); process.exit(1); }
