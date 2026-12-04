import {exhibits,load,mockup} from './exhibits.js'
import {wall,room} from './room.js'
const $=id=>document.getElementById(id)
export function gallery(blank){
 const dialog=$('galleryRoom'),screen=$('hall'),detail=$('piece'),keys=new Set(),pad=new Map(),textures=new Map()
 const game=room(screen,textures)
 let ready,focus=-1,frameId,last,dirty=true,walking=false,drag=null,previousHash=''
 const low=matchMedia('(prefers-reduced-motion: reduce)').matches
 const reset=()=>{keys.clear();pad.clear();drag=null}
 const resize=()=>{if(dialog.open){game.size(dialog.clientWidth,dialog.clientHeight);dirty=true}}
 const active=key=>keys.has(key)||[...pad.values()].includes(key)
 function frame(now){
 if(!dialog.open)return
 const dt=Math.min(.06,(now-last)/1000);last=now
 if(focus<0){
 const forward=Number(active('w')||active('arrowup'))-Number(active('s')||active('arrowdown')),side=Number(active('d'))-Number(active('a')),turn=Number(active('arrowright'))-Number(active('arrowleft'))
 if(forward||side||turn){game.step(forward,side,turn,dt);dirty=true}
 if(dirty||walking){
 walking=!!(forward||side)
 game.draw(walking&&!low?.006*Math.sin(now/88):0)
 const id=game.hit(.5,.5)
 $('inspect').disabled=id<0
 $('inspect').textContent=id>=0?exhibits[id].title+' ansehen ↗':'Zum Rahmen drehen'
 dirty=false
 }
 }
 frameId=requestAnimationFrame(frame)
 }
 function closePiece(){
 focus=-1;detail.hidden=true;dirty=true;reset();screen.focus()
 history.replaceState(null,'','#gallery')
 }
 function inspect(i){
 if(i<0||!textures.has(i))return
 focus=i;reset()
 const item=exhibits[i]
 $('pieceTitle').textContent='0'+(i+1)+' / '+item.title
 $('photoSlot').replaceChildren(item.photo.cloneNode());$('photoSlot').firstChild.alt=item.title
 $('artSlot').replaceChildren(item.art);$('teeSlot').replaceChildren(item.tee)
 $('credit').href='https://images.unsplash.com/photo-'+item.id+'?w=800&q=80'
 detail.hidden=false;$('backRoom').focus();history.replaceState(null,'','#gallery/'+(i+1))
 }
 async function prepare(){
 textures.set(-1,wall(-1));textures.set(-2,wall(-2))
 await Promise.all(exhibits.map(load))
 for(const [i,item] of exhibits.entries()){
 if(!item.photo)throw Error('photo')
 Object.assign(item,mockup(item,blank))
 textures.set(i,wall(i,item.tee,item.title,item.settings.palette[0]))
 await new Promise(resolve=>requestAnimationFrame(()=>resolve()))
 }
 }
 async function open(index=-1){
 if(dialog.open)return
 previousHash=location.hash.startsWith('#gallery')?'':location.hash
 dialog.showModal();resize();history.replaceState(null,'','#gallery')
 $('roomStatus').hidden=false;$('roomStatus').textContent='Galerie wird aufgebaut …'
 try{await (ready??=prepare())}catch{ready=null;$('roomStatus').textContent='Galerie konnte nicht geladen werden. Bitte erneut öffnen.';return}
 if(!dialog.open)return
 $('roomStatus').hidden=true;screen.focus();last=performance.now();dirty=true;frame(last)
 if(index>=0)inspect(index)
 }
 const leave=()=>dialog.close()
 dialog.onclose=()=>{reset();cancelAnimationFrame(frameId);focus=-1;detail.hidden=true;history.replaceState(null,'',location.pathname+location.search+previousHash)}
 dialog.oncancel=e=>{if(focus>=0){e.preventDefault();closePiece()}}
 $('visit').onclick=()=>open()
 $('leave').onclick=leave
 $('inspect').onclick=()=>inspect(game.hit(.5,.5))
 $('backRoom').onclick=closePiece
 $('piecePrev').onclick=()=>inspect((focus+7)%8)
 $('pieceNext').onclick=()=>inspect((focus+1)%8)
 window.addEventListener('resize',resize)
 window.addEventListener('blur',reset)
 dialog.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase()
 if(focus>=0){
 if(k==='arrowright'||k==='arrowleft')inspect((focus+(k==='arrowright'?1:7))%8)
 return
 }
 if(!['w','s','a','d','arrowleft','arrowright','arrowup','arrowdown','e','enter'].includes(k))return
 if(k==='enter'&&e.target.tagName==='BUTTON')return
 e.preventDefault()
 if(k==='e'||k==='enter'){inspect(game.hit(.5,.5));return}
 keys.add(k)
 })
 window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
 for(const b of dialog.querySelectorAll('[data-move]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);pad.set(e.pointerId,b.dataset.move)}
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>pad.delete(e.pointerId)
 }
 screen.onpointerdown=e=>{screen.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,dist:0}}
 screen.onpointermove=e=>{
 if(drag?.id!==e.pointerId)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.dist+=Math.hypot(dx,dy)
 game.pos.a-=dx*3.7/screen.clientWidth
 game.step(1,0,0,dy/(-screen.clientHeight)*2)
 drag.x=e.clientX;drag.y=e.clientY;dirty=true
 }
 screen.onpointerup=e=>{
 if(drag?.id===e.pointerId&&drag.dist<6)inspect(game.hit(e.clientX/screen.clientWidth,e.clientY/screen.clientHeight))
 drag=null
 }
 screen.onpointercancel=()=>drag=null
 if(/^#gallery(\/[1-8])?$/.test(location.hash))open(Number(location.hash.split('/')[1]||0)-1)
}
