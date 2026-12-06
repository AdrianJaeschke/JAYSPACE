import {artwork,shirt,code} from './design.js?v=38'
import {ORIGIN} from './config.js'
const entries=[
 ['1502680390469-be75c86b636f','Sog','#1136dd','#68f6d1','#ff583a',.54,.48],
 ['1470229722913-7c0e2dbbafd3','Zugabe','#f75120','#431527','#ffcd60',.49,.5],
 ['1470770841072-f978cf4d019e','Am See','#102d26','#b3c476','#e98a4d',.75,.48],
 ['1519608487953-e999c86e7455','Nachtschicht','#3416b8','#ff4b9b','#80bfff',.48,.42],
 ['1500530855697-b586d89ba3ee','Unterwegs','#ba4125','#481924','#f2cd82',.5,.76],
 ['1492684223066-81342ee5ff30','Konfetti','#cc3078','#112077','#dbed4c',.46,.52],
 ['1507525428034-b723cf961d3e','Letztes Licht','#f76431','#132c63','#80d9cf',.24,.55],
 ['1519671482749-fd09be7ccebf','Auf uns','#511526','#dbdf53','#bc2768',.5,.46]
]
export const exhibits=entries.map(([id,title,a,b,c,x,y],i)=>({
 id,title,settings:{palette:[a,b,c],style:[0,1,2,3,0,2,1,3][i],profile:[(i*47)%180,36+i*6,74,2],seed:9387+28393*i,energy:38+6*i,density:22+i*7,mix:98,focus:50,px:x,py:y,zoom:1},x,y
}))
export function load(item){
 if(!item.pending)item.pending=(async()=>{
 const photo=new Image();photo.src='/photos/'+item.id.split('-')[0]+'.jpg'
 await photo.decode();item.photo=photo;return item
 })().catch(()=>{item.pending=null;return item})
 return item.pending
}
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
export function printSample(c,item){
 const im=item.photo
 artwork(c,item.settings,im)
 if(!im)return
 // Photo windows follow the print's existing silhouette.
 const g=c.getContext('2d'),k=c.width/480
 g.save();g.setTransform(k,0,0,k,0,0);g.globalCompositeOperation='source-atop'
 const windowAt=(path,x,y,w,h,px,py)=>{
 g.save();g.clip(new Path2D(path))
 const z=Math.max(w/im.width,h/im.height)
 g.drawImage(im,x+(w-im.width*z)*px,y+(h-im.height*z)*py,im.width*z,im.height*z);g.restore()
 }
 windowAt('M20 399 Q86 320 211 386 T456 323 L446 445 Q368 412 231 466 T20 480Z',16,299,445,218,item.x,item.y)
 windowAt('M241 113 C319 174 398 38 474 106 L462 204 C380 144 310 247 241 207Z',238,65,240,180,item.x,item.y)
 windowAt('M35 55H152V172H35Z',35,55,117,117,item.x,item.y)
 g.restore()
}
export function mockup(item,blank){
 const art=canvas(1440,1710),q=canvas(1,1),tee=canvas(768,856)
 printSample(art,item)
 code(q,ORIGIN+'/#gallery/'+(exhibits.indexOf(item)+1))
 shirt(tee,blank,art,q,1,97,'','')
 const reduced=canvas(480,570);reduced.getContext('2d').drawImage(art,0,0,480,570)
 art.width=1
 return {art:reduced,tee}
}
