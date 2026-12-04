export function cropEditor(dialog,img,initial,commit){
 const c=dialog.querySelector('canvas'),g=c.getContext('2d'),pointers=new Map(),range=dialog.querySelector('input')
 const w=img.width,h=img.height,n=Math.min(w,h)
 let [x,y,size]=initial
 function paint(){
 size=Math.min(n,Math.max(n*.1,size));x=Math.max(0,Math.min(w-size,x));y=Math.max(0,Math.min(h-size,y))
 range.value=100*n/size;g.drawImage(img,x,y,size,size,0,0,c.width,c.height)
 }
 function zoom(f,u=.5,v=.5){const prev=size;size=Math.min(n,Math.max(n*.1,size*f));x+=(prev-size)*u;y+=(prev-size)*v;paint()}
 function measure(){
 const [a,b=a]=pointers.values()
 return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])]
 }
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])}
 c.onpointermove=e=>{
 if(!pointers.has(e.pointerId))return
 const [a,b,d]=measure(),r=c.getBoundingClientRect()
 pointers.set(e.pointerId,[e.clientX,e.clientY])
 const [u,v,l]=measure()
 x-=(u-a)*size/r.width;y-=(v-b)*size/r.width
 zoom(l&&d?d/l:1,(u-r.left)/r.width,(v-r.top)/r.height)
 }
 c.onlostpointercapture=c.onpointercancel=c.onpointerup=e=>pointers.delete(e.pointerId)
 c.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.002))}
 range.oninput=()=>zoom(n*100/range.value/size)
 dialog.onclose=()=>{if(dialog.returnValue==='ok')commit([(x+size/2)/w,(y+size/2)/h,size/n])}
 dialog.returnValue='';dialog.showModal();paint()
}
export function rippleUI(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 document.addEventListener('pointerdown',e=>{
 const el=document.createElement('i')
 el.style.cssText='position:fixed;pointer-events:none;z-index:9999;border-radius:50%;width:22px;height:22px;border:1px solid #8ea6ff;box-shadow:0 0 6px #768bff66;left:'+(e.clientX-11)+'px;top:'+(e.clientY-11)+'px'
 ;(e.target.closest('dialog')||document.body).append(el)
 el.animate([{transform:'scale(.1)',opacity:.85},{transform:'scale(4)',opacity:0}],{duration:540,easing:'ease-out'}).onfinish=()=>el.remove()
 },true)
}
