import * as maplibregl from './vendor/maplibre-gl.mjs';
maplibregl.setWorkerUrl(new URL('./vendor/maplibre-gl-worker.mjs', import.meta.url).href);
const $=id=>document.getElementById(id);
const STYLE='https://tiles.openfreemap.org/styles/liberty';
const GPS={maxAccuracy:45,maxAge:15000,offThreshold:75,clearThreshold:50,confirmMs:3000,senseMeters:35};
// Parcouru : tout ce qui est réellement marché (détours compris). Bruit au repos et sauts impossibles exclus.
const WALK={maxSpeed:3,jitter:4};
let styleTimer=null;
let rallyeFix=null;
// Bouton « Partir à l'aventure » de l'accueil : démarre le GPS, sans bouton sur la carte.
// Démarrage demandé avant la fin du chargement de la trace : le GPS part dès que la carte est prête.
let startWanted=false;
window.bearStartGps=()=>{if(demoRunning||gpsRunning)return;if(!active){startWanted=true;return;}startGps();};
// Lecture seule du GPS réel existant : aucun second suivi, aucune position de démo.
window.bearRallyeFix=()=>gpsRunning&&!demoRunning&&!document.hidden?rallyeFix:null;
// Démo : même lecture passive, sur le point de la démo affiché (aucun GPS réel). Ne sert qu'au halo de découverte.
window.bearDemoFix=()=>{if(!demoRunning||document.hidden)return null;const p=atDistance(demoAlong).point;return {latitude:p[0],longitude:p[1],accuracy:5,timestamp:Date.now()};};
let wakeEnabled=false,wakeLock=null,wakePending=null,wakeEpoch=0;
function wakeStatus(message){$('wake-status').textContent=message;}
function releaseWakeLock(){
 wakeEpoch++;
 const lock=wakeLock;wakeLock=null;
 if(lock)Promise.resolve().then(()=>lock.release()).catch(()=>{});
}
async function requestWakeLock(){
 if(!wakeEnabled||!gpsRunning||document.hidden||wakeLock||wakePending)return;
 if(!navigator.wakeLock?.request){wakeStatus('Maintien écran indisponible dans ce navigateur.');return;}
 const epoch=wakeEpoch;
 const pending=Promise.resolve().then(()=>epoch===wakeEpoch&&wakeEnabled&&gpsRunning&&!document.hidden?navigator.wakeLock.request('screen'):null);
 wakePending=pending;
 try{
  const lock=await pending;
  if(!lock)return;
  if(epoch!==wakeEpoch||!wakeEnabled||!gpsRunning||document.hidden){await lock.release();return;}
  wakeLock=lock;
  lock.addEventListener('release',()=>{
   if(wakeLock!==lock)return;
   wakeLock=null;wakeStatus('Maintien écran interrompu par le système.');
  });
  if(lock.released){wakeLock=null;wakeStatus('Maintien écran interrompu par le système.');}
  else wakeStatus('Maintien écran demandé et actif · sans garantie.');
 }catch{if(epoch===wakeEpoch&&wakeEnabled&&gpsRunning)wakeStatus('Maintien écran indisponible ou refusé · suivi GPS conservé.');}
 finally{
  if(wakePending===pending)wakePending=null;
  // Une ancienne demande peut se terminer après arrêt/reprise ou masquage.
  if(epoch!==wakeEpoch&&wakeEnabled&&gpsRunning&&!document.hidden)void requestWakeLock();
 }
}
function toggleWakeLock(){
 wakeEnabled=!wakeEnabled;
 $('wake').setAttribute('aria-pressed',String(wakeEnabled));
 $('wake').textContent=wakeEnabled?'Maintien écran : activé':'Maintien écran : désactivé';
 if(!wakeEnabled){releaseWakeLock();wakeStatus('Option désactivée.');}
 else{wakeStatus(gpsRunning?'Tentative de maintien écran…':'Sera tenté uniquement pendant le suivi GPS.');void requestWakeLock();}
}
const FALLBACK_STYLE={version:8,sources:{},layers:[{id:"background",type:"background",paint:{"background-color":"#FFF9F3"}}]};
let map, active, marker, segLengths=[], cumul=[], totalMeters=0;
let loopRoute=null, loopSession=null, entryCandidate=null;
let matched=null, lastFix=null, follow=true, heading=null, mapReady=false;
let gpsReliable=false, minFixTime=0;
let walked=0, walkedSinceAnchor=0, countedFix=null, userMoveAt=0, userZoom=null;
let paused=false, track=[], lastOffAlert=-Infinity, reanchorPending=false, keepPaused=false, balade=null;
// Pause automatique (comme une appli de course) : immobile quelques secondes => pause ; déplacement de quelques mètres => reprise.
// Immobile = aucun pas compté (le parcouru filtre déjà le bruit GPS) pendant pauseMs. Reprise = 8 m de la position d'arrêt.
const STILL={pauseMs:20000,resumeM:8,resumeAccuracy:20,courseM:4};
let autoPaused=false, pauseSheetOpen=false, stillRef=null, moveFix=null, moveCourse=null, lastWalkAt=0, lastFixTime=0;
let gpsRunning=false, gpsSession=0, watch=null, freshnessTimer=null, lastSampleTime=0;
let offSince=null,lastOffSample=null,offRoute=false,audioEnabled=false,audioChosen=false;
let demoRunning=false,demoPaused=false,demoAlong=0,demoTimer=null,demoLast=0;
let milestoneFloor=null, milestonePending=null, lastVoiceTime=-Infinity, speechBusy=false, speechToken=0;
const VOICE_GAP=12000;
const VOICE_TIMEOUT=20000;
const DEMO_SPEED=14; // Marche accélérée ×10 ; interpolation uniquement sur les segments source.
function rad(d){return d*Math.PI/180;}
function metres(a,b){
 const p=rad(a[0]),q=rad(b[0]),dp=q-p,dl=rad(b[1]-a[1]);
 const h=Math.sin(dp/2)**2+Math.cos(p)*Math.cos(q)*Math.sin(dl/2)**2;
 return 12742017.6*Math.atan2(Math.sqrt(h),Math.sqrt(Math.max(0,1-h)));
}
const fmtKm=m=>(m/1000).toLocaleString('fr-FR',{maximumFractionDigits:2,minimumFractionDigits:2})+' km';
const fmtM=m=>Math.round(m).toLocaleString('fr-FR')+' m';
function computeProgress(positions,here,previous=null,timestamp=Date.now(),accuracy=5){
 return LoopNavigation.project(loopRoute,here,previous,timestamp,accuracy,walkedSinceAnchor);
}
// Ajoute au parcouru la distance réellement marchée entre deux mesures fiables, et enregistre le tracé.
function countWalk(lat,lon,accuracy,timestamp){
 if(paused){countedFix=null;return;}
 if(!countedFix){countedFix={lat,lon,t:timestamp};lastWalkAt=timestamp;recordPoint(lat,lon,timestamp,track.length>0);return;}
 if(timestamp<=countedFix.t)return;
 const d=metres([countedFix.lat,countedFix.lon],[lat,lon]);
 const dt=(timestamp-countedFix.t)/1000;
 // Bruit de mesure à l'arrêt : sous ce seuil, on ne bouge pas la référence.
 if(d<Math.max(WALK.jitter,accuracy*.5))return;
 // Saut impossible (téléportation, longue interruption) : on repart de la nouvelle mesure, sans compter.
 if(d>WALK.maxSpeed*dt+2*accuracy+10){countedFix={lat,lon,t:timestamp};return;}
 walked+=d;walkedSinceAnchor+=d;countedFix={lat,lon,t:timestamp};lastWalkAt=timestamp;
 recordPoint(lat,lon,timestamp);
}
// Enregistre un point du parcours ; afterGap marque la reprise après une interruption (pas de droite fictive).
function recordPoint(lat,lon,t,afterGap=false){
 track.push(afterGap?{lat,lon,t,gap:1}:{lat,lon,t});
 refreshTrack();
 saveBalade();
}
function refreshTrack(){
 const segs=[[]];
 for(const p of track){if(p.gap&&segs.at(-1).length)segs.push([]);segs.at(-1).push([p.lat,p.lon]);}
 map?.getSource('track')?.setData({type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates:segs.filter(s=>s.length>1).map(s=>s.map(([la,lo])=>[lo,la]))}});
}
// Alerte vocale hors trace : à la détection, puis une fois par minute tant que l'écart dure.
function speakAlert(){
 if(!audioEnabled||!gpsRunning||demoRunning||document.hidden)return;
 speak('Attention. Vous êtes éloigné de la trace. Vérifiez la carte.',true);
}
// Distance restante estimée hors trace, à partir du point du tracé le plus proche : le compteur ne se fige pas.
function offTraceDisplay(nearest){
 if(!loopSession||demoRunning)return;
 const d=LoopNavigation.delta(nearest.along,loopSession.previous.along,totalMeters);
 if(Math.abs(d)>walkedSinceAnchor+60)return;
 const travelled=Math.max(0,Math.min(totalMeters,loopSession.unwrapped+d*loopSession.direction));
 $('metres-left').textContent=fmtKm(totalMeters-travelled);
}
// Pause : l'écran pause propose CARNET / REPRENDRE / TERMINER.
function resumeRecording(){
 if(!paused)return;
 paused=false;autoPaused=false;keepPaused=false;countedFix=null;walkedSinceAnchor=0;matched=null;reanchorPending=true;stillRef=null;lastWalkAt=lastFixTime;saveBalade();
 speak('Reprise',true);
 $('pause-open').textContent='❚❚ Pause';
}
function openPauseSheet(){
 const wasPaused=paused;
 paused=true;autoPaused=false;keepPaused=false;pauseSheetOpen=true;saveBalade();
 if(!wasPaused)speak('Mise en pause',true);
 $('pause-open').textContent='● En pause';
 const sheet=$('pause-sheet');
 // Non modal : les autres touches de l'écran (ours, repères, carnet) restent accessibles pendant la pause.
 if(!sheet.open){try{sheet.show();}catch{sheet.setAttribute('open','');}}
 // Démo : la pause fige aussi le promeneur, pour attraper un ours et lire tranquillement.
 if(demoRunning&&!demoPaused)$('demo-pause').click();
}
// Pause automatique : aucun écran ni annonce, seulement un message discret. Reprise dès un déplacement.
function autoPause(lat,lon){
 if(paused||!balade)return;
 paused=true;autoPaused=true;countedFix=null;stillRef={lat,lon};saveBalade();
 speak('Mise en pause',true);
 $('pause-open').textContent='● En pause';
 $('confidence').textContent='Pause automatique · immobile, reprise dès que tu bouges';
}
// Immobilité (aucun pas compté depuis pauseMs) et déplacement (8 m depuis la position d'arrêt), sur chaque mesure fiable.
function motionCheck(lat,lon,accuracy,timestamp){
 if(accuracy>STILL.resumeAccuracy)return;
 if(paused){
  // Pause manuelle avec l'écran PAUSE ouvert : on attend REPRENDRE. Sinon, un vrai déplacement reprend le parcours.
  if(!stillRef){stillRef={lat,lon};return;}
  if(!pauseSheetOpen&&metres([stillRef.lat,stillRef.lon],[lat,lon])>=STILL.resumeM)resumeRecording();
  return;
 }
 // Pause seulement une fois la marche commencée : attendre au départ n'est pas une pause.
 if(walked>0&&lastWalkAt&&timestamp-lastWalkAt>=STILL.pauseMs)autoPause(lat,lon);
}
// Cap réel de déplacement : la carte tourne vers l'endroit où le joueur avance. À l'arrêt, le dernier cap reste.
function updateMoveCourse(lat,lon,accuracy,timestamp){
 if(accuracy>20)return;
 if(!moveFix){moveFix={lat,lon};return;}
 const d=metres([moveFix.lat,moveFix.lon],[lat,lon]);
 if(d<STILL.courseM)return;
 const target=bearing([moveFix.lat,moveFix.lon],[lat,lon]);
 moveCourse=moveCourse===null?target:moveCourse+(((target-moveCourse+540)%360)-180)*.5;
 moveFix={lat,lon};
}
function travelCourse(){return moveCourse??heading??0;}
// Balade : mémoire locale (fichier balade-memoire.js), identifiant unique horodaté.
// Reprise après fermeture de l'appli, batterie vide, appel…
function newBalade(){balade={id:globalThis.BaladeMemoire?.newId()??'balade-'+Date.now(),startedAt:Date.now()};walked=0;walkedSinceAnchor=0;countedFix=null;track=[];paused=false;loopSession=null;saveBalade();}
function saveBalade(){
 if(!balade)return;
 globalThis.BaladeMemoire?.saveActive({...balade,walked,track,loop:loopSession,updatedAt:Date.now()});
}
function loadSavedBalade(){return globalThis.BaladeMemoire?.loadActive()??null;}
function restoreBalade(saved){
 balade={id:saved.id,startedAt:saved.startedAt};walked=Number(saved.walked)||0;track=saved.track;
 loopSession=saved.loop||null;walkedSinceAnchor=0;countedFix=null;paused=false;matched=null;reanchorPending=!!loopSession;
}
// Démarrer ou reprendre : une balade enregistrée reprend là où elle s'est arrêtée.
function beginBalade(){
 if(balade)return;
 const saved=loadSavedBalade();
 if(saved)restoreBalade(saved);else newBalade();
}
// Réinitialiser le GPS : l'ancienne balade part dans l'historique, une nouvelle commence.
function restartBalade(){
 if(balade&&track.length)globalThis.BaladeMemoire?.archive({id:balade.id,startedAt:balade.startedAt,endedAt:Date.now(),walked:Math.round(walked),points:track.length});
 globalThis.globalThis.BaladeMemoire?.clearActive();balade=null;milestoneFloor=null;newBalade();
}
function finishBalade(){
 paused=false;if(gpsRunning)stopGps();
 if(!balade)return;
 const summary={id:balade.id,startedAt:balade.startedAt,endedAt:Date.now(),walked:Math.round(walked),points:track.length};
 try{
  globalThis.BaladeMemoire?.archive(summary);globalThis.BaladeMemoire?.clearActive();
 }catch{/* Sans stockage, la fin reste affichée à l'écran. */}
 balade=null;loopSession=null;track=[];walked=0;walkedSinceAnchor=0;countedFix=null;reanchorPending=false;autoPaused=false;pauseSheetOpen=false;stillRef=null;moveFix=null;moveCourse=null;lastWalkAt=0;
 refreshTrack();
 const when=new Date(summary.startedAt).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'});
 $('end-summary').textContent=`${fmtKm(summary.walked)} parcourus · ${summary.points} points · démarrée le ${when} · identifiant ${summary.id}`;
 const sheet=$('end-sheet');
 if(!sheet.open){try{sheet.showModal();}catch{sheet.setAttribute('open','');}}
}
// Bandeau hors trace et mode démo : seuls ces deux états affichent du texte en haut de l'écran.
function syncMode(){
 const body=document.body;if(!body)return;
 body.classList.toggle('is-off',!!offRoute);
 body.classList.toggle('is-demo',!!demoRunning);
}
// Zoom + / − : le niveau choisi reste jusqu'à ce que l'utilisateur le change.
function zoomBy(step){
 if(!mapReady)return;
 const z=Math.max(map.getMinZoom(),Math.min(map.getMaxZoom(),map.getZoom()+step));
 userZoom=z;follow=true;userMoveAt=0;
 map.easeTo({zoom:z,duration:300});
}
function status(message,warn=false){$('guidance').textContent=message;$('guidance').classList.toggle('warn',warn);}
function line(points){return {type:'Feature',properties:{},geometry:{type:'LineString',coordinates:points.map(p=>[p[1],p[0]])}};}
function mielSurBoucle(){
 const out=[],r6=x=>Math.round(x*1e6)/1e6;
 for(let d=15;d<totalMeters;d+=30){const p=atDistance(d).point;out.push([r6(p[0]),r6(p[1]),Math.round(d)]);}
 const bears=window.BearDecouverte?.BEARS||[];
 for(let d=6;d<totalMeters;d+=12){
  const p=atDistance(d).point;
  if(bears.some(b=>metres(p,[b.latitude,b.longitude])<50))out.push([r6(p[0]),r6(p[1]),Math.round(d)]);
 }
 return out;
}
function atDistance(distance){
 const along=Math.max(0,Math.min(totalMeters,distance));
 let lo=0,hi=cumul.length-1;
 while(lo+1<hi){const mid=(lo+hi)>>1;if(cumul[mid]<=along)lo=mid;else hi=mid;}
 const index=Math.min(lo,active.points.length-2),f=segLengths[index]?Math.min(1,(along-cumul[index])/segLengths[index]):0;
 const a=active.points[index],b=active.points[index+1];
 return {along,index,fraction:f,point:[a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])]};
}
// Trace entre deux positions (mètres le long de la boucle), sans confondre avec le raccord du zéro.
function trailBetween(a,b){
 const s=atDistance(a),e=atDistance(b);
 return [s.point,...active.points.slice(s.index+1,e.index+1),e.point];
}
// Partie parcourue quand l'utilisateur marche à contre-sens : de sa position jusqu'au point d'entrée.
function reverseParts(projection){
 const entry=loopSession.entry.along,here=projection.along;
 if(loopSession.unwrapped>=totalMeters)return [trailBetween(0,totalMeters)];
 return here<=entry?[trailBetween(here,entry)]:[trailBetween(here,totalMeters),trailBetween(0,entry)];
}
function bearing(a,b){
 const p=rad(a[0]),q=rad(b[0]),d=rad(b[1]-a[1]);
 return Math.atan2(Math.sin(d)*Math.cos(q),Math.cos(p)*Math.sin(q)-Math.sin(p)*Math.cos(q)*Math.cos(d))*180/Math.PI;
}
function routeHeading(projection){
 const a=atDistance(LoopNavigation.modulo(projection.along-10,totalMeters)).point,b=atDistance(LoopNavigation.modulo(projection.along+30,totalMeters)).point;
 if(metres(a,b)<8)return heading??0;
 const target=bearing(a,b);
 heading=heading===null?target:heading+(((target-heading+540)%360)-180)*.25;
 return heading;
}
function camera(point,course,duration=650){
 // Sans bouton « Me suivre » : la carte revient suivre le marcheur après 8 s sans geste.
 if(!follow&&userMoveAt&&Date.now()-userMoveAt>8000)follow=true;
 if(!follow||!mapReady)return;
 // V7 : garder la position au-dessus du panneau flottant, y compris petit écran.
 const height=map.getContainer().clientHeight;
 const dock=$('navigation').getBoundingClientRect?.();
 const rect=map.getContainer().getBoundingClientRect?.();
 const offset=dock&&rect?Math.max(-height*.1,Math.min(height*.19,dock.top-rect.top-72-height/2)):height*.19;
 const view=window.BearImmersion?.camera?.()||{zoom:17.3,pitch:58};
 map.easeTo({center:[point[1],point[0]],zoom:userZoom??view.zoom,pitch:view.pitch,bearing:course,
   offset:[0,offset],duration,essential:false});
}
function positionMarker(point,reliable,course=0){
 marker.setLngLat([point[1],point[0]]).setRotation(reliable?course:0);
 marker.getElement().classList.toggle('uncertain',!reliable);
 marker.getElement().hidden=false;
}
function relativeProjection(projection){return {...projection,along:loopSession&&!demoRunning?loopSession.travelled:projection.along};}
function entryDisplay(){
 // Plus de confirmation manuelle : le sens se déduit du déplacement GPS (voir updateGpsDisplay).
 $('confirm-entry').hidden=true;
 $('entry-status').textContent=loopSession?(loopSession.direction<0?'Km 0 fixé ici · sens détecté à contre-sens de la flèche':'Km 0 fixé ici · sens détecté dans le sens de la flèche')+' · retour au point d’entrée':entryCandidate?'Sur la boucle · le sens se détecte en marchant quelques dizaines de mètres':'Départ libre · attends une position fiable sur la boucle';
}
function startLoop(candidate,direction){
 loopSession=LoopNavigation.advance(loopRoute,null,candidate,candidate.timestamp,direction);
 matched=candidate;map.getSource('start')?.setData({type:'Feature',properties:{},geometry:{type:'Point',coordinates:[matched.point[1],matched.point[0]]}});entryCandidate=null;entryDisplay();renderProgress(matched,lastFix);announceProgress(relativeProjection(matched),matched.timestamp);
 status(direction<0?'Sens détecté : tu marches à contre-sens de la flèche. Km 0 ici · suis la trace.':'Sens détecté : dans le sens de la flèche. Km 0 ici · suis la trace.');
}
function renderProgress(projection,point=projection.point){
 const relative=relativeProjection(projection);
 const pct=Math.max(0,Math.min(100,100*relative.along/totalMeters));
 if(demoRunning)nextMilestone(projection.along);
 $('progressbar').style.width=pct+'%';$('progressbar').setAttribute('aria-valuenow',Math.round(pct));
 $('progress').textContent=fmtKm(relative.along);$('remaining').textContent=fmtKm(totalMeters-relative.along);
 // Bandeau sans bouton : parcouru = distance marchée (détours compris), reste = trace restante.
 $('metres-walked').textContent=fmtKm(demoRunning?relative.along:walked);$('metres-left').textContent=fmtKm(totalMeters-relative.along);
 let done=[...active.points.slice(0,projection.index+1),projection.point];
 if(loopSession&&!demoRunning&&loopSession.direction<0){
  map.getSource('progress')?.setData({type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates:reverseParts(projection).map(p=>p.map(v=>[v[1],v[0]]))}});
  done=null;
 }else if(loopSession&&!demoRunning){
  const entry=loopSession.entry;
  done=[entry.point,...active.points.slice(entry.index+1,projection.index+1),projection.point];
  if(loopSession.unwrapped<=0)done=[entry.point,entry.point];
  else if(loopSession.complete||loopSession.unwrapped>=totalMeters||projection.along<entry.along){
   const end=loopSession.unwrapped>=totalMeters?entry:projection;
   const parts=[[entry.point,...active.points.slice(entry.index+1)],[...active.points.slice(0,end.index+1),end.point]];
   map.getSource('progress')?.setData({type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates:parts.map(p=>p.map(v=>[v[1],v[0]]))}});
   done=null;
  }else if(projection.along<entry.along)done=[entry.point,entry.point];
 }
 if(done){
 if(done.length===1)done.push(done[0]);
 map.getSource('progress')?.setData(line(done));
 }
 try{updateTurnGuide(relative.along);}catch{}
 try{updateAhead(relative.along);}catch{}
 try{renderNextRepere(relative.along);}catch{}
 const course=demoRunning||moveCourse===null?routeHeading(projection)+(loopSession&&!demoRunning&&loopSession.direction<0?180:0):moveCourse;
 positionMarker(point,demoRunning||gpsReliable,course);camera(point,course,demoRunning?100:650);
}
// Pendant la balade : on ne montre que la portion à venir ; la boucle complète et le point d'arrivée sont masqués.
const LAST_M=100, RETURN_M=500;
let fullRoute=false, lastAlong=0;
function guidanceOn(){return !!balade&&!demoRunning&&!!loopSession&&(departConfirmed||walked>0);}
// Bouton « Voir tout le tracé » : bascule entre la portion à venir et la boucle complète.
function toggleFullRoute(){
 fullRoute=!fullRoute;
 const b=$('full-route');
 b.setAttribute('aria-pressed',String(fullRoute));
 b.textContent=fullRoute?'Revenir à ma direction':'Voir tout le tracé';
 try{updateAhead(lastAlong);}catch{}
}
// Bleu = ce qui reste à marcher (hors 100 derniers mètres), gris = parcouru (couche progress), rouge = 100 derniers mètres.
function updateAhead(along){
 lastAlong=along;
 if(!mapReady||!map.getLayer('last-bright'))return;
 const on=guidanceOn();
 const showFull=!on||fullRoute;
 const toBlue=Math.max(0,totalMeters-LAST_M);
 const from=on&&!fullRoute?Math.max(0,Math.min(toBlue,along)):0;
 const blue=from<toBlue?trailBetween(from,toBlue):[atDistance(toBlue).point,atDistance(toBlue).point];
 map.getSource('route')?.setData(line(blue));
 for(const id of ['route-halo','route-bright'])map.setLayoutProperty(id,'visibility','visible');
 map.setLayoutProperty('return-line','visibility',showFull?'visible':'none');
 for(const id of ['ahead-halo','ahead-bright'])map.setLayoutProperty(id,'visibility','none');
 // Départ et arrivée sont au même endroit : un seul repère, le point de départ.
 map.setLayoutProperty('end','visibility','none');
}
// Indique de quel côté revenir sur le tracé, par rapport au sens de marche.
// Hors trace : un seul message, sans distance ni direction.
function rejoinHint(){return 'Rejoins le point de départ';}
// Prochain repère (ours non attrapé) : distance restante le long de la trace.
function renderNextRepere(along){
 const el=document.getElementById('next-repere');if(!el)return;
 const api=window.BearDecouverte;
 // Visible aussi en démonstration (on peut tester le parcours chez soi).
 if(!(balade||demoRunning)||!api){el.textContent='';return;}
 const caught=api.caught?.()||{};
 const ahead=(api.BEARS||[]).filter(b=>!caught[b.id]&&b.km*1000>along).sort((a,b)=>a.km-b.km)[0];
 el.textContent=ahead?'Prochain repère : '+ahead.nom+', dans '+fmtM(ahead.km*1000-along):'Plus de repère devant toi';
}
function suspendProgress(message){
 // La dernière position reste disponible pour les ours : decouverte.js la refuse d'elle-même après 15 s.
 gpsReliable=false;entryCandidate=null;entryDisplay();cancelSpeech();
 $('off-alert').hidden=true;
 $('next-announcement').textContent='Annonces km suspendues · attente GPS fiable';
 milestonePending=null;
 offSince=null;lastOffSample=null;
 $('confidence').textContent='Progression suspendue · distances figées';
 if(lastFix)positionMarker(lastFix,false);
 status(message,true);
}
function resetSession(keepLoop=false){
 rallyeFix=null;stillRef=null;moveFix=null;moveCourse=null;autoPaused=false;lastWalkAt=0;
 if(!keepLoop)loopSession=null;
 // Balade reprise : le premier point retrouvé devient la nouvelle ancre (pas de saut compté).
 if(keepLoop&&loopSession)reanchorPending=true;
 entryCandidate=null;entryDisplay();
 map.getSource('start')?.setData({type:'Feature',properties:{},geometry:{type:'Point',coordinates:[active.points[0][1],active.points[0][0]]}});
 gpsReliable=false;
 if(!keepLoop)milestoneFloor=null;milestonePending=null;lastVoiceTime=-Infinity;
 $('next-announcement').textContent='Prochaine annonce : —';
 matched=null;heading=null;lastFix=null;lastSampleTime=0;offSince=null;lastOffSample=null;offRoute=false;
 $('off-alert').hidden=true;marker.getElement().hidden=true;
 $('progress').textContent='—';$('remaining').textContent=fmtKm(totalMeters);$('offset').textContent='—';$('accuracy').textContent='—';
 $('progressbar').style.width='0%';$('progressbar').setAttribute('aria-valuenow','0');
 map.getSource('progress')?.setData(line([active.points[0],active.points[0]]));
}
function audioLabel(){
 const on=audioEnabled&&gpsRunning&&!demoRunning;
 $('audio').textContent=on?'🔊 Annonces actives':'🔇 Annonces coupées';
 $('audio').setAttribute('aria-pressed',String(on));
}
function cancelSpeech(){
 speechToken++;speechBusy=false;
 try{window.speechSynthesis?.cancel();}catch{/* Audio facultatif. */}
 $('audio-status').textContent='Parole interrompue ou inactive · son selon Safari et volume.';
}
function voiceOccupied(){
 // Certains navigateurs ne rendent ni onend ni onerror : ne pas bloquer toute la marche.
 if(Date.now()-lastVoiceTime>=VOICE_TIMEOUT&&(speechBusy||window.speechSynthesis?.speaking))cancelSpeech();
 return speechBusy||!!window.speechSynthesis?.speaking||Date.now()-lastVoiceTime<VOICE_GAP;
}
function speak(text,priority=false,{test=false,onFailure=()=>{}}={}){
 if((!test&&(!audioEnabled||!gpsRunning))||demoRunning||document.hidden)return false;
 if(!window.speechSynthesis||typeof SpeechSynthesisUtterance==='undefined'){
  $('audio-status').textContent='Synthèse vocale indisponible · consulte le guidage visuel.';return false;
 }
 if(!priority&&voiceOccupied())return false;
 if(priority)cancelSpeech();
 const token=++speechToken;
 try{
  const u=new SpeechSynthesisUtterance(text);u.lang='fr-FR';
  const voices=window.speechSynthesis.getVoices?.()||[];
  const voice=voices.find(v=>/^fr[-_]/i.test(v.lang))||voices.find(v=>/^fr/i.test(v.lang));
  if(voice)u.voice=voice;
  speechBusy=true;lastVoiceTime=Date.now();
  $('audio-status').textContent='Parole demandée · écoute selon Safari et volume.';
  u.onend=()=>{if(token===speechToken){speechBusy=false;$('audio-status').textContent='Synthèse terminée · audibilité à vérifier à l’oreille.';}};
  u.onerror=()=>{if(token===speechToken){speechBusy=false;$('audio-status').textContent='Échec vocal · consulte le guidage visuel et teste le son.';onFailure();}};
  window.speechSynthesis.speak(u);return true;
 }catch{speechBusy=false;$('audio-status').textContent='Échec vocal · consulte le guidage visuel et teste le son.';return false;}
}
function toggleAudio(){
 audioChosen=true;audioEnabled=!audioEnabled;cancelSpeech();audioLabel();
  if(audioEnabled&&gpsRunning)speak('Annonces activées');
}
function testAudio(){
 if(demoRunning){$('audio-status').textContent='Démo silencieuse · arrête la démo pour tester le son.';return;}
 if(offRoute){$('audio-status').textContent='Priorité à l’alerte hors trace · test son différé.';return;}
 // Appel direct depuis le clic, sans attendre une promesse : geste explicite pour Safari.
 speak('Test du son. Les annonces sont en français.',false,{test:true});
}
function nextMilestone(along){
 const next=demoRunning?Math.floor(along/1000)+1:(milestoneFloor===null?Math.floor(along/1000)+1:milestoneFloor+1);
 $('next-announcement').textContent=next*1000<=totalMeters?'Prochaine annonce : '+next+' km':'Dernier kilomètre atteint';
}
function announceProgress(projection,timestamp){
 const km=Math.floor(projection.along/1000);
 if(milestoneFloor===null){milestoneFloor=km;milestonePending=null;nextMilestone(projection.along);return;}
 if(km<=milestoneFloor){milestonePending=null;nextMilestone(projection.along);return;}
 // Un franchissement doit être retrouvé dans deux mesures cohérentes espacées de 3 s.
 if(!milestonePending||milestonePending.km!==km||timestamp-milestonePending.last>GPS.maxAge){milestonePending={km,since:timestamp,last:timestamp};return;}
 milestonePending.last=timestamp;
 if(timestamp-milestonePending.since<3000)return;
 if(audioEnabled&&voiceOccupied())return;
 milestoneFloor=km;milestonePending=null;nextMilestone(projection.along);
 const number=new Intl.NumberFormat('fr-FR',{style:'unit',unit:'kilometer',unitDisplay:'long',maximumFractionDigits:0});
 const distance=number.format(km);
 const left=Math.max(0,totalMeters-projection.along);
 const remaining=left<1000?new Intl.NumberFormat('fr-FR',{style:'unit',unit:'meter',unitDisplay:'long',maximumFractionDigits:0}).format(Math.round(left/10)*10):number.format(Math.round(left/1000));
 speak(distance+' '+(km===1?'parcouru':'parcourus')+'. Il reste environ '+remaining+' sur la trace.');
}
// Détection hors trace (confirmée après confirmMs). Tourne aussi pendant une pause automatique : la sécurité avant tout.
function offRouteWatch(nearest,accuracy,timestamp){
 const lowerGap=Math.max(0,nearest.gap-accuracy);
 if(lowerGap>GPS.offThreshold){
  milestonePending=null;
  if(offSince===null||lastOffSample===null||timestamp-lastOffSample>GPS.maxAge)offSince=timestamp;
  lastOffSample=timestamp;
  if(!offRoute&&timestamp-offSince>=GPS.confirmMs){offRoute=true;lastOffAlert=timestamp;$('off-alert').hidden=false;syncMode();speakAlert();}
 }else{
  offSince=null;lastOffSample=null;
  if(offRoute&&nearest.gap+accuracy<GPS.clearThreshold){offRoute=false;$('off-alert').hidden=true;syncMode();}
 }
 return offRoute;
}
function updateGpsDisplay(lat,lon,accuracy,timestamp=Date.now()){
 if(!gpsRunning||document.hidden)return;
 const now=Date.now();
 if(![lat,lon,accuracy,timestamp].every(Number.isFinite)||Math.abs(lat)>90||Math.abs(lon)>180||accuracy<=0){suspendProgress('Mesure GPS invalide. Attente du signal.');return;}
 if(now-timestamp>GPS.maxAge||timestamp>now+5000||timestamp<=lastSampleTime||timestamp<minFixTime){suspendProgress('Position GPS ancienne ou désordonnée ignorée.');return;}
 rallyeFix={latitude:lat,longitude:lon,accuracy,timestamp};
 gpsReliable=false;
 lastSampleTime=timestamp;clearTimeout(freshnessTimer);
 freshnessTimer=setTimeout(()=>{if(gpsRunning){$('signal').textContent='GPS sans mesure récente';suspendProgress('Signal GPS perdu. Attends une mesure récente.');}},Math.max(1,GPS.maxAge-(now-timestamp)));
 lastFix=[lat,lon];positionMarker(lastFix,false);
 // Avant DÉPART : seule la position s'affiche. Aucun guidage, aucune alerte, aucun calcul de trace.
 if(!departConfirmed&&!demoRunning){$('signal').textContent='GPS actif';return;}
 try{window.BearSons?.spotCheck(lat,lon);}catch{}
 $('accuracy').textContent=fmtM(accuracy);$('signal').textContent=accuracy>GPS.maxAccuracy?'GPS peu précis':'GPS actif';
 lastFixTime=timestamp;if(!lastWalkAt)lastWalkAt=timestamp;
 updateMoveCourse(lat,lon,accuracy,timestamp);
 // Le parcouru passe avant le contrôle d'immobilité : un pas réel repousse la pause automatique.
 if(accuracy<=GPS.maxAccuracy)countWalk(lat,lon,accuracy,timestamp);
 if(paused)motionCheck(lat,lon,accuracy,timestamp); // pause : seule la reprise est évaluée ici
 // Pause : la flèche reste visible, rien n'est compté ni enregistré.
 if(paused){
  positionMarker(lastFix,true,travelCourse());camera(lastFix,travelCourse());
  // Pause automatique : on continue de surveiller la trace (un arrêt hors trace doit alerter), sans rien compter.
  if(autoPaused&&accuracy<=GPS.maxAccuracy){
   const {nearest}=computeProgress(active.points,lastFix,matched,timestamp,accuracy);
   offRouteWatch(nearest,accuracy,timestamp);
   if(offRoute){
    if(timestamp-lastOffAlert>=60000){lastOffAlert=timestamp;speakAlert();}
    $('off-alert').hidden=false;$('rejoin-text').textContent=rejoinHint(nearest);
   }
  }
  return;
 }
 const {nearest,projection}=computeProgress(active.points,lastFix,matched,timestamp,accuracy);
 $('offset').textContent=fmtM(nearest.gap);
 if(accuracy>GPS.maxAccuracy){suspendProgress('Précision GPS insuffisante. Progression suspendue.');return;}
 const lowerGap=Math.max(0,nearest.gap-accuracy);
 offRouteWatch(nearest,accuracy,timestamp);
 // Hors trace : le parcours continue d'être enregistré et suivi ; aucune progression n'est figée.
 if(offRoute){
  entryCandidate=null;entryDisplay();
  if(timestamp-lastOffAlert>=60000){lastOffAlert=timestamp;speakAlert();}
  $('off-alert').hidden=false;
  $('rejoin-text').textContent=rejoinHint(nearest);
  $('confidence').textContent='Hors trace · parcours enregistré';
  offTraceDisplay(nearest);
  positionMarker(lastFix,true,travelCourse());camera(lastFix,travelCourse());
  status('Ton parcours est enregistré. Reprise automatique dès que tu rejoins le tracé.',true);
  return;
 }
 if(lowerGap>GPS.offThreshold){entryCandidate=null;entryDisplay();offTraceDisplay(nearest);positionMarker(lastFix,true,travelCourse());camera(lastFix,travelCourse());$('confidence').textContent='Écart à confirmer';return;}
 // Zone incertaine (proche de la trace sans projection nette) : on attend une mesure nette, sans message d'erreur.
 if(nearest.gap+accuracy>GPS.clearThreshold||!projection){offTraceDisplay(nearest);positionMarker(lastFix,false);camera(lastFix,travelCourse());status(nearest.gap+accuracy>GPS.clearThreshold?'Proximité de la trace incertaine. Attends une meilleure mesure.':'Position ambiguë à un croisement. Le suivi reprend dès que la trace est nette.');return;}
 gpsReliable=true;
 // Pause automatique : évaluée seulement sur une mesure nette (jamais sur une mesure ambiguë ou imprécise).
 motionCheck(lat,lon,accuracy,timestamp);
 if(paused){positionMarker(lastFix,true,travelCourse());camera(lastFix,travelCourse());return;}
 if(!loopSession){
  entryCandidate=entryCandidate||{...projection,timestamp};
  // Sens déduit du déplacement réel depuis le premier point fiable : aucun bouton à toucher.
  const moved=LoopNavigation.delta(projection.along,entryCandidate.along,totalMeters);
  if(Math.abs(moved)<GPS.senseMeters){
   entryDisplay();
   const course=travelCourse();positionMarker(lastFix,true,course);camera(lastFix,course);
   $('confidence').textContent='Départ à confirmer';status('Sur la boucle · marche quelques dizaines de mètres, le sens se détecte seul.');return;
  }
  startLoop(entryCandidate,moved>0?1:-1);
 }
 // Reprise après pause : le premier point retenu devient la nouvelle ancre, sans saut compté.
 if(reanchorPending){loopSession={...loopSession,previous:{...projection,timestamp}};reanchorPending=false;}
 loopSession=LoopNavigation.advance(loopRoute,loopSession,projection,timestamp);walkedSinceAnchor=0;
 matched={...projection,timestamp};renderProgress(matched,lastFix);
 announceProgress(relativeProjection(matched),timestamp);
 $('confidence').textContent='Projection indicative';
 status(loopSession.complete?'Tour terminé · retour au point d’entrée':loopSession.remaining<30?'Point d’entrée à proximité · retour en cours':'Suivre la trace');
 if(loopSession.complete&&!loopSession.celebrated){loopSession.celebrated=true;celebrateArrival();}
}
// Arrivée façon marathon : bandeau ARRIVÉE et confettis, fermés par un appui. Une seule fois par balade.
function celebrateArrival(){
 try{
  if(!document.getElementById('arrivee-style')){
   const st=document.createElement('style');st.id='arrivee-style';
   st.textContent='#arrivee{position:fixed;inset:0;z-index:90;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(10,30,60,.82);color:#fff;font-family:system-ui,sans-serif;overflow:hidden;cursor:pointer}'
    +'#arrivee h2{font-size:56px;letter-spacing:.12em;margin:0 0 12px;font-weight:900;text-shadow:0 4px 18px rgba(0,0,0,.4);animation:arr-pop .6s ease-out}'
    +'#arrivee p{margin:0;font-size:18px;opacity:.95}'
    +'#arrivee .c{position:absolute;top:-20px;width:10px;height:14px;border-radius:2px;animation:arr-fall linear forwards}'
    +'@keyframes arr-fall{to{transform:translateY(110vh) rotate(720deg)}}'
    +'@keyframes arr-pop{0%{transform:scale(.3);opacity:0}70%{transform:scale(1.1);opacity:1}100%{transform:scale(1)}}';
   document.head.appendChild(st);
  }
  document.getElementById('arrivee')?.remove();
  const box=document.createElement('div');box.id='arrivee';box.setAttribute('role','dialog');box.setAttribute('aria-label','Arrivée');
  const h=document.createElement('h2');h.textContent='ARRIVÉE';
  const p=document.createElement('p');p.textContent='Bravo, tu as bouclé le parcours !';
  box.append(h,p);
  const colors=['#E8A317','#1E6FD9','#1B8A3A','#C0392B','#FFFFFF','#9B59B6'];
  for(let i=0;i<90;i++){const c=document.createElement('span');c.className='c';c.style.left=Math.random()*100+'%';c.style.background=colors[i%colors.length];c.style.animationDuration=(2.5+Math.random()*2.5)+'s';c.style.animationDelay=(Math.random()*1.2)+'s';box.appendChild(c);}
  box.onclick=()=>box.remove();
  document.body.appendChild(box);
  speak('Arrivée ! Bravo, tu as bouclé le parcours.');
 }catch(e){}
}
function stopGps(){
 rallyeFix=null;
 entryCandidate=null;entryDisplay();gpsReliable=false;
 gpsRunning=false;releaseWakeLock();wakeStatus(wakeEnabled?'En attente du suivi GPS.':'Option désactivée.');gpsSession++;clearTimeout(freshnessTimer);freshnessTimer=null;
 cancelSpeech();milestonePending=null;audioLabel();
 if(watch!==null){navigator.geolocation.clearWatch(watch);watch=null;}
 $('toggle').textContent='Démarrer le GPS';$('toggle').setAttribute('aria-pressed','false');
 offSince=null;lastOffSample=null;$('off-alert').hidden=true;
 if(lastFix)positionMarker(lastFix,false);
 $('signal').textContent='GPS arrêté';$('confidence').textContent='Suivi arrêté';status('Suivi GPS arrêté. Démarrer le GPS réinitialise les distances et reprend une nouvelle session.');
}
function startGps(){
 if(gpsRunning||!active)return;
 if(!('geolocation' in navigator)){status('Géolocalisation non disponible dans ce navigateur.',true);return;}
 if(!window.isSecureContext){status('GPS : une adresse HTTPS ou localhost est nécessaire.',true);return;}
 navigator.permissions?.query?.({name:'geolocation'}).then(p=>{if(p.state==='denied')status('Localisation bloquée pour ce site. Autorise-la dans les réglages du navigateur, puis redémarre le GPS.',true);}).catch(()=>{});
 stopDemo(false);beginBalade();resetSession(true);if(loopSession&&mapReady){try{renderProgress(loopSession.previous,loopSession.previous.point);}catch{/* Affichage rétabli au prochain relevé. */}}follow=true;gpsRunning=true;minFixTime=Date.now();const session=++gpsSession;
 if(!audioChosen)audioEnabled=true;
 void requestWakeLock();
 // Amorçage explicite après geste utilisateur ; la disponibilité audio dépend de Safari.
 audioLabel();if(departConfirmed||demoRunning)speak('Suivi GPS démarré',true);
 $('toggle').textContent='Arrêter le GPS';$('toggle').setAttribute('aria-pressed','true');
 $('signal').textContent='GPS en attente';status('Recherche du signal GPS…');
 try{
  const id=navigator.geolocation.watchPosition(
   p=>{if(gpsRunning&&session===gpsSession)updateGpsDisplay(p.coords.latitude,p.coords.longitude,p.coords.accuracy,p.timestamp);},
   e=>{if(!gpsRunning||session!==gpsSession)return;
    if(e.code===1){stopGps();status('Autorisation GPS refusée. Autorise la localisation dans Safari puis redémarre le GPS.',true);}
    else{$('signal').textContent='GPS en attente';suspendProgress(e.code===2?'Position GPS introuvable. Attente du signal.':'Délai GPS dépassé. Attente du signal.');}},
   {enableHighAccuracy:true,maximumAge:0,timeout:25000});
  if(gpsRunning&&session===gpsSession)watch=id;else navigator.geolocation.clearWatch(id);
 }catch{stopGps();status('Impossible de démarrer le GPS. Vérifie les permissions du navigateur.',true);}
}
function stopDemo(message=true){
 clearInterval(demoTimer);demoTimer=null;demoRunning=false;demoPaused=false;syncMode();
 $('demo-banner').hidden=true;$('demo-pause').hidden=true;$('demo-stop').hidden=true;
 $('demo').setAttribute('aria-pressed','false');
 if(message){resetSession(true);$('signal').textContent='GPS inactif';$('confidence').textContent='Démo arrêtée';status('Démo arrêtée. Démarre le GPS pour marcher.');}
}
function demoTick(now=performance.now()){
 if(!demoRunning)return;
 const elapsed=Math.max(0,Math.min(1000,now-demoLast));demoLast=now;
 if(demoPaused)return;
 demoAlong=Math.min(totalMeters,demoAlong+elapsed/1000*DEMO_SPEED);
 renderProgress(atDistance(demoAlong));
 if(demoAlong>=totalMeters){demoPaused=true;clearInterval(demoTimer);demoTimer=null;$('demo-pause').textContent='Rejouer';$('demo-banner').textContent='DÉMONSTRATION · TERMINÉE';status('Fin de la démonstration — aucun GPS utilisé');}
}
function startDemo(){
 if(!active)return;
 if(gpsRunning)stopGps();stopDemo(false);resetSession(true);
 cancelSpeech();demoRunning=true;syncMode();audioLabel();demoAlong=0;demoLast=performance.now();follow=true;
 $('demo-banner').hidden=false;$('demo-banner').textContent='DÉMONSTRATION · ×10 · GPS INACTIF';
 $('demo-pause').hidden=false;$('demo-pause').textContent='Pause';$('demo-stop').hidden=false;
 $('demo').setAttribute('aria-pressed','true');$('signal').textContent='GPS inactif · Démo';
 $('confidence').textContent='Simulation sur la trace';status('Suivre la trace');
 renderProgress(atDistance(0));demoTimer=setInterval(demoTick,100);
}
function overview(){
 follow=false;
 const bounds=new maplibregl.LngLatBounds();active.points.forEach(p=>bounds.extend([p[1],p[0]]));
 const dock=$('navigation').getBoundingClientRect?.();
 const rect=map.getContainer().getBoundingClientRect?.();
 const padding=dock&&rect?{top:210,bottom:Math.max(45,rect.bottom-dock.top+20),left:36,right:36}:45;
 map.fitBounds(bounds,{padding,pitch:0,bearing:0,duration:700});
}
function resumeFollow(){
 // Recentrer : retour sur ma position avec le zoom par défaut (pas le dernier zoom manuel).
 follow=true;userZoom=null;userMoveAt=0;
 const projection=demoRunning?atDistance(demoAlong):matched;
 const point=lastFix||projection?.point||active.points[0];
 camera(point,projection?routeHeading(projection):bearing(active.points[0],atDistance(35).point));
}
function updateConnection(){
 $('connection').textContent=navigator.onLine===false?'Hors ligne : fond indisponible. Coque + trace seulement.':'Fond OpenFreeMap · connexion Internet nécessaire';
}
async function prepareOffline(){
 if(!('serviceWorker' in navigator)||!window.isSecureContext){$('offline-status').textContent='Cache PWA indisponible : HTTPS ou localhost requis.';return;}
 try{
  navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='SHELL_STATUS')$('offline-status').textContent=e.data.ready?'Coque + trace hors ligne prêtes · aucune tuile cachée':'Cache incomplet : recharge avec Internet';});
  const check=()=>navigator.serviceWorker.controller?.postMessage({type:'CHECK_SHELL'});
  navigator.serviceWorker.addEventListener('controllerchange',check);
  await navigator.serviceWorker.register('./sw.js');
  const registration=await navigator.serviceWorker.ready;registration.active?.postMessage({type:'CHECK_SHELL'});
 }catch{$('offline-status').textContent='Cache hors ligne indisponible. Reste connecté.';}
}
// Circuits : chacun a son fichier de trace, son empreinte et son identité. Le choix est gardé sur cet appareil.
const CIRCUITS={
 clisson:{file:'./data/parcours.json',id:'clisson-2026-11-01',count:1062,hash:'bb7422b793ba4ea43ef3c7938d72764570df8ad3723b7d1d38af004166682f7d'},
 sevre:{file:'./data/parcours-sevre.json',id:'sevre-cugand-getigne-2026-11-28',count:1632,hash:'37bd94aa8a2b69e4484441a3b687c0498cec306bc7d4eb0f4e0dfcc2122d8c5a'},
 'garenne':{file:'./data/parcours-garenne.json',id:'garenne-lemot-2026-12-18',count:509,hash:'e4732b4727b7e790a3f2a6e0627eaa0a8f1439f03799c9e3e36cf6fd004509ef'},
 'clisson-centre':{file:'./data/parcours-clisson-centre.json',id:'clisson-centre-2026-12-18',count:1208,hash:'d725a16e66db39dd827f6c5152d3bd8e15e508970100a0956bcbf9931382847a'},
 'sevre-garenne':{file:'./data/parcours-sevre-garenne.json',id:'sevre-garenne-lemot-2026-12-18',count:1701,hash:'9c7bb295709f4c91cb708917740c3b22331025c347a04b06f9bed2903a01b59a'},
 'sevre-moine':{file:'./data/parcours-sevre-moine.json',id:'sevre-moine-2026-12-18',count:2713,hash:'6ff77c9c9fc72c60dba8f2b00a7e6237fa0b2fc38d0dc205f5270e99a1b9a714'},
 'rousselin':{file:'./data/parcours-rousselin.json',id:'rousselin-2026-12-18',count:2439,hash:'960b4baaea35b342f3e05b31fd3b1fb0392702f4226c3536d68c56f33c4b78d1'}
};
function circuitKey(){const k=globalThis.BaladeMemoire?.loadCircuit?.();return CIRCUITS[k]?k:'clisson';}
// Changer de circuit : seulement avant la balade (sinon le tracé enregistré ne correspondrait plus). Rechargement pour repartir proprement.
let circuitChoiceReady=false;
// Fiches de l'écran de choix. dplus : dénivelé positif calculé par outils/denivele-boucles.js depuis les altitudes des JSON
// (seuil 3 m, arrondi à 5 m) ; pour « clisson », le JSON n'a pas d'altitudes : estimation enregistrée dans le fichier (149 m).
// depart : lieu de départ repris de gpx-a-integrer/LISEZMOI.md (« Clisson » pour les deux premières boucles, départ en ville).
const CIRCUIT_INFOS={
 clisson:{dplus:150,dplusEstime:true,depart:'Clisson'},
 sevre:{dplus:100,depart:'Clisson'},
 garenne:{dplus:30,depart:'Garenne Lemot, Gétigné'},
 'clisson-centre':{dplus:110,depart:'Clisson centre'},
 'sevre-garenne':{dplus:115,depart:'Parking de la Garenne Lemot'},
 'sevre-moine':{dplus:170,depart:'Clisson'},
 rousselin:{dplus:145,depart:'Gétigné, près de Rousselin'}
};
function baladeEnCours(){const p=loadSavedBalade();return !!(p&&(Number(p.walked)>0||p.loop));}
const CIRCUIT_BLOQUE='Termine ou réinitialise la balade en cours avant de changer de circuit.';
// Les libellés du menu (« Titre · 2,4 km · ≈ 40 min ») restent la source : les cartes les découpent.
function circuitOptions(select){
 return [...select.options].filter(o=>CIRCUITS[o.value]).map(o=>{
  const parts=o.textContent.split(' · ').map(s=>s.trim());
  const km=parseFloat((parts.find(s=>/km$/.test(s))||'').replace(',','.'))||0;
  return {key:o.value,titre:parts[0],distance:parts.find(s=>/km$/.test(s))||'',duree:parts.find(s=>/^≈/.test(s))||'',km,info:CIRCUIT_INFOS[o.value]||{}};
 }).sort((a,b)=>a.km-b.km);
}
// Démo d'une autre boucle : on recharge avec #demo, puis la démo démarre dès que la trace est prête.
function demoDemandee(){
 if(location.hash!=='#demo')return;
 try{history.replaceState(null,'',location.pathname+location.search);}catch{/* Adresse inchangée : sans gravité. */}
 const btn=document.getElementById('try-demo');if(!btn)return;
 const go=()=>{if(btn.disabled)return false;const skip=document.getElementById('intro-skip');if(skip&&!document.getElementById('intro')?.hidden)skip.click();btn.click();return true;};
 if(go())return;
 const obs=new MutationObserver(()=>{if(go())obs.disconnect();});obs.observe(btn,{attributes:true,attributeFilter:['disabled']});
 setTimeout(()=>obs.disconnect(),30000);
}
function initCircuitCards(select){
 const box=document.getElementById('circuit-cards'),list=document.getElementById('circuit-cards-list'),msg=document.getElementById('circuit-cards-msg');
 if(!box||!list)return;
 const current=circuitKey();
 const choisir=(key,demo)=>{
  if(key!==current&&baladeEnCours()){if(msg)msg.textContent=CIRCUIT_BLOQUE;status(CIRCUIT_BLOQUE,true);return;}
  if(key===current){
   if(msg)msg.textContent='';
   if(demo)document.getElementById('try-demo')?.click();
   return;
  }
  globalThis.BaladeMemoire?.saveCircuit?.(key);
  if(demo){location.hash='demo';}
  location.reload();
 };
 list.replaceChildren();
 for(const c of circuitOptions(select)){
  const li=document.createElement('li');li.className='circuit-card'+(c.key===current?' is-current':'');li.dataset.circuit=c.key;
  if(c.key===current)li.setAttribute('aria-current','true');
  const h=document.createElement('h4');h.textContent=c.titre;h.id='circuit-card-'+c.key;
  const dl=document.createElement('dl');
  const dplus=Number.isFinite(c.info.dplus)?`${c.info.dplusEstime?'≈ ':''}${c.info.dplus} m`:'—';
  for(const [k,v,cls] of [['Distance',c.distance,'big'],['Durée',c.duree.replace(/^≈\s*/,'≈ '),'big'],['Dénivelé +',dplus,'big'],['Départ',c.info.depart||'—','wide']]){
   const d=document.createElement('div');d.className=cls;const dt=document.createElement('dt');dt.textContent=k;const dd=document.createElement('dd');dd.textContent=v;d.append(dt,dd);dl.append(d);
  }
  const actions=document.createElement('div');actions.className='circuit-card-actions';
  const pick=document.createElement('button');pick.type='button';pick.className='circuit-pick';
  pick.textContent=c.key===current?'✓ Boucle choisie':'Choisir cette boucle';
  pick.setAttribute('aria-label',c.key===current?`${c.titre} : boucle choisie`:`Choisir la boucle ${c.titre}`);
  if(c.key===current)pick.setAttribute('aria-pressed','true');
  pick.onclick=()=>choisir(c.key,false);
  const demo=document.createElement('button');demo.type='button';demo.className='circuit-demo';demo.textContent='Démo';
  demo.setAttribute('aria-label',`Voir la démonstration de la boucle ${c.titre}, sans GPS`);
  demo.onclick=()=>choisir(c.key,true);
  // Démo de la boucle déjà chargée : même règle que le bouton « Mode démo » (actif quand la trace est prête).
  if(c.key===current){const td=document.getElementById('try-demo');if(td){demo.disabled=td.disabled;new MutationObserver(()=>{demo.disabled=td.disabled;}).observe(td,{attributes:true,attributeFilter:['disabled']});}}
  actions.append(pick,demo);
  li.setAttribute('aria-labelledby',h.id);li.append(h,dl,actions);list.append(li);
 }
 box.hidden=false;select.closest('label')?.setAttribute('hidden','');
 // La boucle choisie est visible d'emblée (défilement horizontal seulement, la page ne bouge pas).
 requestAnimationFrame(()=>{const cur=list.querySelector('.is-current');if(cur)list.scrollLeft=Math.max(0,list.scrollLeft+cur.getBoundingClientRect().left-list.getBoundingClientRect().left-20);});
}
function initCircuitChoice(){
 const select=document.getElementById('circuit-select');if(!select||circuitChoiceReady)return;
 circuitChoiceReady=true;select.value=circuitKey();
 select.onchange=()=>{
  if(baladeEnCours()){select.value=circuitKey();status(CIRCUIT_BLOQUE,true);return;}
  globalThis.BaladeMemoire?.saveCircuit?.(select.value);
  location.reload();
 };
 try{initCircuitCards(select);}catch{/* Cartes indisponibles : le menu déroulant reste affiché. */}
 demoDemandee();
}
async function main(){
 updateConnection();prepareOffline();
 try{
  const circuit=CIRCUITS[circuitKey()];initCircuitChoice();
  const response=await fetch(circuit.file);if(!response.ok)throw Error('Trace indisponible');
  const bytes=await response.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(hash!==circuit.hash)throw Error('Empreinte de la trace incorrecte');
  const data=JSON.parse(new TextDecoder().decode(bytes));
  if(data.parcours?.id!==circuit.id||data.points?.length!==circuit.count)throw Error('Identité de trace incorrecte');
  active={...data,points:data.points.map(p=>[p[0],p[1]])};
  loopRoute=LoopNavigation.prepare(active.points);
  cumul=[0];segLengths=[];
  for(let i=1;i<active.points.length;i++){const d=metres(active.points[i-1],active.points[i]);segLengths.push(d);cumul.push(cumul[i-1]+d);}
  totalMeters=cumul.at(-1);$('total').textContent=fmtKm(totalMeters);$('remaining').textContent=fmtKm(totalMeters);
  const first=active.points[0];
  map=new maplibregl.Map({container:'map',style:FALLBACK_STYLE,
   center:[first[1],first[0]],zoom:17.3,pitch:58,bearing:bearing(first,atDistance(35).point),attributionControl:{compact:false}});
  const el=document.createElement('div');el.className='user-arrow';el.setAttribute('aria-label','Position indicative');el.hidden=true;
  marker=new maplibregl.Marker({element:el,rotationAlignment:'map',pitchAlignment:'viewport'}).setLngLat([first[1],first[0]]).addTo(map);
  const addTrace=()=>{
   if(map.getSource('route'))return;
   map.addSource('route',{type:'geojson',data:line(active.points)});
   map.addSource('progress',{type:'geojson',data:line([first,first])});
   map.addSource('track',{type:'geojson',data:line([first,first])});
   for(const [id,source,color,width] of [['route-halo','route','#FFF9F3',roadWidth(9)],['route-bright','route','#1E6FD9',roadWidth(7)],['progress-halo','progress','#FFF9F3',roadWidth(9)],['progress-bright','progress','#A9B4BF',roadWidth(7)],['track-line','track','#C96E4B',4]]){
    map.addLayer({id,type:'line',source,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':color,'line-width':width}});
   }
   // Une seule ligne à suivre : le tracé marron (chemin enregistré) reste en mémoire mais n'est plus affiché.
   try{map.setLayoutProperty('track-line','visibility','none');}catch{}
   // Guidage : seule la portion à venir (250 m) est tracée en bleu, avec des flèches blanches.
   map.addSource('ahead',{type:'geojson',data:line([first,first])});
     // Retour vers le point de départ (dernière partie de la boucle) : bleu pâle pointillé, pour ne pas le confondre avec l'aller.
   map.addSource('return',{type:'geojson',data:line(trailBetween(Math.max(0,totalMeters-RETURN_M),Math.max(0,totalMeters-LAST_M)))});
   // 100 derniers mètres en rouge, sous la couche grise : ce qui est parcouru reste gris.
   map.addSource('last',{type:'geojson',data:line(trailBetween(Math.max(0,totalMeters-LAST_M),totalMeters))});
   map.addLayer({id:'last-halo',type:'line',source:'last',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#FFF9F3','line-width':roadWidth(9)}},'progress-halo');
   map.addLayer({id:'last-bright',type:'line',source:'last',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#D9412B','line-width':roadWidth(7)}},'progress-halo');
   map.addLayer({id:'return-line',type:'line',source:'return',layout:{'line-cap':'butt','line-join':'round'},paint:{'line-color':'#8DB6EE','line-width':roadWidth(6),'line-dasharray':[1.5,1.5]}});
   map.addLayer({id:'ahead-halo',type:'line',source:'ahead',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#FFFFFF','line-width':roadWidth(11)}});
   map.addLayer({id:'ahead-bright',type:'line',source:'ahead',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#1E6FD9','line-width':roadWidth(8)}});
   // Repères du départ et de l'arrivée : un mot sur la carte (pas un point).
   for(const [id,p,color,label,dy] of [['start',loopSession?.entry.point||first,'#C96E4B','DÉPART',-2.2],['end',active.points.at(-1),'#7FA36A','ARRIVÉE',2.2]]){
    map.addSource(id,{type:'geojson',data:{type:'Feature',properties:{},geometry:{type:'Point',coordinates:[p[1],p[0]]}}});
    map.addLayer({id,type:'symbol',source:id,layout:{'text-field':label,'text-font':['Noto Sans Bold'],'text-size':14,'text-letter-spacing':0.08,'text-allow-overlap':true,'text-ignore-placement':true,'text-offset':[0,dy]},paint:{'text-color':'#FFFFFF','text-halo-color':color,'text-halo-width':6}});
   }
  };
  map.on('style.load',()=>{clearTimeout(styleTimer);addTrace();mapReady=true;
   if(demoRunning)renderProgress(atDistance(demoAlong));else if(matched)renderProgress(matched,lastFix||matched.point);
   else if(follow)camera(first,bearing(first,atDistance(35).point));
  });
  map.on('error',()=>{$('connection').textContent='Fond indisponible ou incomplet · trace conservée';});
  map.on('resize',()=>{if(follow&&mapReady)resumeFollow();});
  map.on('dragstart',e=>{if(e.originalEvent){follow=false;userMoveAt=Date.now();}});
  map.on('zoomstart',e=>{if(e.originalEvent){follow=false;userMoveAt=Date.now();}});
  map.on('zoomend',e=>{if(e.originalEvent)userZoom=map.getZoom();});
  // Coque + trace prêtes même sans réseau : ne jamais attendre le style distant pour le GPS.
  await new Promise(resolve=>map.on('load',resolve));addTrace();mapReady=true;refreshTrack();
  // Miel : sur les boucles autres que la première, gouttes posées sur la boucle choisie (même règle que la première :
  // une tous les 30 m, puis une tous les 12 m à moins de 50 m de chaque ours). Identifiants propres à chaque boucle.
  if(circuitKey()!=='clisson')try{window.BearMielGouttes={GOUTTES:mielSurBoucle(),PREFIX:circuitKey()};}catch{/* Miel optionnel. */}
  window.BearPhotoSpots?.start(map,maplibregl.Marker);
  window.BearPlacesMap?.start(map,maplibregl.Marker);
  // Dézoom minimal : la trace entière tient à l'écran (vue d'ensemble), sans bouton dédié.
  try{const b=new maplibregl.LngLatBounds();active.points.forEach(p=>b.extend([p[1],p[0]]));const cam=map.cameraForBounds(b,{padding:40,pitch:0,bearing:0});if(cam?.zoom)map.setMinZoom(Math.max(10,cam.zoom-.1));}catch{/* Bornes de zoom par défaut. */}
  $('fit').onclick=overview;$('center').onclick=resumeFollow;
  $('zoom-in').onclick=()=>zoomBy(1);$('zoom-out').onclick=()=>zoomBy(-1);
  $('pause-open').onclick=openPauseSheet;
  $('pause-resume').onclick=()=>{$('pause-sheet').close();if(demoRunning&&demoPaused&&demoAlong<totalMeters)$('demo-pause').click();};
  $('pause-carnet').onclick=()=>{keepPaused=true;$('pause-sheet').close();$('rallye-open')?.click();};
  $('pause-end').onclick=()=>{$('pause-sheet').close();try{$('confirm-end-sheet').showModal();}catch{$('confirm-end-sheet').setAttribute('open','');}};
  $('confirm-end-no').onclick=()=>{$('confirm-end-sheet').close();openPauseSheet();};
  // Terminer : archive la balade, puis remet l'écran à zéro (le carnet et les oursons attrapés sont gardés).
  // TERMINER : la balade est archivée, puis l’écran repart du début, comme à la première ouverture (rechargement).
  $('confirm-end-yes').onclick=()=>{$('confirm-end-sheet').close();finishBalade();try{location.reload();}catch{/* Rechargement refusé : l’écran de fin reste affiché. */}};
  $('pause-sheet').onclose=()=>{pauseSheetOpen=false;if(!keepPaused&&paused)resumeRecording();};
  // Carnet fermé sans REPRENDRE : le parcours repart (sinon la distance restait figée).
  $('rallye')?.addEventListener?.('close',()=>{if(paused&&keepPaused)resumeRecording();});
  $('end-close').onclick=()=>$('end-sheet').close();
  $('end-sheet').onclose=()=>{if(balade===null)location.reload();};
  // Balade en cours trouvée à l'ouverture : reprendre ou terminer, jamais de reprise silencieuse.
  // Choix obligatoire : Échap ne ferme pas la fenêtre tant qu'on n'a pas choisi (pas de reprise silencieuse plus tard).
  let resumeChoice=false;
  $('resume-continue').onclick=()=>{
   resumeChoice=true;$('resume-sheet').close();
   // Une balade déjà marchée (ou guidée) reprend sans le guide de départ : on est déjà sur le parcours.
   const p=loadSavedBalade();if(p&&(Number(p.walked)>0||p.loop))departConfirmed=true;
   $('enter')?.click?.();
  };
  $('resume-finish').onclick=()=>{resumeChoice=true;$('resume-sheet').close();const pending=loadSavedBalade();if(pending){restoreBalade(pending);finishBalade();}departGuide();};
  const pendingBalade=loadSavedBalade();
  if(pendingBalade){
   $('resume-summary').textContent=`Identifiant ${pendingBalade.id} · ${fmtKm(Number(pendingBalade.walked)||0)} parcourus · démarrée le ${new Date(pendingBalade.startedAt).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})}`;
   const sheet=$('resume-sheet');
   sheet.addEventListener('cancel',e=>{if(!resumeChoice)e.preventDefault();});
   if(!sheet.open){try{sheet.showModal();}catch{sheet.setAttribute('open','');}}
  }
    $('audio').onclick=toggleAudio;
  $('audio-test').onclick=testAudio;
  $('wake').onclick=toggleWakeLock;
 $('reset-gps').onclick=()=>{if(gpsRunning)stopGps();restartBalade();startGps();};
 $('toggle').onclick=()=>gpsRunning?stopGps():startGps();$('demo').onclick=startDemo;
  $('demo-stop').onclick=()=>stopDemo();
  $('demo-pause').onclick=()=>{
   if(demoAlong>=totalMeters){startDemo();return;}
   demoPaused=!demoPaused;demoLast=performance.now();$('demo-pause').textContent=demoPaused?'Reprendre':'Pause';
   clearInterval(demoTimer);demoTimer=demoPaused?null:setInterval(demoTick,100);
   $('demo-banner').textContent=demoPaused?'DÉMONSTRATION · EN PAUSE':'DÉMONSTRATION · ×10 · GPS INACTIF';
  };
  for(const id of ['fit','center','toggle','demo','reset-gps'])$(id).disabled=false;
  try{$('full-route').disabled=false;$('full-route').onclick=toggleFullRoute;}catch{}
  entryDisplay();status('Départ libre sur la boucle · GPS ou Démo au choix.');resumeFollow();
  if(startWanted){startWanted=false;startGps();}
  // Échec distant : le style local et les couches de trace restent disponibles.
  fetch(STYLE,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(style=>{
   // Le style officiel fournit ses sources, sprites et glyphes.
   mapReady=false;
   styleTimer=setTimeout(()=>{
    if(mapReady)return;
    $('connection').textContent='Fond distant indisponible · trace seule disponible';
    map.setStyle(FALLBACK_STYLE);
   },12000);
   map.setStyle(style); // OpenFreeMap Liberty inclut building-3d.
  }).catch(()=>{$('connection').textContent='Fond indisponible · trace seule disponible';});
 }catch(error){status('Navigation indisponible : '+error.message,true);$('confidence').textContent='Erreur de chargement';}
}
window.addEventListener('online',updateConnection);window.addEventListener('offline',updateConnection);
window.addEventListener('pagehide',()=>{saveBalade();if(gpsRunning)stopGps();if(demoRunning)stopDemo();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveBalade();});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  releaseWakeLock();
  if(wakeEnabled)wakeStatus('Application masquée : maintien écran suspendu.');
  cancelSpeech();milestonePending=null;
  if(gpsRunning){$('signal').textContent='GPS possiblement interrompu';suspendProgress('Application masquée : GPS possiblement perdu, alertes non garanties.');}
  if(demoRunning&&!demoPaused)$('demo-pause').click();
 }else if(gpsRunning){
  minFixTime=Date.now();clearTimeout(freshnessTimer);
  // Écran verrouillé : la première position reprise devient le nouveau point d'ancrage (pas de ligne droite à travers la carte).
  if(loopSession)reanchorPending=true;
  suspendProgress('Retour au premier plan : attente d’une mesure GPS récente.');
  $('signal').textContent='GPS en attente';status('Retour au premier plan : attente d’une mesure GPS récente.',true);
  void requestWakeLock();
 }
});
main();

// ---- Étape 1 : guide du départ, avant la balade. Mène au repère vert, puis propose de démarrer. ----
let departConfirmed=false;
function departGuide(){
 const el=document.getElementById('depart-guide');
 if(!el||!active)return;
 // « Partir à l’aventure » lance le GPS et la balade : le guide reste tant qu'on n'a pas marché, ou jusqu'à « DÉPART ».
 if(!balade)departConfirmed=false;
 const show=!demoRunning&&!departConfirmed&&(!balade||walked===0);
 document.body.classList.toggle('guide-on',show);
 el.hidden=!show;
 if(!show)return;
 // Pas de distance ni d'itinéraire : le joueur rejoint le départ seul, puis touche DÉPART.
 // Avant DÉPART : seul le bouton DÉPART reste visible, sans texte.
 $('depart-eyebrow').hidden=true;
 $('depart-title').hidden=true;$('depart-text').hidden=true;
 const act=$('depart-action');act.hidden=false;act.textContent='DÉPART';
 act.onclick=()=>{departConfirmed=true;if(!balade)beginBalade();if(!gpsRunning)startGps();departGuide();};
 const sign=$('depart-guide');if(sign){sign.style.background='#1E6FD9';sign.style.color='#FFFFFF';sign.style.border='4px solid #FFFFFF';}
}
setInterval(()=>{try{departGuide();}catch{}},2000);

// --- Guidage type GPS : trace pleine largeur de rue, virages annoncés, flèches blanches sur le tracé ---
// Largeur en mètres réels : px = m × 2^zoom / (156543 × cos(lat)), ici lat ≈ 47,08°.
function roadWidth(m){
 const expr=['interpolate',['linear'],['zoom']];
 for(let z=12;z<=20;z++)expr.push(z,Math.max(2,m*Math.pow(2,z)/106555));
 return expr;
}
let turnCache=null, turnKey='', turnMarkers=[];
// Virage = changement de direction d'au moins 40° sur 18 m avant et après le sommet.
function turnList(){
 if(!active)return [];
 const key=active.points.length+':'+active.points[0][0];
 if(turnCache&&turnKey===key)return turnCache;
 const pts=active.points, total=totalMeters, out=[];
 let last=-1e9;
 for(let i=1;i<pts.length-1;i++){
  const s=cumul[i];
  if(s-last<30)continue;
  const before=atDistance(Math.max(0,s-18)).point, after=atDistance(Math.min(total,s+18)).point;
  const b1=bearing(before,pts[i]), b2=bearing(pts[i],after);
  const d=((b2-b1+540)%360)-180;
  if(Math.abs(d)>=40){out.push({along:s,index:i,dir:d>0?'droite':'gauche',out:b2});last=s;}
 }
 turnCache=out;turnKey=key;turnMarkers.forEach(m=>{try{m.remove();}catch{}});turnMarkers=[];
 return out;
}
function ensureTurnBanner(){
 if(document.getElementById('turn-banner'))return;
 const b=document.createElement('div');
 b.id='turn-banner';b.setAttribute('role','status');b.setAttribute('aria-live','polite');
 b.style.cssText='position:fixed;top:0;left:0;right:0;z-index:60;display:none;align-items:center;gap:14px;padding:calc(14px + env(safe-area-inset-top)) 16px 14px;background:#15191f;color:#fff;font-family:-apple-system,system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.45);';
 b.innerHTML='<svg id="turn-arrow" width="60" height="60" viewBox="0 0 24 24" aria-hidden="true" style="flex:none"><path d="M5 21V11q0-5 5-5h9" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 2l7 4-7 4z" fill="#fff"/></svg><div style="min-width:0"><div id="turn-main" style="font-size:26px;font-weight:700;line-height:1.1"></div><div id="turn-sub" style="font-size:15px;color:#9fb4c7;margin-top:4px"></div></div>';
 document.body.appendChild(b);
}
function placeTurnArrows(turns){
 // Flèches blanches sur la carte retirées : seul le bandeau du haut donne la consigne.
 return;
 if(turnMarkers.length||!map||!mapReady)return;
 for(const t of turns){
  const p=atDistance(t.along+6).point;
  const el=document.createElement('div');
  el.className='turn-arrow-map';el.style.pointerEvents='none';
  el.innerHTML='<svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2L21 20 12 15 3 20z" fill="#fff" stroke="#1E6FD9" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const m=new maplibregl.Marker({element:el,rotation:t.out,rotationAlignment:'map',pitchAlignment:'map'}).setLngLat([p[1],p[0]]).addTo(map);
  m._along=t.along;turnMarkers.push(m);
 }
}
let lastTurnAlong=0;
function updateTurnGuide(along){
 lastTurnAlong=along;
 // Bandeau de guidage retiré (test terrain du 16/11) : seul le tracé guide.
 {const b=document.getElementById('turn-banner');if(b)b.style.display='none';return;}
 ensureTurnBanner();
 const banner=document.getElementById('turn-banner');
 const turns=turnList();
 // Pas de consigne avant d'avoir appuyé sur « Commencer la balade » (ou après une reprise de balade déjà marchée).
 const active_=!!active&&(demoRunning||(!!balade&&(departConfirmed||walked>0)));
 // Signale pourquoi la consigne ne bouge pas : hors trace, pause ou GPS faible.
 const note=!active_?'':offRoute?'Hors trace · rejoins le point de départ':paused?'Pause · reprends la marche':!gpsReliable?'Signal GPS faible · consigne figée':'';
 const subText=t=>note?note+' · '+t:t;
 banner.style.display=active_?'flex':'none';
 if(!active_||!turns.length)return;
 placeTurnArrows(turns);
 turnMarkers.forEach(m=>{m.getElement().style.display=m._along<along-8?'none':'';});
 const i=turns.findIndex(t=>t.along>along+3);
 const main=document.getElementById('turn-main'), sub=document.getElementById('turn-sub'), arrow=document.getElementById('turn-arrow');
 if(i<0){main.textContent='Dernier tronçon';sub.textContent=subText('Tu approches de l’arrivée');arrow.style.transform='';return;}
 const next=turns[i], after=turns[i+1], dist=next.along-along;
 main.textContent=dist<25?'Maintenant : tourne à '+next.dir:'Dans '+fmtM(dist)+' : tourne à '+next.dir;
 sub.textContent=subText(after?'Puis dans '+fmtM(after.along-next.along)+' : tourne à '+after.dir:'Puis arrivée');
 arrow.style.transform=next.dir==='gauche'?'scaleX(-1)':'';
}
setInterval(()=>{try{if(balade||demoRunning)updateTurnGuide(lastTurnAlong);}catch{}},2000);


