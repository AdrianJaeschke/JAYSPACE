import {backCenter,artwork,anchor} from './design.js?v=38'
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v))
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
export function bounds(view,shirt=false,size=100){
 const a=view.getBoundingClientRect()
 const z=shirt?Math.min(a.width/768,a.height/856):Math.min(a.width/480,a.height/570)
 const scale=shirt?z*.0091*size:z
 const x=a.left+a.width/2,y=a.top+a.height/2+(shirt?(backCenter(size)-504)*z:0)
 return {scale,x,y,left:x-240*scale,top:y-285*scale}
}
export function bindGestures(view,get,apply){
 const held=new Map()
 function measure(){
 const [a,b=a]=held.values(),box=bounds(view)
 return {x:((a.x+b.x)/2-box.left)/box.scale,y:((a.y+b.y)/2-box.top)/box.scale,d:Math.hypot(b.x-a.x,b.y-a.y)}
 }
 function change(a,b,factor){
 const s=get();if(!s)return
 const {photo,zoom,px,py}=s
 const z=Math.max(480/photo.width,570/photo.height)*zoom
 const w=photo.width*z,h=photo.height*z,next=clamp(zoom*factor,1,6),ratio=next/zoom
 const x=b.x-(a.x+(w-480)*px)*ratio,y=b.y-(a.y+(h-570)*py)*ratio
 apply({zoom:next,px:w*ratio>480.001?clamp(-x/(w*ratio-480)):.5,py:h*ratio>570.001?clamp(-y/(h*ratio-570)):.5})
 }
 view.addEventListener('pointerdown',e=>{
 if(!get()||held.size>=2)return
 e.stopPropagation();view.setPointerCapture(e.pointerId);held.set(e.pointerId,{x:e.clientX,y:e.clientY})
 })
 view.addEventListener('pointermove',e=>{
 if(!held.has(e.pointerId))return
 const a=measure();held.set(e.pointerId,{x:e.clientX,y:e.clientY});const b=measure()
 change(a,b,a.d>2&&b.d>2?b.d/a.d:1)
 })
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(ev,e=>held.delete(e.pointerId))
 view.addEventListener('wheel',e=>{
 if(!get()||(!e.ctrlKey&&!e.metaKey))return
 e.preventDefault();const a=bounds(view),p={x:(e.clientX-a.left)/a.scale,y:(e.clientY-a.top)/a.scale}
 change(p,p,Math.exp(-e.deltaY*.009))
 },{passive:false})
 view.addEventListener('dblclick',()=>{if(get())apply({zoom:1,px:.5,py:.5})})
}
let stop
export function stopFlight(){stop?.()}
export function flight(view,photo,s){
 stopFlight()
 if(!view.getBoundingClientRect().width)return
 const sheet=document.createElement('canvas'),layer=document.createElement('canvas')
 sheet.width=960;sheet.height=1140;artwork(sheet,s,photo,true)
 const w=window.innerWidth,h=window.innerHeight,dpr=Math.min(2,window.devicePixelRatio||1,2000/Math.max(w,h))
 layer.width=Math.round(w*dpr);layer.height=Math.round(h*dpr)
 layer.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:55;touch-action:none;cursor:pointer'
 const g=layer.getContext('2d')
 if(!g)return
 // Scale the actual editor canvas. The resting frame has no transform or overlay.
 const a=bounds(view),editor=view.closest('#edit'),[ax,ay,radius]=anchor(s)
 const restore=view.style.transform,origin=view.style.transformOrigin,overflow=editor.style.overflow
 editor.style.overflow='clip'
 view.style.transformOrigin='50% 50%'
 const finish=()=>{view.style.transform=restore;view.style.transformOrigin=origin;editor.style.overflow=overflow;layer.remove();sheet.width=layer.width=1;window.removeEventListener('resize',finish);if(stop===finish)stop=null}
 stop=finish;layer.onclick=finish;window.addEventListener('resize',finish);document.body.append(layer)
 const start=performance.now()
 const draw=now=>{
 if(!layer.isConnected)return
 const t=clamp((now-start)/2550)
 const v=1-smooth((t-.34)/.62)
 const zoom=Math.pow(Math.max(1,Math.hypot(w,h)/(radius*52/48*a.scale)),v)
 // Leave the shape's anchor (the J's upper stem) early, then settle around the canvas centre on both axes.
 const pivot=1-smooth((t-.38)/.22)
 const dx=(1-zoom)*(ax-240)*a.scale*pivot,dy=(zoom-1)*(285-ay)*a.scale*pivot
 view.style.transform=t>=.96?restore:'translate('+dx+'px,'+dy+'px) scale('+zoom+')'
 layer.style.opacity=1-smooth((t-.38)/.22)
 if(t>=.6){if(t>=1)finish();else requestAnimationFrame(draw);return}
 g.setTransform(layer.width/w,0,0,layer.height/h,0,0);g.clearRect(0,0,w,h)
 g.save();g.fillStyle=s.palette[0];g.fillRect(0,0,w,h)
 const span=Math.max(w,h)*1.95
 // Six curved windows through a single print, at successive camera depths.
 for(let j=0;j<6;j++){
 const p=smooth((t-j*.036)/.59),dist=1-p
 g.save();g.translate(w/2+dist*Math.sin(j*2.5)*w*.28,h/2+dist*Math.cos(j*1.7)*h*.24)
 g.rotate(dist*(.58+.06*j));g.scale(1+dist*(2+j*.22),1+dist*(2+j*.22))
 g.beginPath()
 for(let dir=0;dir<2;dir++)for(let i=0;i<=40;i++){
 const u=dir?1-i/40:i/40,edge=(j+dir)/6
 const yy=(edge-.5)*span+Math.sin(u*7+edge*3+t*4)*span*.063
 g.lineTo((u-.5)*span,yy+(dir?2:-2))
 }
 g.closePath();g.clip()
 g.drawImage(sheet,-span/2,-span*.594,span,span*1.188)
 g.restore()
 }
 g.restore()
 requestAnimationFrame(draw)
 }
 draw(start)
}
