// Draws a cleaned AI spec (see ai-spec.js) in artwork units, 480 × 570. The spec's seed makes every
// draw of a stored design identical. The studio still steers it: the three inks replace the first three
// palette colours, Bewegung scales the amplitudes, Dichte the spacing and Fotoanteil how much photo shows.
// The photo lies under all layers; sparse layers and "reveal" let it through.
const OPS={normal:'source-over',multiply:'multiply',screen:'screen',overlay:'overlay'}
const TAU=Math.PI*2

const DRAW={
 waves(g,l,{rand,phase,ink,see,amp,dense}){
  const step=Math.max(5,(8+52*l.spacing)/dense),A=95*l.amplitude*amp,k=TAU/(420-360*l.frequency),drift=rand()*TAU
  const line=(i,u)=>i*step+A*(Math.sin(u*k+phase+i*.13)+l.drift*Math.sin(u*k*2.3-i*.09+drift)+.12*Math.sin(u/13+phase))
  g.translate(240,285);g.rotate(l.angle*Math.PI/180)
  const n=Math.ceil((400+A*2.3)/step)
  for(let i=-n;i<=n;i++){
   g.globalAlpha=see(i);g.fillStyle=ink(i);g.beginPath()
   for(let u=-420;u<=420;u+=5)g.lineTo(u,line(i,u))
   for(let u=420;u>=-420;u-=5)g.lineTo(u,line(i+1,u)+.5)
   g.fill()
  }
 },
 rings(g,l,{phase,ink,see,amp,dense}){
  const step=Math.max(6,(9+45*l.spacing)/dense),A=34*l.wobble*amp,squash=.6+.8*l.squash
  g.translate(l.x*480,l.y*570);g.lineWidth=step*.92
  for(let i=Math.ceil((745+A)/step);i>=0;i--){
   g.globalAlpha=see(i);g.strokeStyle=ink(i);g.beginPath()
   for(let j=0;j<=180;j++){const a=j*TAU/180,r=Math.max(0,i*step+A*Math.sin(l.lobes*a+phase+i*.14)*Math.min(1,i*.22));g.lineTo(Math.cos(a)*r,Math.sin(a)*r*squash)}
   g.closePath();g.stroke()
  }
 },
 dots(g,l,{rand,ink,see,dense}){
  const gap=Math.max(9,(10+50*l.spacing)/dense),r0=gap*(.1+.42*l.size),nx=Math.ceil(390/gap)+1,ny=Math.ceil(390/(gap*.866))+1
  g.translate(240,285);g.rotate(l.angle*Math.PI/180)
  for(let j=-ny;j<=ny;j++)for(let i=-nx;i<=nx;i++){
   const x=(i+(j&1)*.5+(rand()-.5)*l.jitter)*gap,y=(j+(rand()-.5)*l.jitter)*gap*.866
   const r=r0*Math.max(.15,1+l.variation*(rand()*2-1)*.85)
   g.globalAlpha=see(i+j*7);g.fillStyle=ink(i+j);g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
  }
 },
 arcs(g,l,{rand,ink,see,dense}){
  const c=Math.max(12,(16+64*l.cell)/dense),n=Math.ceil(390/c)+1
  g.translate(240,285);g.lineWidth=c*(.08+.42*l.weight);g.lineCap='butt'
  for(let j=-n;j<n;j++)for(let i=-n;i<n;i++){
   const turn=rand()<l.turns?Math.floor(rand()*2):(i+j)&1
   g.save();g.translate((i+.5)*c,(j+.5)*c);g.rotate(turn*Math.PI/2)
   g.globalAlpha=see(i*3+j);g.strokeStyle=ink(i+2*j)
   g.beginPath();g.arc(-c/2,-c/2,c/2,0,Math.PI/2);g.stroke()
   g.beginPath();g.arc(c/2,c/2,c/2,Math.PI,Math.PI*1.5);g.stroke()
   g.restore()
  }
 },
 blobs(g,l,{rand,ink,see,amp}){
  const R=28+190*l.size,spread=.15+.95*l.spread,w=l.softness*.38*Math.min(1.6,amp)
  for(let i=0;i<l.count;i++){
   const cx=240+(rand()-.5)*480*spread,cy=285+(rand()-.5)*570*spread,r=R*(.55+.7*rand()),p=[rand()*TAU,rand()*TAU,rand()*TAU]
   g.globalAlpha=see(i);g.fillStyle=ink(i);g.beginPath()
   for(let j=0;j<96;j++){const a=j*TAU/96,q=r*Math.max(.25,1+w*(Math.sin(2*a+p[0])+.6*Math.sin(3*a+p[1])+.3*Math.sin(5*a+p[2])));g.lineTo(cx+Math.cos(a)*q,cy+Math.sin(a)*q)}
   g.closePath();g.fill()
  }
 },
 rays(g,l,{phase,ink,see}){
  const n=l.count,w=TAU/n*(.15+.75*l.width),bend=r=>l.twist*r/260
  g.translate(l.x*480,l.y*570)
  for(let i=0;i<n;i++){
   const a=i*TAU/n+phase
   g.globalAlpha=see(i);g.fillStyle=ink(i);g.beginPath();g.moveTo(0,0)
   for(let r=30;r<=900;r+=30)g.lineTo(Math.cos(a-w/2+bend(r))*r,Math.sin(a-w/2+bend(r))*r)
   for(let r=900;r>=30;r-=30)g.lineTo(Math.cos(a+w/2+bend(r))*r,Math.sin(a+w/2+bend(r))*r)
   g.closePath();g.fill()
  }
 },
 strokes(g,l,{rand,ink,see,amp}){
  const L=6+80*l.length,base=l.angle*Math.PI/180
  g.lineWidth=1+10*l.weight
  for(let i=0;i<l.count;i++){
   const x=rand()*480,y=rand()*570,a=base+(rand()-.5)*Math.PI*l.spread,len=L*(.6+.8*rand()),bend=(rand()-.5)*len*.5*Math.min(1.6,amp)
   const dx=Math.cos(a)*len/2,dy=Math.sin(a)*len/2
   g.globalAlpha=see(i);g.strokeStyle=ink(i);g.beginPath();g.moveTo(x-dx,y-dy)
   g.quadraticCurveTo(x-Math.sin(a)*bend,y+Math.cos(a)*bend,x+dx,y+dy);g.stroke()
  }
 },
 photo(g,l,{photo,mix,place}){if(photo&&mix>0){g.globalAlpha=l.opacity*mix;place(g)}}
}

// place(g) draws the photo with the studio's crop; s carries palette, energy, density and mix.
export function aiPattern(g,spec,s,photo,place){
 let x=spec.seed>>>0||1
 const rand=()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}
 const inks=[...(s.palette||spec.palette).slice(0,3),...spec.palette.slice(3)]
 const amp=Math.max(.15,(s.energy??60)/60),dense=Math.max(.4,(s.density??48)/48),mix=photo?Math.max(0,Math.min(1,(s.mix??100)/100)):0
 g.save()
 g.fillStyle=inks[spec.ground]||inks[0];g.fillRect(0,0,480,570)
 if(mix>0){g.globalAlpha=mix;place(g);g.globalAlpha=1}
 for(const layer of spec.layers){
  const phase=rand()*TAU,n=layer.colors.length
  const ink=i=>inks[layer.colors[(i%n+n)%n]]||inks[0]
  const see=i=>layer.opacity*(1-layer.reveal*mix*(.15+.85*Math.pow(Math.abs(Math.sin(i*.275+phase)),6)))
  g.save();g.globalCompositeOperation=OPS[layer.blend]||'source-over';g.lineJoin='round';g.lineCap='round'
  DRAW[layer.kind]?.(g,layer,{rand,phase,ink,see,amp,dense,photo,mix,place})
  g.restore()
 }
 g.restore()
}
