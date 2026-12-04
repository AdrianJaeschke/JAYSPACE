import {pattern} from './pattern.js'
import qr from './qr.js'
export function code(c,url){
 const m=qr.create(url,{errorCorrectionLevel:'M'}).modules,n=m.size;c.width=c.height=(n+8)*10
 let g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black'
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(m.get(i,j))g.fillRect((j+4)*10,(i+4)*10,10,10)
}
export function artwork(c,s,photo){
 const g=c.getContext('2d'),k=c.width/480;g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,480,570)
 const j=new Path2D('M178 107C119 9 316 -11 413 30C489 62 438 127 445 209C470 409 407 568 206 560C60 556 -36 423 58 336C99 296 163 297 187 357C226 437 296 340 268 209C258 144 223 168 178 107Z')
 for(let [x,y,d] of [[99,118,51],[179,191,30],[112,218,24]]){j.moveTo(x+d,y);j.arc(x,y,d,0,Math.PI*2)}
 g.save();g.clip(j);let {palette,seed,style,energy,density}=s,amp=energy*.48,step=27-density*.21,phase=seed%137*.37
 g.fillStyle=palette[0];g.fillRect(0,0,480,570)
 if(photo&&(!s.profile||s.mix>0)){g.globalAlpha=s.profile?Math.min(1,s.mix/85):1;let z=Math.max(480/photo.width,570/photo.height),w=photo.width*z,h=photo.height*z;g.drawImage(photo,(480-w)*s.focus/100,(570-h)*s.focus/100,w,h);g.globalAlpha=1}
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
let silhouette
function matte(base){
 if(silhouette)return silhouette
 const c=document.createElement('canvas');c.width=1536;c.height=1024
 const g=c.getContext('2d');g.drawImage(base,0,0,c.width,c.height)
 const im=g.getImageData(0,0,c.width,c.height),d=im.data
 const queue=new Int32Array(d.length/4);let end=0
 function visit(i){
 if(i<0||i>=queue.length||!d[i*4+3])return
 const j=i*4
 if(d[j]+d[j+1]+d[j+2]>584)return
 d[j+3]=0;queue[end++]=i
 }
 for(let i=0;i<1536;i++){visit(i);visit(i+1536*1023)}
 for(let i=0;i<1024;i++){visit(i*1536);visit(i*1536+767);visit(i*1536+1535)}
 for(let k=0;k<end;k++){let i=queue[k];visit(i-1);visit(i+1);visit(i-1536);visit(i+1536)}
 for(let y=120;y<912;y++)for(const start of [0,768]){let l=start,r=start+767;const alpha=x=>(y*1536+x)*4+3;while(l<r&&!d[alpha(l)])l++;while(r>l&&!d[alpha(r)])r--;for(let x=l;x<=r;x++)d[alpha(x)]=255}
 g.putImageData(im,0,0);silhouette=c;return c
}
// Keep the top wordmark clear of the collar at larger print sizes.
export function backCenter(size){return Math.max(484-570*.15*size*.0091,158+321*size*.0091)}
export function shirt(c,base,art,q,fabric,size,maker="",recipient="",logoShift=50,brightness=100){
 let g=c.getContext('2d');g.clearRect(0,0,1536,1024);g.drawImage(matte(base),0,0)
 if(fabric){g.save();g.globalCompositeOperation=fabric===1?'screen':'multiply';g.fillStyle=fabric===1?'#898f99':'#ffcfda'
 for(let x of [0,768]){g.save();g.translate(x,0);g.fill(new Path2D('M300 95 Q385 120 460 95 L585 151 L764 426 L639 522 L659 913 L105 913 L124 523 L5 426 L181 156 Z'));g.restore()}g.restore()}
 g.save();g.globalCompositeOperation='destination-in';g.drawImage(matte(base),0,0);g.restore()
 const badge=document.createElement('canvas');badge.width=500;badge.height=92
 const b=badge.getContext('2d');b.scale(2,2);front(b,art,logoShift,brightness,true)
 g.drawImage(badge,288,285,192,35)
 g.save();g.translate(1152,backCenter(size));g.scale(size*.0091,size*.0091);g.translate(-240,-285);back(g,art,q,maker,recipient);g.restore()
}
export function front(g,art,shift,brightness,print=false){
 g.save()
 if(!print){g.translate(288,285);g.scale(192/250,35/46)}
 g.fillStyle='#111';g.font='900 39px Archivo, sans-serif';g.textAlign='center';g.fillText('JAY SPACE',125,37,249)
 g.globalCompositeOperation='source-atop'
 g.drawImage(art,(150+4.8*shift)*art.width/1440,1305*art.width/1440,615*art.width/1440,140*art.width/1440,0,0,250,46)
 // Tint only the ink, including dark details, without relying on canvas filters.
 const level=Math.max(-1,Math.min(1,(brightness-100)/60))
 if(level){
  g.fillStyle=level<0?'#000':'#fff'
  g.globalAlpha=.78*Math.abs(level)
  g.fillRect(0,0,250,46)
 }
 g.restore()
}
export function back(g,art,q,maker,recipient){
 g.save();g.drawImage(art,0,0,480,570)
 g.fillStyle='#111';g.textAlign='center'
 const cap=24*(q.width-80)/q.width
 g.font='900 100px Archivo, sans-serif'
 const m=g.measureText('JAY SPACE'),scale=cap/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)
 g.save();g.translate(240,570*.45);g.rotate(Math.PI/2);g.scale(scale,scale)
 g.fillText('JAY SPACE',0,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);g.restore()
 const lines=[maker&&'MADE BY '+maker,recipient&&'FOR '+recipient].filter(Boolean)
 g.font='900 17px Archivo, sans-serif'
 lines.forEach((line,i)=>g.fillText(line.toUpperCase(),240,588+i*20,420))
 g.imageSmoothingEnabled=false
 g.drawImage(q,216,579+20*lines.length,48,48)
 g.restore()
}
