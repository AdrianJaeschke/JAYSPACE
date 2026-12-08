// Abstract icons from the profiler: every answer about the person becomes a small geometric sign drawn
// from primitives in a 100 × 100 box. Known words pick a fitting sign (Meer → waves, Jazz → grooves,
// Herbst → leaf), every other word still gets a sign of its own from its letters, so no two people end
// up with the same set. A set is plain data and travels inside the saved memory.
const TAU=Math.PI*2

function poly(g,pts){g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()}
function disc(g,x,y,r){g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
function ring(g,x,y,r){g.beginPath();g.arc(x,y,r,0,TAU);g.stroke()}
function line(g,pts){g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()}

// Each recipe draws with ink a, accent b and stroke width w; v (0-3) varies it a little.
const RECIPES={
 waves(g,a,b,w,v){g.strokeStyle=a;for(let i=0;i<3;i++){const pts=[];for(let x=12;x<=88;x+=2)pts.push([x,28+i*22+7*Math.sin((x-12)/76*Math.PI*(2+v%2))]);g.strokeStyle=i===1&&v>1?b:a;line(g,pts)}},
 peaks(g,a,b){g.fillStyle=a;g.beginPath();g.moveTo(4,84);g.bezierCurveTo(12,60,20,40,26,30);g.bezierCurveTo(30,24,34,26,38,34);g.bezierCurveTo(42,24,46,10,52,8);g.bezierCurveTo(58,6,62,18,66,30);g.bezierCurveTo(70,24,76,24,80,32);g.bezierCurveTo(86,46,92,64,96,84);g.bezierCurveTo(80,94,60,90,50,92);g.bezierCurveTo(36,94,18,94,4,84);g.fill();g.fillStyle=b;g.beginPath();g.ellipse(52,22,5,8,0,0,Math.PI*2);g.fill()},
 grid(g,a,b,w,v){const h=[[34,62,46,76,52],[70,40,58,30,64],[48,74,36,60,42],[60,34,72,44,56]][v];h.forEach((y,i)=>{g.fillStyle=i===2?b:a;g.fillRect(12+i*16,88-y,12,y)})},
 drops(g,a,b,w,v){[[30,60,15],[56,46,18],[76,66,12]].forEach(([x,y,r],i)=>{g.fillStyle=i===1-v%2+1?b:a;g.beginPath();g.arc(x,y,r,0,Math.PI);g.lineTo(x,y-r*2.2);g.closePath();g.fill()})},
 moon(g,a,b){g.fillStyle=a;g.beginPath();g.arc(48,52,32,.35*Math.PI,1.65*Math.PI);g.arc(62,40,26,1.55*Math.PI,.45*Math.PI,true);g.closePath();g.fill();g.fillStyle=b;disc(g,76,70,7)},
 sun(g,a,b,w){g.fillStyle=a;disc(g,50,50,19);g.strokeStyle=b;for(let i=0;i<8;i++){const t=i*TAU/8;line(g,[[50+Math.cos(t)*29,50+Math.sin(t)*29],[50+Math.cos(t)*42,50+Math.sin(t)*42]])}},
 leaf(g,a,b){g.fillStyle=a;g.beginPath();g.moveTo(16,84);g.quadraticCurveTo(14,18,84,16);g.quadraticCurveTo(86,82,16,84);g.fill();g.strokeStyle=b;line(g,[[20,80],[72,28]])},
 crystal(g,a,b){g.strokeStyle=a;for(let i=0;i<3;i++){const t=i*Math.PI/3;line(g,[[50-Math.cos(t)*36,50-Math.sin(t)*36],[50+Math.cos(t)*36,50+Math.sin(t)*36]])}g.fillStyle=b;for(let i=0;i<6;i++){const t=i*Math.PI/3;disc(g,50+Math.cos(t)*40,50+Math.sin(t)*40,6)}},
 sprout(g,a,b){g.strokeStyle=a;g.beginPath();g.moveTo(50,90);g.quadraticCurveTo(48,56,52,34);g.stroke();g.fillStyle=b;g.beginPath();g.ellipse(36,40,16,8,-.6,0,TAU);g.fill();g.beginPath();g.ellipse(66,30,18,9,.5,0,TAU);g.fill()},
 vinyl(g,a,b){g.strokeStyle=a;const w=g.lineWidth;g.lineWidth=w*.55;for(const r of [40,31,22])ring(g,50,50,r);g.lineWidth=w;g.fillStyle=b;disc(g,50,50,9)},
 pulse(g,a,b,w,v){g.strokeStyle=a;line(g,[[8,60],[22,60],[22,30],[38,30],[38,70],[54,70],[54,24],[70,24],[70,62],[92,62]].map(([x,y])=>[x,v%2?100-y:y]));g.fillStyle=b;disc(g,92,v%2?38:62,6)},
 keys(g,a,b,w,v){[60,36,72,44,66].forEach((y,i)=>{g.fillStyle=(i+v)%2?b:a;g.fillRect(12+i*16,50-y/2,11,y)})},
 bolt(g,a,b){g.fillStyle=a;poly(g,[[56,6],[24,56],[46,56],[38,94],[76,40],[54,40],[66,6]]);g.fillStyle=b;disc(g,78,80,6)},
 bird(g,a,b){g.strokeStyle=a;g.beginPath();g.moveTo(14,50);g.quadraticCurveTo(32,30,50,52);g.quadraticCurveTo(68,30,86,50);g.stroke();g.fillStyle=b;disc(g,50,72,7)},
 ring(g,a,b,w){g.strokeStyle=a;const lw=g.lineWidth;g.lineWidth=lw*1.9;ring(g,50,50,28);g.lineWidth=lw;g.fillStyle=b;disc(g,74,26,7)},
 spiral(g,a){g.strokeStyle=a;const pts=[];for(let t=0;t<TAU*2.6;t+=.15)pts.push([50+Math.cos(t)*t*2.6,50+Math.sin(t)*t*2.6]);line(g,pts)},
 burst(g,a,b){g.fillStyle=a;const pts=[];for(let i=0;i<24;i++){const r=i%2?22:44,t=i*TAU/24;pts.push([50+Math.cos(t)*r,50+Math.sin(t)*r])}poly(g,pts);g.fillStyle=b;disc(g,50,50,11)},
 arrow(g,a,b){g.strokeStyle=a;const lw=g.lineWidth;g.lineWidth=lw*1.5;line(g,[[20,62],[50,30],[80,62]]);g.lineWidth=lw;g.strokeStyle=b;line(g,[[50,44],[50,88]])},
 flame(g,a,b){g.fillStyle=a;g.beginPath();g.moveTo(50,96);g.bezierCurveTo(22,96,12,76,18,58);g.bezierCurveTo(20,50,24,44,22,32);g.bezierCurveTo(32,40,34,48,34,54);g.bezierCurveTo(34,40,40,22,52,4);g.bezierCurveTo(54,22,64,30,64,46);g.bezierCurveTo(68,40,70,30,78,24);g.bezierCurveTo(80,36,90,52,86,70);g.bezierCurveTo(82,88,68,96,50,96);g.fill();g.fillStyle=b;g.beginPath();g.moveTo(50,90);g.bezierCurveTo(36,90,32,78,38,68);g.bezierCurveTo(42,62,46,56,48,46);g.bezierCurveTo(56,58,64,66,62,76);g.bezierCurveTo(60,86,56,90,50,90);g.fill()},
 lines(g,a,b){[24,42,60,78].forEach((y,i)=>{g.strokeStyle=i===2?b:a;line(g,[[14,y],[i===2?62:86,y]])})},
 scribble(g,a,b,w,v){g.strokeStyle=a;g.lineWidth=w*.6;const pts=[];for(let t=0;t<TAU*3;t+=.12)pts.push([50+Math.sin(t*1.3+v)*30+Math.sin(t*3.1)*8,50+Math.cos(t*.9)*28+Math.cos(t*2.3+v)*9]);line(g,pts);g.fillStyle=b;disc(g,80,20,6)},
 squiggle(g,a,b){g.strokeStyle=a;g.beginPath();g.moveTo(16,70);g.bezierCurveTo(30,10,50,90,62,40);g.bezierCurveTo(70,12,84,24,86,34);g.stroke();g.fillStyle=b;disc(g,22,26,7)},
 block(g,a,b){g.fillStyle=a;g.beginPath();g.roundRect(14,14,72,72,10);g.fill();g.fillStyle=b;disc(g,50,50,17)},
 blob(g,a,b){g.fillStyle=a;g.beginPath();for(let i=0;i<=48;i++){const t=i*TAU/48,r=34+6*Math.sin(t*3+1)+4*Math.sin(t*5);g.lineTo(50+Math.cos(t)*r,50+Math.sin(t)*r)}g.fill();g.fillStyle=b;disc(g,62,40,8)},
 eye(g,a,b){g.strokeStyle=a;g.beginPath();g.moveTo(8,50);g.quadraticCurveTo(50,8,92,50);g.quadraticCurveTo(50,92,8,50);g.stroke();g.fillStyle=b;disc(g,50,50,13)},
 dots(g,a,b){for(let j=0;j<3;j++)for(let i=0;i<3;i++){g.fillStyle=(i+j)%2?b:a;disc(g,24+i*26,24+j*26,9)}},
 half(g,a,b){g.fillStyle=a;g.beginPath();g.arc(50,58,34,Math.PI,0);g.closePath();g.fill();g.fillStyle=b;g.fillRect(16,66,68,10)},
 cross(g,a,b){g.fillStyle=a;g.fillRect(40,12,20,76);g.fillRect(12,40,76,20);g.fillStyle=b;disc(g,80,80,7)},
 stairs(g,a,b){g.fillStyle=a;poly(g,[[12,88],[12,66],[32,66],[32,46],[52,46],[52,26],[72,26],[72,88]]);g.fillStyle=b;disc(g,84,16,7)},
 heart(g,a,b){g.fillStyle=a;g.beginPath();g.moveTo(50,86);g.bezierCurveTo(8,58,14,18,50,36);g.bezierCurveTo(86,18,92,58,50,86);g.fill();g.fillStyle=b;disc(g,68,34,6)}
}
export const KINDS=Object.keys(RECIPES)

// Draws one icon centred on (x, y), size units wide, in ink a with accent b; weight thickens the strokes.
export function drawIcon(g,icon,x,y,size,a,b,weight=1){
 const draw=RECIPES[icon?.k];if(!draw)return
 g.save();g.translate(x,y);g.rotate((icon.r||0)*Math.PI/2);g.scale((icon.f?-1:1)*size/100,size/100);g.translate(-50,-50)
 g.lineCap='round';g.lineJoin='round';g.lineWidth=9*weight
 draw(g,a,b,9*weight,icon.v||0)
 g.restore()
}

// Keywords, matched inside the answers after folding umlauts. The first matching group wins.
const PLACES=[['waves',['meer','see','strand','kuste','ozean','insel','hafen','fluss','surf','wasser','welle']],['peaks',['berg','alpen','gipfel','wander','ski','hutte','huette']],
 ['grid',['stadt','city','berlin','munchen','muenchen','hamburg','koln','wien','paris','london','york','strasse','dach']],['drops',['wald','park','garten','baum','wiese','feld','natur']],
 ['moon',['nacht','mond','sterne']],['sun',['sonne','suden','wuste','urlaub']],['spiral',['kuche','kueche','kochen','tisch','cafe','kaffee','bar','kneipe']],
 ['burst',['festival','konzert','club','party','buhne','tanz']],['block',['zuhause','home','sofa','bett','wohnung','haus']],['arrow',['reise','roadtrip','zug','auto','flug','bus','unterwegs']],['crystal',['schnee','eis','winter']]]
const SOUNDS=[['vinyl',['jazz','vinyl','platte','soul','swing','blues','funk']],['pulse',['techno','house','elektro','edm','rave','beat','hiphop','hip hop','rap']],
 ['keys',['klavier','piano','klassik','orchester','geige','cello']],['bolt',['rock','punk','metal','gitarre']],['bird',['vogel','zwitscher','wald']],['ring',['stille','ruhe','leise']],
 ['waves',['regen','wind','meer','rauschen','wellen']],['squiggle',['lachen','stimme','gesprach','podcast']],['burst',['pop','radio','schlager','hits','disco']]]
const WORDS=[['arrow',['mutig','tapfer','kampf','abenteuer']],['flame',['warm','herzlich','leidenschaft','feurig']],['heart',['lieb','zartlich','zaertlich','fursorg']],
 ['lines',['ruhig','gelassen','still','entspannt','geduld']],['scribble',['chaot','wild','verruckt','verrueckt','laut','spontan']],['squiggle',['verspielt','lustig','witzig','albern','humor']],
 ['block',['stark','klar','direkt','ehrlich','bodenstandig']],['blob',['sanft','weich','zart','sensibel']],['eye',['neugierig','schlau','klug','wach','aufmerksam']],
 ['dots',['kreativ','bunt','kunst']],['ring',['treu','verlass','bestand','loyal']],['stairs',['ehrgeiz','fleiss','zielstreb','ambition']],['bird',['frei','leicht']],
 ['cross',['hilfsbereit','sozial','positiv','gut']],['moon',['traum','vertraumt','vertraeumt','nachdenk']],['sun',['sonnig','frohlich','froehlich','strahl','optimist']]]
const SEASONS={'Frühling':'sprout','Sommer':'sun','Herbst':'leaf','Winter':'crystal'}
// Colours before a photo brings its own: one palette per season, the first entry is the ground.
const PALETTES={'Frühling':['#fff3e8','#2f9e5b','#ff6f91'],'Sommer':['#fff1c9','#ff5d1f','#2145ff'],'Herbst':['#f3e2c7','#b5401b','#3d2b1f'],'Winter':['#eef4ff','#1d3557','#6fa8ff'],'':['#f3e9d2','#2145ff','#ff5d1f']}
const ABSTRACT=['ring','dots','half','block','blob','spiral','squiggle','burst','cross','stairs','drops','keys','waves','eye','lines']

const fold=s=>(s||'').toLocaleLowerCase('de').replace(/ß/g,'ss').normalize('NFD').replace(/\p{M}/gu,'')
const hash=s=>[...s].reduce((h,c)=>Math.imul(h^c.codePointAt(0),16777619)>>>0,2166136261)
const match=(text,groups)=>groups.find(([,keys])=>keys.some(k=>text.includes(k)))?.[0]

// p: {energy, chaos} from 0 to 100, words, place, sound (free text), season. Returns the icon set.
export function derive(p){
 const icons=[],used=new Set(),chaos=Math.max(0,Math.min(100,+p.chaos||0)),energy=Math.max(0,Math.min(100,+p.energy||0))
 const add=(kind,word)=>{
  const h=hash(fold(word)+kind)
  if(used.has(kind)){const free=ABSTRACT.filter(k=>!used.has(k));kind=free[h%free.length]||kind}
  used.add(kind)
  icons.push({k:kind,v:h%4,r:chaos>55?(h>>>4)%4:0,f:chaos>35?(h>>>7)&1:0})
 }
 for(const word of String(p.words||'').split(/[,;/+&\s]+/).filter(w=>w.length>1).slice(0,3)){const f=fold(word);add(match(f,WORDS)||ABSTRACT[hash(f)%ABSTRACT.length],f)}
 if(p.place?.trim()){const f=fold(p.place);add(match(f,PLACES)||ABSTRACT[hash(f)%ABSTRACT.length],f)}
 if(p.sound?.trim()){const f=fold(p.sound);add(match(f,SOUNDS)||ABSTRACT[hash(f)%ABSTRACT.length],f)}
 if(SEASONS[p.season])add(SEASONS[p.season],p.season)
 // Too few answers: energy and chaos still give the person a sign or two (not while still asking).
 if(p.fill!==false&&icons.length<4)add(energy>60?'burst':energy<35?'ring':'half','energy'+energy)
 if(p.fill!==false&&icons.length<4)add(chaos>60?'scribble':chaos<35?'grid':'dots','chaos'+chaos)
 return {v:1,icons:icons.slice(0,6),weight:+(.75+energy/100*.55).toFixed(2),chaos:+(chaos/100).toFixed(2),palette:(PALETTES[p.season]||PALETTES['']).slice()}
}

// Checks a set from a stored memory: only known kinds and small numbers pass.
export function cleanIcons(set){
 if(!set||!Array.isArray(set.icons))return null
 const n=(v,lo,hi)=>Number.isFinite(+v)?Math.min(hi,Math.max(lo,+v)):lo
 const icons=set.icons.slice(0,6).filter(i=>i&&RECIPES[i.k]&&Object.hasOwn(RECIPES,i.k)).map(i=>({k:i.k,v:Math.round(n(i.v,0,3)),r:Math.round(n(i.r,0,3)),f:i.f?1:0}))
 if(!icons.length)return null
 const palette=(Array.isArray(set.palette)?set.palette:[]).filter(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)).slice(0,3)
 return {v:1,icons,weight:n(set.weight,.6,1.4),chaos:n(set.chaos,0,1),palette:palette.length===3?palette:PALETTES[''].slice()}
}

const light=h=>{const v=parseInt(h.slice(1),16);return ((v>>16)*.299+(v>>8&255)*.587+(v&255)*.114)/255}

// The Icons style: a quilt of tiles, each carrying one of the person's icons. Dichte sets the tile size,
// Bewegung how far tiles turn and grow, the set's chaos how far they leave the grid, Fotoanteil how many
// tiles open up to the photo underneath.
export function iconPattern(g,s,photo,place){
 const set=s.icons,inks=s.palette,mix=photo?Math.max(0,Math.min(1,(s.mix??100)/100)):0,chaos=set.chaos,move=(s.energy??60)/100
 let x=(s.seed>>>0)||1;const rand=()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}
 g.fillStyle=inks[0];g.fillRect(0,0,480,570)
 if(mix>0){g.globalAlpha=Math.min(1,mix*1.15);place(g);g.globalAlpha=1}
 const cell=Math.max(30,96-(s.density??48)*.66),cols=Math.ceil(480/cell)+2,rows=Math.ceil(570/cell)+2,n=set.icons.length
 for(let j=-1;j<rows;j++)for(let i=-1;i<cols;i++){
  const icon=set.icons[((i+j*2)%n+n)%n],shift=chaos>.4&&j&1?cell/2:0
  const cx=i*cell+cell/2+shift+(rand()-.5)*cell*chaos*.45,cy=j*cell+cell/2+(rand()-.5)*cell*chaos*.45
  const ground=inks[((i+j)%3+3)%3],others=inks.filter(c=>c!==ground)
  const ink=others.sort((p,q)=>Math.abs(light(q)-light(ground))-Math.abs(light(p)-light(ground)))[0]||inks[1],accent=others.find(c=>c!==ink)||ink
  const open=mix>0&&rand()<mix*.42
  g.save();g.translate(cx,cy);g.rotate((rand()-.5)*(chaos*.9+move*.5))
  if(!open){
   g.fillStyle=ground;g.beginPath()
   if(chaos<.5)g.roundRect(-cell*.47,-cell*.47,cell*.94,cell*.94,cell*.16);else g.arc(0,0,cell*.48,0,TAU)
   g.fill()
  }
  const size=cell*(.5+.22*move)*(1+(rand()-.5)*chaos*.4)
  drawIcon(g,icon,0,0,size,open?inks[1]:ink,open?inks[2]:accent,set.weight)
  g.restore()
 }
}

// Organic silhouette of an icon: drawn big, blurred and cut at half, so no corner or edge stays sharp.
// Used as the print's shape and in the profiler. Cached per icon and size.
const silhouettes=new Map()
export function silhouette(icon,size=512){
 const key=JSON.stringify(icon)+size
 if(silhouettes.has(key))return silhouettes.get(key)
 const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d')
 const t=document.createElement('canvas');t.width=t.height=size;const q=t.getContext('2d')
 drawIcon(q,icon,size/2,size/2,size*.86,'#000','#000',2.2)
 g.filter='blur('+Math.round(size*.022)+'px)';g.drawImage(t,0,0);g.filter='none'
 const d=g.getImageData(0,0,size,size),px=d.data
 for(let i=3;i<px.length;i+=4){const a=px[i];px[i]=a<110?0:a>146?255:(a-110)*7}
 g.putImageData(d,0,0)
 silhouettes.set(key,c);return c
}
