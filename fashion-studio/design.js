import {pattern} from './pattern.js'
import qr from './qr.js'
export function code(c,url){
 const m=qr.create(url,{errorCorrectionLevel:'M'}).modules,n=m.size;c.width=c.height=(n+8)*10;c.dataset.url=url
 let g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black'
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(m.get(i,j))g.fillRect((j+4)*10,(i+4)*10,10,10)
}
// The personal layout shapes the artwork as one big initial in the brand face instead of the J.
const glyphs=new Map(),ready=()=>document.fonts?.check?.('900 24px Archivo')
function glyph(g,letter){
 let b=glyphs.get(letter)
 if(!b){
  const t=document.createElement('canvas').getContext('2d');t.font='900 400px Archivo, sans-serif'
  const m=t.measureText(letter);b=[m.actualBoundingBoxLeft,m.actualBoundingBoxRight,m.actualBoundingBoxAscent,m.actualBoundingBoxDescent]
  if(ready())glyphs.set(letter,b)
 }
 const [l,r,a,d]=b,z=Math.min(452/(l+r),536/(a+d))
 g.save();g.font='900 '+(400*z).toFixed(2)+'px Archivo, sans-serif';g.textAlign='left';g.textBaseline='alphabetic';g.fillStyle='#000'
 g.fillText(letter,240-(r-l)*z/2,285+(a-d)*z/2);g.restore()
}
// Transitions zoom into a point well inside the shape: [x, y, radius] in artwork units.
// The J keeps its tuned stem point; a letter uses its thickest spot, found with a chamfer distance map.
const anchors=new Map()
export function anchor(s){
 const letter=s?.letter
 if(!letter)return [353,230,48]
 if(anchors.has(letter))return anchors.get(letter)
 const w=96,h=114,c=document.createElement('canvas');c.width=w;c.height=h
 const g=c.getContext('2d',{willReadFrequently:true});g.scale(w/480,h/570);glyph(g,letter)
 const a=g.getImageData(0,0,w,h).data,d=new Float32Array(w*h)
 for(let i=0;i<w*h;i++)d[i]=a[i*4+3]>127?1e6:0
 const at=(x,y)=>x<0||y<0||x>=w||y>=h?0:d[y*w+x]
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(d[i])d[i]=Math.min(d[i],at(x-1,y)+1,at(x,y-1)+1,at(x-1,y-1)+1.41,at(x+1,y-1)+1.41)}
 for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;if(d[i])d[i]=Math.min(d[i],at(x+1,y)+1,at(x,y+1)+1,at(x+1,y+1)+1.41,at(x-1,y+1)+1.41)}
 let best=0,spot=-1;for(let i=0;i<w*h;i++)if(d[i]>best){best=d[i];spot=i}
 const p=spot<0?[240,285,48]:[(spot%w+.5)*480/w,(Math.floor(spot/w)+.5)*570/h,Math.max(12,best*480/w)]
 if(ready())anchors.set(letter,p)
 return p
}
// view: an optional [x, y, width, height] window of the 480 × 570 artwork to draw into c.
export function artwork(c,s,photo,full=false,view=null){
 const [vx,vy,vw]=view||[0,0,480],g=c.getContext('2d'),k=c.width/vw
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);g.setTransform(k,0,0,k,-vx*k,-vy*k)
 const j=new Path2D('M178 107C119 9 316 -11 413 30C489 62 438 127 445 209C470 409 407 568 206 560C60 556 -36 423 58 336C99 296 163 297 187 357C226 437 296 340 268 209C258 144 223 168 178 107Z')
 for(let [x,y,d] of [[99,118,51],[179,191,30],[112,218,24]]){j.moveTo(x+d,y);j.arc(x,y,d,0,Math.PI*2)}
 g.save()
 // A letter is drawn first and everything after it lands only on its ink (source-atop), like a clip.
 if(!full){if(s.letter){glyph(g,s.letter);g.globalCompositeOperation='source-atop'}else g.clip(j)}
 let {palette,seed,style,energy,density}=s,amp=energy*.48,step=27-density*.21,phase=seed%137*.37
 g.fillStyle=palette[0];g.fillRect(0,0,480,570)
 if(photo&&(!s.profile||s.mix>0)){g.globalAlpha=s.profile?Math.min(1,s.mix/85):1;let z=Math.max(480/photo.width,570/photo.height)*(s.zoom||1),w=photo.width*z,h=photo.height*z;g.drawImage(photo,(480-w)*(s.px??s.focus/100),(570-h)*(s.py??s.focus/100),w,h);g.globalAlpha=1}
 if(s.profile){pattern(g,s,photo);g.restore();return}
 for(let i=-15;i<120;i++){
 let v=i*step;if(v>760)break
 let fn=x=>v+amp*(Math.sin(x*.019+phase+i*.14)+.45*Math.sin(x*.043-i*.19+phase))
 g.fillStyle=i%8===0?'#fff4de':palette[Math.abs(i)%3]
 g.globalAlpha=photo?1-s.mix*.01*(.13+.87*Math.pow(Math.cos(i*.19+phase),6)):1
 if(style===1){g.beginPath();g.ellipse(234+amp*Math.sin(i*.13+phase),272,Math.abs(v)+3,Math.abs(v)*1.22+5,phase*.14,0,7);g.strokeStyle=g.fillStyle;g.lineWidth=step*1.42;g.stroke()}
 else if(style===2){for(let x=-step;x<500;x+=step){g.fillStyle=palette[Math.abs(Math.floor(x/step+i+3*Math.sin(i*.28+phase+x*.013)))%3];g.fillRect(x,fn(x),step+.6,step*1.45)}}
 else {g.beginPath();for(let x=0;x<=480;x+=3)g.lineTo(x,fn(x));for(let x=480;x>=0;x-=3)g.lineTo(x,fn(x)+step*1.6);g.fill()}
 }
 g.restore()
}
// The window of the artwork that fills the front word (in artwork units); shift slides it sideways.
export function frontWindow(shift){return [(150+4.8*shift)/3,435,205,140/3]}
// Keep the top wordmark clear of the collar at larger print sizes.
export function backCenter(size){return Math.max(484-570*.15*size*.0091,158+321*size*.0091)}
let badge
// side: 0 front, 1 back, 2 inside label (personal layout only).
export function shirt(c,base,art,q,side,size,maker="",recipient="",logoShift=50,brightness=100,opts={}){
 const {layout='classic',word='JAY SPACE',band=null}=opts,g=c.getContext('2d')
 g.clearRect(0,0,768,856)
 if(side===2){inside(g,q,maker,recipient);return}
 // blank.webp holds both shirt sides (front | back, 1536 × 1024) already cut out on transparency.
 g.drawImage(base,side?768:0,76,768,856,0,0,768,856)
 if(side){
  g.save()
  g.translate(384,backCenter(size)-76);g.scale(size*.0091,size*.0091);g.translate(-240,-285)
  back(g,art,q,maker,recipient,layout);g.restore()
 }else{
  if(!badge){badge=document.createElement('canvas');badge.width=500;badge.height=92}
  const b=badge.getContext('2d');b.clearRect(0,0,500,92);b.save();b.scale(2,2)
  front(b,art,logoShift,brightness,true,word,band);b.restore()
  g.drawImage(badge,288,209,192,35)
 }
}
// band: an unclipped artwork window (see frontWindow) that fills the word instead of a slice of art.
export function front(g,art,shift,brightness,print=false,word='JAY SPACE',band=null){
 g.save()
 if(!print){g.translate(288,285);g.scale(192/250,35/46)}
 g.fillStyle='#111';g.font='900 39px Archivo, sans-serif';g.textAlign='center';g.fillText(word,125,37,249)
 g.globalCompositeOperation='source-atop'
 if(band)g.drawImage(band,0,0,250,46)
 else g.drawImage(art,(150+4.8*shift)*art.width/1440,1305*art.width/1440,615*art.width/1440,140*art.width/1440,0,0,250,46)
 // Tint only the ink, including dark details, without relying on canvas filters.
 const level=Math.max(-1,Math.min(1,(brightness-100)/60))
 if(level){
  g.fillStyle=level<0?'#000':'#fff'
  g.globalAlpha=.78*Math.abs(level)
  g.fillRect(0,0,250,46)
 }
 g.restore()
}
export function back(g,art,q,maker,recipient,layout='classic'){
 const personal=layout==='personal'
 g.save();g.drawImage(art,0,0,480,570)
 g.fillStyle='#111';g.textAlign='center'
 if(!personal){
  const cap=24*(q.width-80)/q.width
  g.font='900 100px Archivo, sans-serif'
  const m=g.measureText('JAY SPACE'),scale=cap/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)
  g.save();g.translate(240,570*.45);g.rotate(Math.PI/2);g.scale(scale,scale)
  g.fillText('JAY SPACE',0,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);g.restore()
 }
 const lines=[maker&&'MEMORIES MADE BY '+maker,recipient&&'FOR '+recipient].filter(Boolean)
 g.font='900 17px Archivo, sans-serif'
 lines.forEach((line,i)=>g.fillText(line.toUpperCase(),240,588+i*20,420))
 // In the personal layout the back belongs to the memory; brand and QR code move to the inside label.
 if(!personal){g.imageSmoothingEnabled=false;g.drawImage(q,216,579+20*lines.length,48,48)}
 g.restore()
}
// Inside neck label, 7 × 7 cm (300 × 300 units): brand, QR code and dedication in one ink, no white box.
export function label(g,url,maker,recipient,ink='#111'){
 g.save();g.fillStyle=ink;g.textAlign='center'
 g.font='900 30px Archivo, sans-serif';g.fillText('JAY SPACE',150,38,250)
 const m=qr.create(url||'https://jayspace-fashion-studio.vercel.app',{errorCorrectionLevel:'M'}).modules,n=m.size,cell=168/(n+8),x0=66+4*cell,y0=52+4*cell
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(m.get(i,j))g.fillRect(x0+j*cell,y0+i*cell,cell+.02,cell+.02)
 const lines=[maker&&'MEMORIES MADE BY '+maker,recipient&&'FOR '+recipient].filter(Boolean)
 g.font='900 15px Archivo, sans-serif'
 ;(lines.length?lines:['SCAN THE MEMORY']).forEach((line,i)=>g.fillText(line.toUpperCase(),150,250+i*20,270))
 g.restore()
}
// Preview of the label as a close-up of the inside neck: cream fabric, the collar seam, the print.
function inside(g,q,maker,recipient){
 g.save()
 g.fillStyle='#ece5d6';g.beginPath();g.roundRect(84,96,600,664,28);g.fill()
 g.strokeStyle='#d8cfbd';g.lineWidth=26;g.beginPath();g.ellipse(384,96,250,92,0,0,Math.PI);g.stroke()
 g.translate(129,268);g.scale(1.7,1.7);label(g,q.dataset.url,maker,recipient)
 g.restore()
 g.save();g.fillStyle='#9a9a9a';g.font='600 18px Archivo, sans-serif';g.textAlign='center';g.fillText('INNEN IM NACKEN · 7 × 7 CM',384,812);g.restore()
}
