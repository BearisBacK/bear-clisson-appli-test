// Dénivelé positif de chaque boucle, calculé depuis les altitudes des fichiers data/parcours*.json.
// Lissage par seuil de 3 m (on ne compte une montée qu'à partir de 3 m d'écart) pour ignorer le bruit des altitudes GPX.
// Résultat arrondi à 5 m. Usage : node outils/denivele-boucles.js  (à relancer si un fichier de parcours change,
// puis reporter les valeurs dans CIRCUIT_INFOS de navigation.js).
'use strict';
const fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'..','data');
function denivele(alts,seuil=3){let up=0,ref=alts[0];for(const v of alts){if(v-ref>=seuil){up+=v-ref;ref=v;}else if(ref-v>=seuil)ref=v;}return up;}
for(const f of fs.readdirSync(dir).filter(f=>/^parcours.*\.json$/.test(f)).sort()){
 const d=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
 const alts=d.points.map(p=>p[2]).filter(Number.isFinite);
 const plat=new Set(alts).size<=1;
 const dplus=plat?d.parcours.denivele_positif_estime_m:Math.round(denivele(alts)/5)*5;
 console.log(f.padEnd(32),plat?`altitudes absentes → estimation du fichier : ${dplus} m`:`D+ ≈ ${dplus} m`);
}
