// Generator for the organic initials in ../letters.js. Runs in a browser with the Archivo face loaded
// (open tools/letters.html). It turns a glyph of the brand face into a hand-cut shape like the JAY SPACE J:
// a blur rounds every corner, slow noise warps the outline and swells the strokes, and marching squares
// trace the result. The output is a few dozen points per contour; the studio draws the same smooth closed
// curve through them (curve() in ../design.js), so anchors computed here match what gets printed.
import {curve} from '../design.js'
export {curve}
const W=480,H=570

function noise(seed){
 const h=(i,j)=>{let n=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(seed,2246822519);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296*2-1}
 return(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,su=u*u*(3-2*u),sv=v*v*(3-2*v),a=h(i,j),b=h(i+1,j),c=h(i,j+1),d=h(i+1,j+1);return a+(b-a)*su+(c-a)*sv+(a-b-c+d)*su*sv}
}

function blur(f,r){
 const out=new Float32Array(f.length),tmp=new Float32Array(f.length)
 const pass=(src,dst,horizontal)=>{
  const len=horizontal?W:H,lines=horizontal?H:W,at=(line,i)=>horizontal?line*W+i:i*W+line
  for(let line=0;line<lines;line++){
   let sum=0
   for(let i=-r;i<=r;i++)sum+=src[at(line,Math.min(len-1,Math.max(0,i)))]
   for(let i=0;i<len;i++){
    dst[at(line,i)]=sum/(2*r+1)
    sum+=src[at(line,Math.min(len-1,i+r+1))]-src[at(line,Math.max(0,i-r))]
   }
  }
 }
 let src=f
 for(let k=0;k<3;k++){pass(src,tmp,true);pass(tmp,out,false);src=out.slice()}
 return src
}

function trace(v){
 const pts=new Map(),links=new Map()
 const point=(id,x0,y0,x1,y1,a,b)=>{if(!pts.has(id)){const t=a/(a-b);pts.set(id,[x0+(x1-x0)*t,y0+(y1-y0)*t])}return id}
 const link=(p,q)=>{(links.get(p)||links.set(p,[]).get(p)).push(q);(links.get(q)||links.set(q,[]).get(q)).push(p)}
 const at=(x,y)=>x<0||y<0||x>=W||y>=H?-1:v[y*W+x]
 for(let y=-1;y<H;y++)for(let x=-1;x<W;x++){
  const tl=at(x,y),tr=at(x+1,y),br=at(x+1,y+1),bl=at(x,y+1)
  const k=(tl>0)|(tr>0)<<1|(br>0)<<2|(bl>0)<<3
  if(!k||k===15)continue
  const T=()=>point('h'+x+','+y,x,y,x+1,y,tl,tr),B=()=>point('h'+x+','+(y+1),x,y+1,x+1,y+1,bl,br)
  const L=()=>point('v'+x+','+y,x,y,x,y+1,tl,bl),R=()=>point('v'+(x+1)+','+y,x+1,y,x+1,y+1,tr,br)
  const mid=(tl+tr+br+bl)/4>0
  switch(k){
   case 1:case 14:link(L(),T());break
   case 2:case 13:link(T(),R());break
   case 3:case 12:link(L(),R());break
   case 4:case 11:link(R(),B());break
   case 6:case 9:link(T(),B());break
   case 7:case 8:link(L(),B());break
   case 5:if(mid){link(T(),R());link(L(),B())}else{link(L(),T());link(R(),B())}break
   case 10:if(mid){link(L(),T());link(R(),B())}else{link(T(),R());link(L(),B())}break
  }
 }
 const seen=new Set(),loops=[]
 for(const start of links.keys()){
  if(seen.has(start))continue
  const loop=[];let prev=null,cur=start
  while(cur!==undefined&&!seen.has(cur)){seen.add(cur);loop.push(pts.get(cur));const next=links.get(cur).find(n=>n!==prev&&!seen.has(n));prev=cur;cur=next}
  if(loop.length>8)loops.push(loop)
 }
 return loops
}

function area(p){let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}return s/2}

function simplify(p,eps){
 const d2=(q,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;let t=l?((q[0]-a[0])*dx+(q[1]-a[1])*dy)/l:0;t=Math.max(0,Math.min(1,t));const x=a[0]+t*dx-q[0],y=a[1]+t*dy-q[1];return x*x+y*y}
 const rdp=(s,e,out)=>{let m=0,k=-1;for(let i=s+1;i<e;i++){const v=d2(p[i],p[s],p[e]);if(v>m){m=v;k=i}}if(m>eps*eps){rdp(s,k,out);out.push(p[k]);rdp(k,e,out)}}
 let far=0,best=0;for(let i=1;i<p.length;i++){const v=(p[i][0]-p[0][0])**2+(p[i][1]-p[0][1])**2;if(v>best){best=v;far=i}}
 const out=[p[0]];rdp(0,far,out);out.push(p[far]);const q=p.concat([p[0]]);const tail=[];
 (function back(s,e){let m=0,k=-1;for(let i=s+1;i<e;i++){const v=d2(q[i],q[s],q[e]);if(v>m){m=v;k=i}}if(m>eps*eps){back(s,k);tail.push(q[k]);back(k,e)}})(far,p.length)
 return out.concat(tail)
}

function mask(paths,w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const g=c.getContext('2d',{willReadFrequently:true});g.scale(w/W,h/H)
 const path=new Path2D();for(const p of paths)curve(path,p)
 g.fill(path,'evenodd')
 const a=g.getImageData(0,0,w,h).data,m=new Uint8Array(w*h)
 for(let i=0;i<w*h;i++)m[i]=a[i*4+3]>127?1:0
 return m
}

function distance(inside,w,h){
 const d=new Float32Array(w*h)
 for(let i=0;i<w*h;i++)d[i]=inside[i]?1e6:0
 const at=(x,y)=>x<0||y<0||x>=w||y>=h?0:d[y*w+x]
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(d[i])d[i]=Math.min(d[i],at(x-1,y)+1,at(x,y-1)+1,at(x-1,y-1)+1.41,at(x+1,y-1)+1.41)}
 for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;if(d[i])d[i]=Math.min(d[i],at(x+1,y)+1,at(x,y+1)+1,at(x+1,y+1)+1.41,at(x-1,y+1)+1.41)}
 return d
}

// The thickest spot of the shape, where transitions zoom in: [x, y, radius] in artwork units.
function anchorOf(paths){
 const w=160,h=190,d=distance(mask(paths,w,h),w,h)
 let best=0,spot=0;for(let i=0;i<w*h;i++)if(d[i]>best){best=d[i];spot=i}
 return [Math.round((spot%w+.5)*W/w),Math.round((Math.floor(spot/w)+.5)*H/h),Math.round(best*W/w)]
}

// The J's three bubbles as a template: [x, y, radius] relative to the biggest one.
const TRIO=[[0,0,51],[80,73,30],[13,100,24]],GAP=14

// Places the J's trio where the letter leaves the most room: the template turns in 45° steps,
// mirrors and shrinks until all three bubbles keep GAP units from the letter and the frame.
// Counters inside the letter do not count as room. Among placements of one size the trio nestles
// closest to the letter and slightly prefers higher spots, like the J's.
function bubbles(paths){
 const w=240,h=285,u=W/w,ink=mask(paths,w,h),outer=new Uint8Array(w*h),stack=[]
 const push=i=>{if(!ink[i]&&!outer[i]){outer[i]=1;stack.push(i)}}
 for(let x=0;x<w;x++){push(x);push((h-1)*w+x)}
 for(let y=0;y<h;y++){push(y*w);push(y*w+w-1)}
 while(stack.length){const i=stack.pop(),x=i%w,y=(i-x)/w;if(x)push(i-1);if(x<w-1)push(i+1);if(y)push(i-w);if(y<h-1)push(i+w)}
 const free=distance(outer,w,h)
 const room=(x,y)=>{if(x<0||y<0||x>=W||y>=H)return -1;const i=Math.floor(y/u)*w+Math.floor(x/u);return outer[i]?free[i]*u-GAP:-1}
 const turns=[]
 for(let k=0;k<8;k++)for(const flip of [1,-1]){const c=Math.cos(k*Math.PI/4),s=Math.sin(k*Math.PI/4);turns.push(TRIO.map(([x,y,r])=>[flip*x*c-y*s,flip*x*s+y*c,r]))}
 for(const scale of [1,.92,.84,.76,.68,.6,.53,.47,.42]){
  let best=null
  for(const t of turns)for(let y=0;y<H;y+=4)for(let x=0;x<W;x+=4){
   let slack=0,ok=true
   for(const [dx,dy,r] of t){const left=room(x+dx*scale,y+dy*scale)-r*scale;if(left<0){ok=false;break}slack+=left}
   if(!ok)continue
   const score=slack+.08*(y+t.reduce((s,[,dy])=>s+dy*scale,0)/3)
   if(!best||score<best[0])best=[score,t.map(([dx,dy,r])=>[x+dx*scale,y+dy*scale,r*scale])]
  }
  if(best)return {trio:best[1],scale}
 }
 return {trio:[],scale:0}
}

// Letter and trio form one composition like the J. A trio that fits a gap of the letter at 72 % of the
// J's size stays there; otherwise the letter shrinks step by step until a trio of 82 % fits beside it.
// Then both are centred and grown back to fill the frame.
function compose(paths,{inside=.72,beside=.82,shrink=[1,.94,.88,.82,.76,.7]}={}){
 for(const f of shrink){
  const shrunk=f===1?paths:paths.map(p=>p.map(([x,y])=>[240+(x-240)*f,285+(y-285)*f]))
  const {trio,scale}=bubbles(shrunk)
  if(scale<(f===1?inside:beside)&&f>shrink.at(-1))continue
  const pts=[...shrunk.flat(),...trio.flatMap(([x,y,r])=>[[x-r,y-r],[x+r,y+r]])]
  const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
  const k=Math.min(456/(x1-x0),546/(y1-y0)),cx=(x0+x1)/2,cy=(y0+y1)/2
  const at=([x,y])=>[Math.round(240+(x-cx)*k),Math.round(285+(y-cy)*k)]
  return {paths:shrunk.map(p=>p.map(at)),bubbles:trio.map(([x,y,r])=>[...at([x,y]),Math.round(r*k)])}
 }
}

// Per-letter tuning: S closes its lower counter at the default threshold.
const tuning={S:{cut:.5,soft:15}}
// Umlauts: the organic base letter sits lower, the dots become two bubbles like the J's.
const umlauts={Ä:'A',Ö:'O',Ü:'U'}

export function organic(letter,o={}){
 if(umlauts[letter]){
  const base=organic(umlauts[letter],{...o,box:[380,392],cy:330,seedLetter:letter,trio:false})
  const ring=(x,y,r)=>Array.from({length:12},(_,i)=>[Math.round(x+r*Math.cos(i*Math.PI/6)),Math.round(y+r*Math.sin(i*Math.PI/6))])
  // The two umlaut dots are already bubbles, so umlauts get no trio on top.
  const paths=[...base.paths,ring(168,64,36),ring(316,60,31)]
  return {paths,anchor:anchorOf(paths),bubbles:[]}
 }
 // box: the glyph's size before inflating; tall/wide: how far it may stretch to fill the frame.
 const {seed=7,stretch='normal',box=[380,470],cy=285,tall=1.5,wide=1.1,soft=20,warp=[[300,20],[120,5]],swell=.1,cut=.4,eps=.9}={...o,...tuning[letter]}
 const seedLetter=o.seedLetter||letter
 const c=document.createElement('canvas');c.width=W;c.height=H
 const g=c.getContext('2d',{willReadFrequently:true})
 g.font='900 400px Archivo';try{g.fontStretch=stretch}catch{}
 const m=g.measureText(letter),l=m.actualBoundingBoxLeft,r=m.actualBoundingBoxRight,a=m.actualBoundingBoxAscent,d=m.actualBoundingBoxDescent
 let zx=box[0]/(l+r),zy=box[1]/(a+d)
 zy=Math.min(zy,zx*tall);zx=Math.min(zx,zy*wide)
 g.setTransform(zx,0,0,zy,240-(r-l)*zx/2,cy+(a-d)*zy/2);g.fillText(letter,0,0);g.setTransform(1,0,0,1,0,0)
 const px=g.getImageData(0,0,W,H).data,f=new Float32Array(W*H)
 for(let i=0;i<W*H;i++)f[i]=px[i*4+3]/255
 const soft1=blur(f,soft)
 const s=[...seedLetter].reduce((h,ch)=>Math.imul(h^ch.codePointAt(0),16777619)>>>0,seed*2654435761>>>0)
 const nx=noise(s),ny=noise(s+11),ns=noise(s+23),v=new Float32Array(W*H)
 const sample=(x,y)=>{x=Math.max(0,Math.min(W-1.001,x));y=Math.max(0,Math.min(H-1.001,y));const i=Math.floor(x),j=Math.floor(y),u=x-i,t=y-j,k=j*W+i;return soft1[k]*(1-u)*(1-t)+soft1[k+1]*u*(1-t)+soft1[k+W]*(1-u)*t+soft1[k+W+1]*u*t}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  let dx=0,dy=0
  for(const [len,amp] of warp){dx+=amp*nx(x/len,y/len);dy+=amp*ny(x/len+50,y/len+50)}
  v[y*W+x]=sample(x+dx,y+dy)-(cut+swell*ns(x/170,y/170))
 }
 const loops=trace(v).filter(p=>Math.abs(area(p))>60)
 const traced=loops.map(p=>simplify(p,eps).map(([x,y])=>[Math.round(x),Math.round(y)]))
 if(o.trio===false)return {paths:traced,anchor:anchorOf(traced),bubbles:[]}
 const {paths,bubbles:trio}=compose(traced,o)
 return {paths,anchor:anchorOf(paths),bubbles:trio}
}
