import {outline,bubblesOf} from './design.js?v=38'

// Ursuppe: before a photo arrives, the whole stage is a living soup of every ingredient the studio
// knows, cells of waves, dots, rings, arcs, rays and strokes that drift, wobble and overlap. When the
// photo arrives the soup slides aside (app.js) and evolve() grows the artwork from the shape's three
// bubbles; a new photo or a new design grows out of the previous one the same way.
const TAU=Math.PI*2
const INKS=['#2145ff','#ff5d1f','#ffc145','#f3e9d2','#141414','#b087ff','#61bdf6','#fc446e','#f6c819','#671daa','#00a88f']
const KINDS=['waves','dots','rings','arcs','rays','strokes','blob']

function random(seed){let x=seed>>>0||1;return()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}}
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))
const light=h=>{const [r,g,b]=rgb(h);return (r*.299+g*.587+b*.114)/255}
const mixHex=(a,b,t)=>{const x=rgb(a),y=rgb(b);return 'rgb('+x.map((v,i)=>Math.round(v+(y[i]-v)*t)).join(',')+')'}

export function createSoup(seed=20261206){return {seed,cells:[],plankton:[],w:0,h:0,ground:'#1b1b1b',palette:null,tint:0}}

// Lays out cells for an area of w × h units: a jittered grid of about 120 units per cell, so the soup is
// equally dense on a phone and on a wide screen. The same seed always gives the same soup.
function fill(soup,w,h){
 const rand=random(soup.seed),pick=()=>INKS[Math.floor(rand()*INKS.length)],cells=[]
 const cols=Math.max(2,Math.round(w/120)),rows=Math.max(2,Math.round(h/114)),cw=w/cols,ch=h/rows
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const a=pick();let b=pick()
  for(let k=0;k<8&&Math.abs(light(a)-light(b))<.32;k++)b=pick()
  cells.push({kind:KINDS[Math.floor(rand()*KINDS.length)],a,b,x:(i+.5)*cw+(rand()-.5)*cw*.67,y:(j+.5)*ch+(rand()-.5)*ch*.7,r:72+rand()*58,
   turn:rand()*TAU,speed:.55+rand()*.9,ph:[rand()*TAU,rand()*TAU,rand()*TAU,rand()*TAU],blend:rand()<.2?'multiply':'source-over',
   marks:Array.from({length:22},()=>[rand()*2-1,rand()*2-1,rand()*TAU]),order:rand()})
 }
 cells.sort((p,q)=>p.order-q.order)
 soup.plankton=Array.from({length:Math.round(46*w*h/273600)},()=>({x:rand()*w,y:rand()*h,r:2.5+rand()*6,c:pick(),v:.4+rand(),ph:rand()*TAU}))
 soup.cells=cells;soup.w=w;soup.h=h
}

// Photo colours take over: every ink moves towards the nearest colour of the palette by amount tint.
export function tint(soup,palette,amount){
 if(palette&&soup.palette!==palette){
  soup.palette=palette
  const near=c=>palette.reduce((best,p)=>{const d=rgb(p).reduce((s,v,i)=>s+(v-rgb(c)[i])**2,0);return d<best[0]?[d,p]:best},[Infinity,palette[0]])[1]
  soup.target=Object.fromEntries([...INKS,soup.ground].map(c=>[c,near(c)]))
 }
 soup.tint=amount
}
const ink=(soup,c)=>soup.tint>0&&soup.target?mixHex(c,soup.target[c],soup.tint):c

function cell(g,soup,c,t){
 const s=t*c.speed,cx=c.x+64*Math.sin(s*.23+c.ph[0]),cy=c.y+74*Math.cos(s*.19+c.ph[1]),r=c.r
 const p=new Path2D()
 for(let i=0;i<44;i++){
  const a=i/44*TAU,q=r*(1+.2*Math.sin(3*a+s*.9+c.ph[2])+.11*Math.sin(5*a-s*.7+c.ph[3]))
  i?p.lineTo(cx+Math.cos(a)*q,cy+Math.sin(a)*q):p.moveTo(cx+Math.cos(a)*q,cy+Math.sin(a)*q)
 }
 p.closePath()
 const A=ink(soup,c.a),B=ink(soup,c.b)
 g.save();g.globalCompositeOperation=c.blend;g.clip(p)
 g.fillStyle=A;g.fillRect(cx-r*1.5,cy-r*1.5,r*3,r*3)
 g.translate(cx,cy);g.rotate(c.turn+s*.05);g.fillStyle=g.strokeStyle=B;g.lineCap='round'
 const R=r*1.45
 if(c.kind==='waves'){
  g.lineWidth=r*.12
  for(let y=-R;y<R;y+=r*.3){g.beginPath();for(let x=-R;x<=R;x+=8)g.lineTo(x,y+r*.1*Math.sin(x/(r*.22)+s*1.6+y));g.stroke()}
 }else if(c.kind==='dots'){
  const d=r*.27
  for(let y=-R;y<R;y+=d)for(let x=-R;x<R;x+=d){g.beginPath();g.arc(x+(Math.round(y/d)&1)*d/2,y,d*(.2+.1*Math.sin(s*2+x*.05+y*.04)),0,TAU);g.fill()}
 }else if(c.kind==='rings'){
  const d=r*.24;g.lineWidth=d*.45
  for(let q=(s*14)%d;q<R*1.3;q+=d){g.beginPath();g.arc(0,0,q,0,TAU);g.stroke()}
 }else if(c.kind==='arcs'){
  const d=r*.34;g.lineWidth=d*.22;g.lineCap='butt'
  for(let y=-R;y<R;y+=d)for(let x=-R;x<R;x+=d){
   const turn=(Math.sin(x*12.9898+y*78.233)*43758.5453%1+1)%1<.5
   g.save();g.translate(x+d/2,y+d/2);if(turn)g.rotate(Math.PI/2)
   g.beginPath();g.arc(-d/2,-d/2,d/2,0,Math.PI/2);g.stroke();g.beginPath();g.arc(d/2,d/2,d/2,Math.PI,Math.PI*1.5);g.stroke();g.restore()
  }
 }else if(c.kind==='rays'){
  g.rotate(s*.25)
  for(let i=0;i<14;i++){g.beginPath();g.moveTo(0,0);g.arc(0,0,R*1.2,i*TAU/14,(i+.45)*TAU/14);g.closePath();g.fill()}
 }else if(c.kind==='strokes'){
  g.lineWidth=r*.07
  for(const [x,y,a] of c.marks){const l=r*.32,w=a+Math.sin(s+x*3)*.4;g.beginPath();g.moveTo(x*r-Math.cos(w)*l/2,y*r-Math.sin(w)*l/2);g.quadraticCurveTo(x*r+Math.sin(w)*l*.3,y*r-Math.cos(w)*l*.3,x*r+Math.cos(w)*l/2,y*r+Math.sin(w)*l/2);g.stroke()}
 }else{
  g.beginPath();g.ellipse(r*.2*Math.sin(s),r*.2*Math.cos(s*.8),r*.55,r*.4,s*.3,0,TAU);g.fill()
 }
 g.restore()
}

// Draws the soup at time t (seconds) over all of canvas c, k canvas pixels to a unit.
// edge (in units) turns the left border into a moving wave, for the slide in and out.
export function drawSoup(c,soup,t,edge=0,k=Math.max(c.width/480,c.height/570)){
 const g=c.getContext('2d'),W=c.width,H=c.height,x0=0,y0=0,x1=W/k,y1=H/k
 if(Math.abs(x1-soup.w)>1||Math.abs(y1-soup.h)>1)fill(soup,x1,y1)
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);g.setTransform(k,0,0,k,0,0)
 g.save();g.beginPath();g.moveTo(x1,y0);g.lineTo(x1,y1)
 if(edge>0)for(let y=y1+12;y>=y0-12;y-=12)g.lineTo(x0+edge*(1+Math.sin(y/46+t*3.1)*.55+Math.sin(y/17-t*4.7)*.25),y)
 else{g.lineTo(x0,y1);g.lineTo(x0,y0)}
 g.closePath();g.clip()
 g.fillStyle=ink(soup,soup.ground);g.fillRect(x0,y0,x1-x0,y1-y0)
 for(const x of soup.cells)cell(g,soup,x,t)
 for(const p of soup.plankton){
  const x=(p.x+t*14*p.v+30*Math.sin(t*.7*p.v+p.ph)+30)%(x1+20)-10,y=(p.y+22*Math.sin(t*.5*p.v+p.ph*2)+y1)%y1
  g.fillStyle=ink(soup,p.c);g.beginPath();g.arc(x,y,p.r,0,TAU);g.fill()
 }
 g.restore();g.setTransform(1,0,0,1,0,0)
}

// Growth field: how late each spot turns into the artwork, 0 at the bubbles, 1 at the farthest point,
// with noisy fronts so order spreads like crystals. 96 × 114 cells of 5 units.
const GW=96,GH=114,fields=new Map()
function hash(x,y,s){let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,1442695041)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296}
function noise(x,y,s){
 const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=hash(i,j,s),b=hash(i+1,j,s),c=hash(i,j+1,s),d=hash(i+1,j+1,s)
 const U=u*u*(3-2*u),V=v*v*(3-2*v);return a+(b-a)*U+(c-a)*V+(a-b-c+d)*U*V
}
function field(letter){
 if(fields.has(letter))return fields.get(letter)
 const seeds=bubblesOf(letter),f=new Float32Array(GW*GH)
 let max=0
 for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){
  const x=(i+.5)*5,y=(j+.5)*5
  let d=Infinity;for(const [sx,sy,sr] of seeds)d=Math.min(d,Math.max(0,Math.hypot(x-sx,y-sy)-sr*.5))
  d=Math.max(0,d+60*(noise(x/80,y/80,3)-.5)+24*(noise(x/24,y/24,9)-.5))
  f[j*GW+i]=d;if(d>max)max=d
 }
 for(let i=0;i<f.length;i++)f[i]/=max
 fields.set(letter,f);return f
}

const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
let running=null
export function stopEvolve(){running?.(true)}

// Plays the artwork's arrival on view. from(g, t) draws the old state (the soup, or a snapshot);
// to is the finished artwork canvas, cut to the shape. alive() ends the show early when it returns false.
export function evolve(view,{from,to,letter='',duration=2600,alive=()=>true,done=()=>{}}){
 stopEvolve()
 const W=view.width,H=view.height,f=field(letter),[shape,rule]=outline(letter)
 const mask=document.createElement('canvas'),glow=document.createElement('canvas'),layer=document.createElement('canvas')
 mask.width=glow.width=GW;mask.height=glow.height=GH;layer.width=W;layer.height=H
 const m=mask.getContext('2d'),gl=glow.getContext('2d'),g=view.getContext('2d'),l=layer.getContext('2d')
 const A=m.createImageData(GW,GH),G=gl.createImageData(GW,GH),start=performance.now()
 let over=false
 const end=quiet=>{if(over)return;over=true;running=null;mask.width=glow.width=layer.width=1;if(!quiet)done()}
 running=end
 const frame=now=>{
  if(over)return
  if(!alive()){end(true);return}
  const ms=now-start,u=Math.min(1,ms/duration),e=smooth((u-.06)/.9)*1.14,t=now/1000
  from(g,t)
  for(let i=0;i<f.length;i++){
   const d=e-f[i]
   A.data[i*4+3]=d<=0?0:d>=.045?255:d/.045*255
   G.data[i*4]=G.data[i*4+1]=G.data[i*4+2]=255;G.data[i*4+3]=Math.max(0,1-Math.abs(d-.02)/.018)*(1-u*u)*200
  }
  m.putImageData(A,0,0);gl.putImageData(G,0,0)
  l.globalCompositeOperation='copy';l.drawImage(to,0,0,W,H)
  l.globalCompositeOperation='destination-in';l.drawImage(mask,0,0,W,H)
  g.setTransform(1,0,0,1,0,0);g.drawImage(layer,0,0)
  g.save();g.setTransform(W/480,0,0,W/480,0,0);g.clip(shape,rule);g.setTransform(1,0,0,1,0,0)
  g.globalCompositeOperation='screen';g.drawImage(glow,0,0,W,H);g.restore()
  if(u>=1){end(false);return}
  requestAnimationFrame(frame)
 }
 frame(start)
 return end
}
