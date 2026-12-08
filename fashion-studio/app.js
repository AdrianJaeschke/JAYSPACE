import {exhibits,load,printSample} from './exhibits.js'
import {gallery} from './gallery.js'
import {bounds,bindGestures,flight,stopFlight} from './motion.js?v=37'
import {archive,setupVault} from './vault.js'
import {pattern} from './pattern.js'
import {suggest,crop} from './moments.js?v=20'
import {analyse} from './vision.js'
import {decodePhoto,preparePhoto} from './photo.js?v=5';
import {ORIGIN} from './config.js'
import {drawIcon,cleanIcons} from './icons.js?v=2'
// three.js (~700 KB) only drives the playback, so it loads on demand instead of before the studio.
let T=null,threeReady=null
const $=id=>document.getElementById(id),base=$('still'),edit=$('edit'),go=$('go'),mix=$('mix');
let photoURL,pic=null,run=false,t=0,low=matchMedia('(prefers-reduced-motion: reduce)').matches,r,scene,cam,path,tex=[],planes=[],colors=['#173cf4','#ffac0b','#f01379'],dirty=true;

import {png300,saveTrip,loadTrip} from './print.js'
import {cropEditor,rippleUI} from './extras.js'
import {front,back,artwork,shirt,code,anchor,frontWindow,label,letterKey} from './design.js?v=37'
const blank=new Image();blank.src='./blank.webp';await Promise.all([blank.decode().catch(e=>console.warn('Shirt-Bild nicht geladen',e)),document.fonts.load('900 24px Archivo').catch(()=>[])])
const canvas=()=>document.createElement('canvas'),art=canvas(),q=canvas(),view=$('view'),player=document.createElement('audio')
art.width=1440;art.height=1710
let accent='',page=0,side=1,fabric=0,style=0,seed=1833,mediaSeed=1833,remixes=0,photo=null,audio=false,scan=false,busy=false,link='';
const inks=[...$('inks').querySelectorAll('input')],defaults=colors.slice()
const hash=str=>[...str].reduce((a,b)=>(Math.imul(a^b.codePointAt(0),16777619)>>>0),2166136261)
let reading=null,profile=null,editions=[],position=0
// Front and back each have a layout. A personal front carries a chosen word instead of the wordmark;
// a personal back takes the recipient's initial, and brand plus QR code move to the inside label.
// Classic keeps the J and the JAY SPACE wordmarks on that side.
let layout={front:'personal',back:'personal'},letterOverride='',artShape={letter:''}
// Profiler: abstract choices about the person come first (see the profiler below).
let persona=null,iconSet=null,pStep=0,season=''
const firstLetter=name=>{const c=[...(name||'').trim()][0];return c?c.toLocaleUpperCase('de'):''}
// The letter field wins; left empty, the initial comes from the recipient, then the maker, else the J.
const autoLetter=()=>letterKey(firstLetter($('recipient').value)||firstLetter($('maker').value))
function initial(){return letterOverride?letterKey(letterOverride):$('letter').value?letterKey($('letter').value):autoLetter()}
function frontWord(){return ($('word').value.trim()||$('recipient').value.trim()||'MEMORIES').toLocaleUpperCase('de')}
function clearReading(){reading=null;profile=null;editions=[];position=remixes=0}
function setMood(i){
 const [power,size]=[[16,18],[38,31],[72,56],[88,71],[26,46],[48,35]][i]
 profile[3]=i
 $('energy').value=Math.round(power*.78+profile[2]*.22)
 $('density').value=Math.round(size*.65+profile[1]*.35)
}
function interpret(){
 clearReading()
 reading=analyse(photo,canvas())
 accent=reading.saturation<.16?(reading.light>48?'#243bff':'#ff7339'):''
 profile=[reading.direction,reading.detail,reading.contrast,reading.mood]
 mediaSeed=reading.seed;colors=reading.palette.slice();style=reading.style
 setMood(reading.mood)
}
let placement={zoom:1.12,px:.5,py:.5}
function capture(){return {placement:{...placement},style,remixes,profile:profile?.slice(),colors:colors.slice(),values:['energy','density','mix','focus'].map(k=>$(k).value)}}
function restore(i){
 if(i<0||i>=editions.length)return
 editions[position]=capture();position=i
 let v=editions[i];placement={...v.placement};style=v.style;remixes=v.remixes;colors=v.colors.slice();profile=v.profile?.slice()
 ;['energy','density','mix','focus'].forEach((k,j)=>$(k).value=v.values[j]);render()
}
$('undo').onclick=()=>restore(position-1)
$('redo').onclick=()=>restore(position+1)
function settings(){return {...placement,profile,seed,style,palette:colors,energy:+$('energy').value,density:+$('density').value,mix:+mix.value,focus:+$('focus').value,letter:layout.back==='personal'&&!persona?initial():'',shape:persona?.shape}}
function mark(id,n){$(id).querySelectorAll('button').forEach((b,i)=>{b.classList.toggle('on',i===n);b.setAttribute('aria-pressed',i===n)})}
function buttons(id,fn){$(id).querySelectorAll('button').forEach((b,i)=>b.onclick=()=>fn(i))}
function show(n){stopFlight();const fly=page===0&&n===1&&photo&&!low;bounce?.cancel();if(busy&&n)return;if(n===2&&page!==2)side=1;page=n;edit.dataset.page=n;document.querySelectorAll('.page').forEach((v,i)=>v.hidden=i!==n);$('prev').hidden=!n;$('next').textContent=['Weiter →','Weiter →','Checkout →'][n];mark('steps',n);edit.scrollTop=0;render();if(fly)flight(view,photo,settings())}
buttons('steps',n=>{if(!busy&&(photo||!n))show(n)})
const moments=[...document.querySelectorAll('.moment')]
let points=[],selected=0
function captions(){return moments.map(el=>el.querySelector('input').value.trim())}
function selectPoint(i){
 selected=i
 moments.forEach((row,k)=>{
 const button=row.querySelector('button')
 button.setAttribute('aria-pressed',k===i)
 const a=row.querySelector('canvas').getContext('2d')
 a.drawImage(photo,...crop(photo,points[k],k),0,0,100,100)
 })
}
moments.forEach((row,i)=>{
 row.querySelector('button').onclick=()=>{
 selectPoint(i)
 cropEditor($('cropDialog'),photo,crop(photo,points[i],i),p=>{points[i]=p;selectPoint(i)})
 }
 row.querySelector('input').onfocus=()=>selectPoint(i)
})
view.onclick=e=>{
 if(!photo||page!==0)return
 const box=view.getBoundingClientRect(),scale=Math.max(box.width/photo.width,box.height/photo.height)
 const x=.5+(e.clientX-box.left-box.width/2)/(scale*photo.width),y=.5+(e.clientY-box.top-box.height/2)/(scale*photo.height)
 if(x>=0&&x<=1&&y>=0&&y<=1){points[selected]=[x,y];selectPoint(selected)}
}
const looks=[
 ['#1338de','#ffad12','#ec1465'],['#181819','#ecf1be','#66834b'],
 ['#421133','#ff5722','#ffaddc'],['#074344','#75e1d4','#134ee8'],
 ['#201648','#b087ff','#ff624c'],['#191b1b','#f6c819','#f7e7bf'],
 ['#710d2c','#fb663c','#671daa'],['#031952','#61bdf6','#fc446e']
]
let look=0,previous=0,bounce
function available(){return !$('galleryRoom').open&&!edit.hidden&&page===0&&!photo&&!audio&&!scan&&!busy&&!document.hidden}
function sample(index){
 const palette=looks[index]
 colors=palette.slice();style=[0,2,1,3,0,1,3,2][index]
 mediaSeed=9387+index*28393;profile=[(index*47)%180,30+index*8,82,2]
 $('energy').value=40+index*7;$('density').value=24+index*8
}
function cycle(now){
 if(!available()||low||persona){previous=now;return}
 if(now-previous<2800)return
 previous=now;look=(look+1)%looks.length;sample(look);render()
 bounce=view.animate?.([
 {transform:'translateY(5%) scale(.8,1.08) rotate(-4deg)'},
 {transform:'translateY(-4%) scale(1.04,.96) rotate(2deg)',offset:.38},
 {transform:'translateY(1%) scale(.98,1.025) rotate(-1deg)',offset:.68},
 {transform:'none'}],{duration:695,easing:'cubic-bezier(.2,.66,.31,1)'})
}
function revealPhoto(image){
 if(low||!view.getBoundingClientRect().width)return
 bounce?.cancel()
 const rect=view.getBoundingClientRect(),w=window.innerWidth,h=window.innerHeight
 const overlay=canvas(),ratio=Math.min(1.6,1800/Math.max(w,h))
 overlay.width=Math.round(w*ratio);overlay.height=Math.round(h*ratio)
 overlay.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:50;background:#f9f8f4;cursor:pointer'
 const g=overlay.getContext('2d')
 if(!g)return
 const mask=canvas(),s=settings();mask.width=960;mask.height=1140
 artwork(mask,s,null)
 const {scale}=bounds(view),[ax,ay,radius]=anchor(s)
 const cx=rect.left+rect.width/2+(ax-240)*scale,cy=rect.top+rect.height/2+(ay-285)*scale
 const cover=Math.max(w/image.width,h/image.height),iw=image.width*cover,ih=image.height*cover
 const finish=()=>overlay.remove()
 overlay.onclick=finish;document.body.append(overlay)
 const start=performance.now()
 function frame(now){
 if(!overlay.isConnected)return
 const ms=Math.max(0,now-start),t=Math.min(1,ms/1120)
 if(ms>1900){finish();return}
 const u=t*t*(3-2*t),z=scale*Math.pow(Math.max(2,Math.hypot(w,h)/(radius*54/48*scale)),u)
 g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,w,h)
 g.globalCompositeOperation='source-over'
 g.drawImage(image,(w-iw)/2,(h-ih)/2,iw,ih)
 g.globalCompositeOperation='destination-in'
 g.drawImage(mask,cx+(w/2-cx)*u-ax*z,cy+(h/2-cy)*u-ay*z,480*z,570*z)
 overlay.style.opacity=Math.min(1,(1900-ms)/330)
 requestAnimationFrame(frame)
 }
 frame(start)
}

// Profiler, step by step, in abstract choices. The character becomes the print's shape instead of the
// J; movement, density and colours set the pattern inside it. The photo adds its colours later.
const pSteps=[...document.querySelectorAll('#profiler .pStep')]
const SHAPES=['flame','waves','bolt','blob','burst','spiral','peaks','heart','eye','moon','sun','leaf'].map(k=>({k,v:0,r:0,f:0}))
const MOVES=[['fließend',0],['kreisend',1],['kantig',2],['pulsierend',3]]
const DENSITIES=[['weit',18],['offen',38],['dicht',62],['voll',86]]
const PALETTES=[['#f3e9d2','#2145ff','#ff5d1f'],['#111111','#f6c819','#f7e7bf'],['#fff3e8','#2f9e5b','#ff6f91'],['#eef4ff','#1d3557','#6fa8ff'],
 ['#f3e2c7','#b5401b','#3d2b1f'],['#201648','#b087ff','#ff624c'],['#031952','#61bdf6','#fc446e'],['#f7f7f2','#111111','#e63946']]
const pTitles=[null,['Welches Zeichen ist {name}?','Welches Zeichen passt?'],['Wie bewegt sich {name}?','Wie bewegt sie sich?'],['Wie dicht ist die Welt von {name}?','Wie dicht ist ihre Welt?'],['Welche Farben hat {name}?','Welche Farben passen?'],['Das ist {name}','Das ist dein Zeichen']]
let pick={shape:0,move:0,density:1,colors:0}
function preview(c,o){
 const s={letter:'',palette:PALETTES[o.colors],seed:1833,style:MOVES[o.move][1],energy:+$('pEnergy').value,density:DENSITIES[o.density][1],mix:0,focus:50,shape:SHAPES[o.shape]}
 artwork(c,s,null)
}
function choice(id,items,draw,key){
 $(id).replaceChildren(...items.map((it,i)=>{const b=document.createElement('button');b.type='button';const c=canvas();c.width=160;c.height=id==='pShapes'?160:190;b.append(c);if(typeof it[0]==='string'){const t=document.createElement('span');t.textContent=it[0];b.append(t)}
  draw(c,i);b.onclick=()=>{pick[key]=i;paintChoices()};return b}))
}
function paintChoices(){
 const mark=(id,n)=>[...$(id).children].forEach((b,i)=>b.classList.toggle('on',i===n))
 mark('pShapes',pick.shape);mark('pMoves',pick.move);mark('pDensity',pick.density);mark('pColors',pick.colors)
 const f=$('pFinal').firstChild;if(f)preview(f,pick)
}
function buildChoices(){
 choice('pShapes',SHAPES,(c,i)=>{const g=c.getContext('2d');drawIcon(g,SHAPES[i],80,80,130,'#f9f8f4','#ff7a3d',1.4)},'shape')
 choice('pMoves',MOVES,(c,i)=>preview(c,{...pick,move:i}),'move')
 choice('pDensity',DENSITIES,(c,i)=>preview(c,{...pick,density:i}),'density')
 choice('pColors',PALETTES.map(p=>[null,p]),(c,i)=>preview(c,{...pick,colors:i}),'colors')
 paintChoices()
}
function answers(){return {name:$('pName').value.trim(),shape:SHAPES[pick.shape],style:MOVES[pick.move][1],energy:+$('pEnergy').value,density:DENSITIES[pick.density][1],palette:PALETTES[pick.colors].slice()}}
function profilerStep(n){
 pStep=Math.max(0,Math.min(pSteps.length-1,n))
 pSteps.forEach((s,i)=>s.hidden=i!==pStep)
 const name=$('pName').value.trim(),t=pTitles[pStep],last=pStep===pSteps.length-1
 if(t)pSteps[pStep].querySelector('h2').textContent=name?t[0].replace('{name}',name):t[1]
 if(pStep>1&&pStep<5)buildChoices()
 if(last){const c=canvas();c.width=480;c.height=570;$('pFinal').replaceChildren(c);preview(c,pick)}
 $('pBack').hidden=pStep===0;$('pNext').hidden=last;$('pPhoto').hidden=$('pLater').hidden=!last
 $('pPhoto').textContent=photo?'Zurück zum Shirt':'Foto wählen';$('pLater').hidden=!last||!!photo
 $('profiler').classList.toggle('done',last);$('profiler').scrollTop=0
}
function openProfiler(){if(!$('profiler').open){$('profiler').showModal();buildChoices();profilerStep(0)}}
// Photo colours join the chosen ones: ground and main ink stay, the accent comes from the photo.
function blend(){if(persona)colors=photo&&reading?[persona.palette[0],persona.palette[1],reading.palette.find(c=>!persona.palette.includes(c))||persona.palette[2]]:persona.palette.slice()}
function applyPersona(){if(!persona)return;style=persona.style;$('energy').value=persona.energy;$('density').value=persona.density;blend()}
function finishProfiler(){
 persona=answers();if(persona.name)$('recipient').value=persona.name
 applyPersona();$('profiler').close();render()
}
$('pForm').onsubmit=e=>{e.preventDefault();profilerStep(pStep+1)}
$('pNext').onclick=()=>profilerStep(pStep+1)
$('pBack').onclick=()=>profilerStep(pStep-1)
$('pSkip').onclick=()=>$('profiler').close()
$('pLater').onclick=finishProfiler
$('pPhoto').onclick=()=>{const first=!photo;finishProfiler();if(first)$('file').click()}
$('profileEdit').onclick=$('iconsEdit').onclick=openProfiler
$('pEnergy').addEventListener('input',()=>{if(pStep===2)buildChoices()})
function reset(){
 $('brightness').value=100; $('logoShift').value=50
 $('maker').value=$('recipient').value=$('word').value=$('letter').value=''
 if(busy)return
 clean();mediaSeed=1833;style=0;colors=defaults.slice();applyPersona()
 if(persona?.name)$('recipient').value=persona.name
 $('media').textContent='Freies Muster'
 $('energy').value=60;$('density').value=48;setMessage();render()
}
const ranges=[...document.querySelectorAll('.wordRange input')]
function tint(input){
 const fraction=(input.valueAsNumber-Number(input.min||0))/(Number(input.max||100)-Number(input.min||0))
 input.parentElement.style.setProperty('--level',fraction*100+'%')
 input.parentElement.title=Math.round(fraction*100)+' %'
}
function render(){
 const personal=layout.back==='personal'
 if(!personal&&side===2)side=1
 $('lightRow').hidden=$('logoRow').hidden=side!==0
 $('sizeRow').hidden=side!==1
 $('wordRow').hidden=side!==0||layout.front!=='personal';$('labelNote').hidden=side!==2
 $('letterRow').hidden=$('letterHint').hidden=!personal||!!persona;$('letter').placeholder=autoLetter()||'J'
 $('profileEdit').hidden=false;$('profileEdit').textContent=persona?'Profil ✎':'Profiler'
 $('iconsEdit').hidden=!persona;$('iconsEdit').textContent='Zeichen und Muster ändern'
 $('word').placeholder=($('recipient').value.trim()||'MEMORIES').toLocaleUpperCase('de')
 mark('frontLayout',layout.front==='personal'?0:1);mark('backLayout',personal?0:1)
 $('frontLayout').classList.toggle('here',side===0);$('backLayout').classList.toggle('here',side!==0)
 ;[...$('steps').children].forEach((el,i)=>el.disabled=i!==0&&!photo)
 ranges.forEach(tint)

 edit.classList.toggle('loaded',!!photo)
 $('next').hidden=!photo&&page===0
 $('accent').hidden=!accent||colors.includes(accent);$('accent').style.color=accent
 $('left').hidden=$('right').hidden=!page
 $('moments').hidden=!photo;view.style.cursor=page===0&&photo?'crosshair':'default'
 if(page===0&&photo)selectPoint(selected)

 $('undo').disabled=position===0;$('redo').disabled=position+1>=editions.length
 
 $('mixrow').hidden=$('focusrow').hidden=!photo
 mark('styles',style);mark('fabric',fabric);inks.forEach((v,i)=>v.value=colors[i])
 seed=(mediaSeed^hash('')^remixes)>>>0
 $('pick').textContent=photo?'Foto wechseln':'Foto wählen'
 if(page===0&&photo){view.style.aspectRatio=photo.width+'/'+photo.height;view.width=photo.width;view.height=photo.height;view.getContext('2d').drawImage(photo,0,0);return}
 view.style.aspectRatio="";drawDesign(false)
 if(page===2){drawShirt();return}
 view.width=960;view.height=1140
 view.getContext('2d').clearRect(0,0,960,1140);view.getContext('2d').drawImage(art,0,0,960,1140)
}
const band=canvas();band.width=500;band.height=114
function drawShirt(){
 if(page!==2)return
 if(view.width!==768)view.width=768
 if(view.height!==856)view.height=856
 // The front word is filled with an unclipped window of the artwork, so it works with any back shape.
 if(side===0)artwork(band,settings(),photo,true,frontWindow(+$('logoShift').value))
 shirt(view,blank,art,q,side,+$('scale').value,$('maker').value,$('recipient').value,+$('logoShift').value,+$('brightness').value,{backLayout:layout.back,word:layout.front==='personal'?frontWord():'JAY SPACE',band})
}
$('brightness').oninput=$('logoShift').oninput=()=>{
 tint($('brightness'))
 tint($('logoShift'))
 if(page!==2||side!==0)return
 drawShirt()
}
function drawDesign(publicMode){
 const s=settings();
 if(!photo&&!scan&&!publicMode&&page===0&&!persona){printSample(art,exhibits[look]);artShape={letter:''}}
 else {artwork(art,s,publicMode?null:photo);artShape={letter:s.letter}}
 let token=[seed,Math.min(style,3),s.energy,s.density,...colors.map(x=>x.slice(1))].join('.')
 if(profile)token+='.'+profile.map(n=>n.toString(16).padStart(2,'0')).join('')
 link=ORIGIN+'/#j='+token;code(q,link)
 pic=publicMode?null:photo
 base.dataset.key='';dirty=true;for(let x of tex)x.needsUpdate=true
}
function setMessage(msg=''){$('note').textContent=msg}
const journey=document.querySelector('main')
let transition
function portal(el,reverse=false,intro=false){
 const a=view.getBoundingClientRect()
 if(low||!a.width||!a.height||!el.animate)return false
 const {scale,x,y}=bounds(view,page===2,+$('scale').value)
 const m=canvas();m.width=960;m.height=1140;m.getContext('2d').drawImage(art,0,0,960,1140)
 const [ax,ay,radius]=anchor(artShape)
 const frame=(k,offset)=>({offset,maskSize:'100% 100%, '+480*k+'px '+570*k+'px',maskPosition:'0 0, '+(x+(ax-240)*scale-ax*k)+'px '+(y+(ay-285)*scale-ay*k)+'px'})
 const end=Math.hypot(innerWidth,innerHeight)/radius
 el.style.maskImage='linear-gradient(black,black),url('+m.toDataURL()+')'
 el.style.maskComposite='exclude';el.style.maskRepeat='no-repeat'
 const frames=intro?[frame(0,0),{...frame(scale,.74),opacity:1},{...frame(scale,1),opacity:0}]:[frame(scale,0),frame(scale,.12),frame(scale*2,.42),frame(end,1)]
 
 const anim=el.animate(frames,{duration:intro?1350:850,delay:intro?200:0,fill:'both',direction:reverse?'reverse':'normal',easing:'ease-in-out'})
 transition=anim
 const cleanup=()=>{el.style.maskImage='';el.style.maskComposite='';el.style.maskRepeat='';transition=null}
 anim.onfinish=()=>{
 if(intro)el.remove()
 else if(reverse)journey.hidden=true
 else edit.hidden=true
 anim.cancel();cleanup()
 }
 anim.oncancel=()=>{if(transition===anim)cleanup()}
 return true
}
function openStudio(){
 if(busy)return
 transition?.cancel?.()
 const returning=started&&!scan&&page===2
 play(false);player.pause();scan=false;edit.hidden=false;show(page)
 if(!returning||!portal(edit,true))journey.hidden=true
}
let loading3d=false
async function test(publicMode){
 if(busy||loading3d)return
 if(!T){loading3d=true;setMessage('Animation wird geladen …');await loadThree();setMessage();loading3d=false}
 transition?.cancel?.();$('splash')?.remove()
 if(page===2&&side!==1){side=1;render()}
 scan=publicMode;drawDesign(scan);journey.hidden=false;startGraphics();player.pause()
 if(audio)player.currentTime=0
 t=0;elapsed=0;update();play(true)
 if(!portal(edit))edit.hidden=true
}
$('studio').onclick=()=>{
 history.replaceState(null,'',location.pathname)
 scan=false;play(false);journey.hidden=true;edit.hidden=false;show(0);align()
 $('file').value='';$('file').click()
}
$('preview').onclick=()=>test(false);$('prev').onclick=()=>show(page-1);$('next').onclick=()=>page<2?show(page+1):checkout()
buttons('fabric',i=>{fabric=i;render()});buttons('styles',i=>{style=i;render()})
// Changing a side's layout turns the shirt to that side.
for(const [id,key,to] of [['frontLayout','front',0],['backLayout','back',1]])buttons(id,i=>{const v=i?'classic':'personal';if(layout[key]!==v){layout[key]=v;side=to}render()})
$('letter').oninput=e=>{e.target.value=[...e.target.value.replace(/[^\p{L}\p{M}]/gu,'')].slice(-1).join('').toLocaleUpperCase('de');render()}
$('word').oninput=e=>{e.target.value=e.target.value.replace(/[^\p{L}\p{M}\p{N} .’'&-]/gu,'');drawShirt()}
for(const id of ['energy','density','mix','scale'])$(id).oninput=render
$('focus').oninput=()=>{placement.px=placement.py=+$('focus').value/100;render()}
let redraw=0
bindGestures(view,()=>page===1&&photo?{photo,...placement}:null,p=>{
 placement=p
 if(!redraw)redraw=requestAnimationFrame(()=>{
 redraw=0;if(page!==1)return
 artwork(art,settings(),photo)
 const g=view.getContext('2d');g.clearRect(0,0,960,1140);g.drawImage(art,0,0,960,1140)
 })
})
inks.forEach((v,i)=>v.oninput=()=>{colors[i]=v.value;render()})
$('remix').onclick=()=>{
 editions[position]=capture();editions.length=position+1
 remixes=crypto.getRandomValues(new Uint32Array(1))[0]
 style=(style+1+remixes%3)%4
 if(!profile)profile=[remixes%180,45,64,2]
 editions.push(capture());position++;render()
}
function clean(){placement={zoom:1.12,px:.5,py:.5};clearReading();points=[];selected=0;letterOverride='';for(const row of moments){row.querySelector('input').value='';row.querySelector('canvas').getContext('2d').clearRect(0,0,100,100)}
 player.pause();player.removeAttribute('src');player.load();player.hidden=true;audio=false;photo=null;if(photoURL)URL.revokeObjectURL(photoURL);photoURL=null;remixes=0
}
$('reset').onclick=reset
for(const id of ['file']){
 const input=$(id)
 input.onchange=async()=>{
 const file=input.files?.[0]
 if(!file)return
 try{await acceptFile(id==='sound'?'sound':'file',file)}finally{input.value=''}
 }
}
edit.ondragover=e=>e.preventDefault()
edit.ondrop=e=>{e.preventDefault();let f=e.dataTransfer.files[0];acceptFile(f?.type.startsWith('audio/')?'sound':'file',f)}
document.addEventListener('paste',e=>{let f=e.clipboardData?.files[0];if(!edit.hidden&&f?.type.startsWith('image/')){e.preventDefault();acceptFile('file',f)}})
async function acceptFile(id,f){
 if(!f||busy||id!=='file')return
 if(f.size>30000000)return setMessage('Bitte eine Datei bis 30 MB wählen.')
 busy=true;let phase='Lesen'
 for(let k of ['next','file'])$(k).disabled=true
 setMessage('Wird geladen …')
 try{
 if(id==='file'){
 if(!f.size)throw Error('empty')
 phase='Bildformat'
 const image=await decodePhoto(f)
 phase='Bildgröße'
 const data=preparePhoto(image,canvas())
 if(page===0&&!photo)try{revealPhoto(data.photo)}catch(e){console.warn(e)}
 phase='Vorschau'
 clean();mix.value=100;photo=data.photo;points=[[.5,.22],[.5,.5],[.5,.78]];photoURL=null;mediaSeed=hash(data.list.join());colors=data.palette;$('focus').value=50
 try{points=suggest(photo,canvas());interpret()}catch(e){clearReading();console.warn('Bildanalyse nicht verfügbar',e)}
 applyPersona()
 }
 $('media').textContent=id==='file'?'Foto geladen · '+photo.width+' × '+photo.height:f.name;setMessage();show(0);loadThree()
 }catch(err){
 console.error(err)
 setMessage(id==='file'?phase+' · '+(err.name==='NotReadableError'?'Lade das Bild zuerst auf dein Gerät.':'Bitte JPEG oder PNG versuchen.'):'Bitte WAV oder MP3 versuchen.')
 }finally{busy=false;for(let k of ['next','file'])$(k).disabled=false}
}
function move(dir){
 if(!page)return
 // Once the profiler has made icons, the arrows reach them as a fifth style.
 if(page===1)style=(Math.min(style,3)+dir+4)%4
 else{const sides=layout.back==='personal'?3:2;side=(side+dir+sides)%sides}
 render()
 if(!low)view.animate?.([{opacity:.45,transform:'translateX('+dir*32+'px)'},{opacity:1,transform:'none'}],{duration:310})
}
$('left').onclick=()=>move(-1);$('right').onclick=()=>move(1)
let down
$('stage').addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]})
$('stage').addEventListener('pointerup',e=>{if(page===1||!down)return;let dx=e.clientX-down[0];if(Math.abs(dx)>32&&Math.abs(dx)>Math.abs(e.clientY-down[1]))move(dx<0?1:-1);down=null})
$('accent').onclick=()=>{colors[2]=accent;render()}
for(const key of ['maker','recipient'])$(key).oninput=e=>{e.target.value=e.target.value.replace(/[^\p{L}\p{M}’'-]/gu,'')}
let savedKey='',savedLink=''
function checkout(){
 $('downloads').hidden=true;$('save').hidden=false
 $('info').textContent='Foto, Texte und Einstellungen werden verschlüsselt gespeichert. Alle mit dem QR-Code oder Link können deine Erinnerung ansehen.'
 $('checkout').showModal()
}
$('closeOrder').onclick=()=>$('checkout').close()
$('save').onclick=async()=>{
 const btn=$('save');btn.disabled=true
 try{
 $('info').textContent='Druckdaten werden vorbereitet …'
 const state={...settings(),points,lines:captions(),maker:$('maker').value,recipient:$('recipient').value,scale:+$('scale').value,shift:+$('logoShift').value,brightness:+$('brightness').value,frontLayout:layout.front,backLayout:layout.back,word:frontWord()}
 const personal=layout.back==='personal'
 const key=JSON.stringify(state)
 if(key!==savedKey||photo!==savedPhoto){
 let image
 for(const quality of [.9,.73,.56,.4]){
 image=photo.toDataURL('image/jpeg',quality)
 if(image.length<2500000)break
 }
 savedLink=await saveTrip({...state,image});savedKey=key;savedPhoto=photo
 }
 let indexed=true
 try{await archive(new URL(savedLink).hash,state,art)}catch{indexed=false}
 code(q,savedLink);drawShirt()
 const high=canvas();high.width=3840;high.height=4560;artwork(high,state,photo)
 for(const isBack of [false,true]){
 const c=canvas(),a=$(isBack?'backFile':'frontFile')
 const width=isBack?state.scale*.3:12,k=width*300/2.54/(isBack?480:250)
 c.width=Math.round(width*300/2.54);c.height=Math.ceil((isBack?684:46)*k)
 const g=c.getContext('2d');g.scale(k,k)
 if(isBack){g.translate(0,8);back(g,high,q,state.maker,state.recipient,state.backLayout)}
 else{const fill=canvas();fill.width=c.width;fill.height=Math.round(c.width*(140/3)/205);artwork(fill,state,photo,true,frontWindow(state.shift));front(g,null,state.shift,state.brightness,true,state.frontLayout==='personal'?state.word:'JAY SPACE',fill);fill.width=1}
 if(a.href)URL.revokeObjectURL(a.href)
 a.href=URL.createObjectURL(await png300(c));c.width=1
 }
 high.width=1
 // Inside neck label: 7 × 7 cm at 300 dpi, brand and QR code in one ink on transparency.
 const tag=$('labelFile');tag.hidden=!personal
 if(personal){
 const c=canvas();c.width=c.height=827;const g=c.getContext('2d');g.scale(827/300,827/300)
 label(g,savedLink,state.maker,state.recipient)
 if(tag.href)URL.revokeObjectURL(tag.href)
 tag.href=URL.createObjectURL(await png300(c));c.width=1
 }
 $('trip').href=savedLink;$('downloads').hidden=false;btn.hidden=true
 $('info').textContent='Transparente PNGs · 300 dpi · vorne 12 cm · hinten '+(state.scale*.3).toFixed(1)+' cm breit'+(personal?' · Label innen 7 × 7 cm':'')+'. Bitte QR-Code vor dem Druck testen.'+(indexed?'':' Archiv nicht erreichbar. Bitte den Erinnerungslink sichern.')
 }catch(e){$('info').textContent='Druckdaten konnten nicht erstellt werden. Bitte erneut versuchen.';console.warn(e)}
 finally{btn.disabled=false}
}
let savedPhoto
async function receive(){
 scan=true;edit.hidden=true;journey.hidden=false;$('intro').showModal();$('reveal').disabled=true
 const three=loadThree()
 try{
 const s=await loadTrip(location.hash)
 // Only an embedded photo may load here, never an address chosen by whoever created the link.
 if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s.image))throw Error('image')
 const im=new Image();im.src=s.image;await im.decode()
 placement={zoom:s.zoom||1,px:s.px??s.focus/100,py:s.py??s.focus/100};photo=pic=preparePhoto(im,canvas()).photo;points=s.points;colors=s.palette;profile=s.profile;seed=s.seed;mediaSeed=(seed^hash(''))>>>0;style=s.style
 // The icon set travels with the memory; one that fails the checks falls back to Flow.
 const shape=cleanIcons({icons:[s.shape]})?.icons[0];persona=shape?{shape,style,energy:s.energy,density:s.density,palette:colors.slice()}:null
 for(const id of ['energy','density','mix','focus','maker','recipient','scale','brightness'])$(id).value=s[id]
 $('logoShift').value=s.shift
 // Memories saved before the layout switch existed were classic, later ones had one layout for both
 // sides; a stored letter wins over the names.
 const both=s.layout==='personal'?'personal':'classic',pick=v=>v==='personal'||v==='classic'?v:both
 layout={front:pick(s.frontLayout),back:pick(s.backLayout)};letterOverride=typeof s.letter==='string'?[...s.letter].slice(0,2).join(''):'';$('word').value=typeof s.word==='string'?s.word.slice(0,20):''
 moments.forEach((row,i)=>row.querySelector('input').value=s.lines[i])
 $('dedication').textContent=['Memories made by '+(s.maker||'JAY SPACE'),'For '+(s.recipient||'You')].join('\n')
 await three
 $('reveal').disabled=false
 $('reveal').onclick=()=>{$('intro').close();scan=false;drawDesign(false);startGraphics();t=0;elapsed=0;update();play(true)}
 }catch{$('dedication').textContent='Erinnerung nicht verfügbar';$('reveal').disabled=false;$('reveal').textContent='Jetzt kreieren';$('reveal').onclick=()=>{$('intro').close();$('studio').click()}}
}
function init(){
 if(location.hash.startsWith('#m=')){receive();return}
 let match=location.hash.match(/^#j=(\d{1,10})\.([0123])\.(\d{1,3})\.(\d{1,3})\.([\da-f]{6})\.([\da-f]{6})\.([\da-f]{6})(?:\.([\da-f]{8}))?$/i)
 if(match){seed=Number(match[1])>>>0;mediaSeed=seed^hash('');style=+match[2];$('energy').value=match[3];$('density').value=match[4];if(match[8])profile=match[8].match(/../g).map(x=>parseInt(x,16));colors=match.slice(5,8).map(x=>'#'+x);scan=true;drawDesign(true);update();loadThree().then(()=>{startGraphics();play(true)})}
 else {sample(0);openStudio()}
}
function play(v){
 if(!v)player.pause()
 
 go.dataset.stopped=v?'no':'yes';run=v;go.hidden=v||t<1}
go.onclick=()=>{t=0;elapsed=0;play(true);update()};
function frameIndex(){
 if(!pic)return t<.24?0:t<.51?1:t<.78?2:3
 return Math.min(Math.floor(t*(4)),3)
}
function update(){
const step=frameIndex()
document.querySelector('main section').classList.toggle('final',step===3)
$('title').classList.toggle('caption',!!pic)
if(pic){
 const count=4
 $('title').textContent=step===3?'Dein Moment':captions()[step]||['Anfang','Wandel','Heute'][step]
 $('desc').textContent=''
}else{
let n=t<.24?0:t<.51?1:t<.78?2:3;
$('title').textContent=['Dein J','Farbe','Spuren','Moment'][n]
$('desc').textContent=['Berühre die Farben.','Drei Farben, ein Rhythmus.','Die Linien deines Musters.',scan?'Dein persönliches Muster.':'Dein Moment.'][n]
}
go.hidden=t<1||run;dirty=true

}
const stages=[0,.375,.645,1];
const parts=[[0,0,1440,1710],[160,220,275,275],[900,370,340,395],[295,1110,755,389]];let mats=[],last=0,elapsed=0,painted=-100;
const printCanvas=canvas()
printCanvas.width=480;printCanvas.height=570
let printMap=null
function loadThree(){
 return threeReady??=import('./three.module.min.js').then(m=>{
 T=m
 printMap=new T.CanvasTexture(printCanvas)
 printMap.colorSpace=T.SRGBColorSpace
 printMap.wrapS=T.MirroredRepeatWrapping
 shared.screenSize.value=new T.Vector2();shared.hit.value=new T.Vector2(.7,.5)
 },e=>{threeReady=null;console.warn('3D nicht verfügbar',e)})
}
function refill(){
 const s=settings(),g=printCanvas.getContext('2d')
 g.fillStyle=s.palette[0];g.fillRect(0,0,480,570)
 pattern(g,{...s,profile:s.profile||[30,50,60,1]},null)
 printMap.needsUpdate=true
}
const shared={clock:{value:0},screenSize:{value:null},hit:{value:null},age:{value:10}};
const wave=`uniform float clock,age;uniform vec2 screenSize,hit;
float ripple(){
vec2 d=(gl_FragCoord.xy-hit*screenSize)/screenSize.y;
float x=length(d)-age*.53;
return sin(58.*x)*exp(-abs(x)*9.-age*1.55)*smoothstep(0.,.09,age);
}
`;
function pulse(e){if(low||!edit.hidden||!shared.hit.value)return;shared.hit.value.set(e.clientX/innerWidth,1-e.clientY/innerHeight);shared.age.value=0;dirty=true}
document.querySelector('main').addEventListener('pointerdown',pulse);
document.querySelector('main').addEventListener('pointermove',e=>{if(e.buttons&&shared.age.value>.32)pulse(e)});

let started=false;function startGraphics(){if(started)return r&&refill();if(!T){base.style.display='block';return}started=true;try{
r=new T.WebGLRenderer({alpha:true,antialias:true});$('fallback')?.remove();base.after(r.domElement);base.style.display='none';
scene=new T.Scene();cam=new T.PerspectiveCamera(50,1,.1,65);
path=new T.CatmullRomCurve3([[0,0,6],[1.2,.45,-2],[-.9,-.35,-8],[0,0,-16]].map(p=>new T.Vector3(...p)));
printMap.anisotropy=Math.min(4,r.capabilities.getMaxAnisotropy())
refill()
for(let i=0;i<10;i++){
const geo=new T.PlaneGeometry(1,1,235,14),ps=geo.attributes.position;
for(let k=0;k<ps.count;k++){
const u=ps.getX(k)+.5,v=ps.getY(k),a=u*9+i*2.4+.54*Math.sin(u*16+i*.7),
radius=2.68+.6*Math.sin(i*7.1)+v*(i%2===0?.32:.105)*(1+.24*Math.sin(12*u+i))+.37*Math.cos(16*u+i);
ps.setXYZ(k,.7+radius*Math.cos(a),radius*.9*Math.sin(a),8-36*u+v*.34*Math.sin(a*3))
}
geo.computeVertexNormals();geo.computeBoundingSphere();
const m=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{...shared,printMap:{value:printMap},ink:{value:new T.Color(colors[i%3])},seed:{value:i}},
vertexShader:`varying vec2 st;varying vec3 N,V;uniform float clock,seed;
void main(){
st=uv;vec3 q=position;
q.xy+=.17*vec2(sin(q.z*1.1+clock+seed),cos(q.z*.75+clock*.72+seed));
q+=normal*.075*sin(clock*.86+uv.x*32.+seed);
vec4 p=modelViewMatrix*vec4(q,1.);V=-p.xyz;N=normalMatrix*normal;gl_Position=projectionMatrix*p;}`,
fragmentShader:wave+`
uniform sampler2D printMap;uniform float seed;uniform vec3 ink;varying vec2 st;varying vec3 N,V;
void main(){
float w=ripple();float f=pow(max(0.,1.-abs(dot(normalize(N),normalize(V)))),2.4);
float y=st.y+w*.18;float a=y*6.28+sin(st.x*37.+clock)*1.2;
float shine=pow(max(0.,cos(a)),18.);
float fiber=.89+.11*sin(y*126.+sin(st.x*13.)*4.);
vec3 pigment=ink;
if(mod(seed,2.)<.5){
 float row=.12+.19*floor(seed*.5);
 pigment=texture2D(printMap,vec2(st.x*14.+w*.012+.025*clock,row+.13*(y-.5))).rgb;
}
vec3 col=pigment*(.24+1.1*pow(abs(sin(a*.5)),2.)+f)*fiber+vec3(1.,.79,.61)*(.21*shine+.12*f+.22*abs(w));
col+=.09*vec3(.8,.64,.42)*smoothstep(.964,1.,abs(st.y*2.-1.));
col*=exp(-length(V)*.115);float edge=1.-smoothstep(.34,.5,abs(st.y-.5));
float air=.48+.32*smoothstep(-.85,.6,sin(st.x*16.+seed+.35*clock));
gl_FragColor=vec4(col,edge*air*smoothstep(.35,2.,length(V)));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});mats.push(m);scene.add(new T.Mesh(geo,m))
}
r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.22;
for(let i=0;i<4;i++){
let map=new T.CanvasTexture(art);map.colorSpace=T.SRGBColorSpace;tex.push(map);
let mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
transparent:true,depthTest:false,depthWrite:false,uniforms:{...shared,photo:{value:map},crop:{value:new T.Vector4()},fade:{value:1},kind:{value:i},drift:{value:1}},
vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:wave+`
varying vec2 st;uniform sampler2D photo;uniform vec4 crop;uniform float fade,kind,drift;
void main(){
vec2 p=st*2.-1.;float w=ripple();
float r=length(p);
vec2 uv0=clamp(st+p*(.04*w+.01*drift*sin(clock+st.y*9.)),.002,.998);
if(kind<0.){uv0=st;w=0.;}
vec3 c=texture2D(photo,crop.xy+uv0*crop.zw).rgb;
float mask=1.-smoothstep(1.-max(fwidth(r),.0001),1.,r);
if(kind<.5)mask=1.;mask*=texture2D(photo,crop.xy+uv0*crop.zw).a;
gl_FragColor=vec4(c+.1*abs(w),fade*mask);
#include <colorspace_fragment>
}`}));
mesh.renderOrder=2;planes.push(mesh);scene.add(mesh)
}
function size(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();r.setPixelRatio(Math.min(devicePixelRatio,1.65,1700/Math.max(innerWidth,innerHeight)));r.setSize(innerWidth,innerHeight);r.getDrawingBufferSize(shared.screenSize.value);dirty=true}size();window.addEventListener('resize',size);
}catch(e){r=null;base.style.display='block';console.warn(e)}}
function paint(){
if(!r){
let i=frameIndex(), key=i+'-'+mix.value;
if(base.dataset.key!==key){base.dataset.key=key;let c=document.createElement('canvas');let [x,y,w,h]=pic?(i===3?[0,0,pic.width,pic.height]:crop(pic,points[i],i)):parts[i];c.width=w;c.height=h;c.getContext('2d').drawImage(pic||art,x,y,w,h,0,0,w,h);base.style.display='none';let old=$('fallback');if(old)old.remove();let el=document.createElement('img');el.id='fallback';el.src=c.toDataURL();el.style='position:absolute;right:6%;width:43%;height:52%;top:26%;object-fit:contain';if(innerWidth<700)el.style='position:absolute;top:39%;height:39%;width:100%;object-fit:contain';if(pic&&i<3)el.style.cssText='position:absolute;left:50%;top:50%;width:min(76vw,56dvh);height:min(76vw,56dvh);border-radius:50%;object-fit:cover'
else if(pic)el.style.cssText='position:absolute;left:6%;width:88%;top:28%;height:55%;object-fit:contain'
base.after(el)}
if(pic&&i<3){
 const u=low?.5:t*4-i
 $('fallback').style.transform='translate(-50%,-50%) scale('+(.66+.53*u)+')'
}
return}
let mobile=cam.aspect<.83,progress=low?0:t;cam.position.copy(path.getPointAt(progress));cam.rotation.z=low?0:.055*Math.sin(t*Math.PI*4);
mats.forEach((m,i)=>{m.uniforms.ink.value.set(colors[i%3]);m.uniforms.clock.value=low?0:elapsed*.57+progress*6});
for(let i=0;i<4;i++){
let obj=planes[i],map=tex[i],s=stages[i],delta=t-s,dist=6+(low?0:-delta*12),opacity=i===0?1-T.MathUtils.smoothstep(t,.075,.245):i===3?T.MathUtils.smoothstep(t,.75,.93):1-T.MathUtils.smoothstep(Math.abs(delta),.035,.175);
const count=4
if(pic){
 s=(i+.5)/count;delta=t-s
 const u=t*count-i,edge=low?.115:.18
 opacity=i>=count?0:(i===0?1:T.MathUtils.smoothstep(u,-edge,edge))*(i===count-1?1:1-T.MathUtils.smoothstep(u,1-edge,1+edge))
}
const phase=t*count-i
if(pic&&!low&&i<3){
 // The next milestone is already visible in the distance as the camera passes the current one.
 opacity=(i===0?1:T.MathUtils.smoothstep(phase,-.68,.14))*(1-T.MathUtils.smoothstep(phase,.78,1.16))
 dist=8.8-4.4*phase
}
obj.visible=opacity>0;if(!obj.visible)continue;
let reveal=i===3&&pic&&!scan,source=pic||art;
if(map.image!==source){map.image=source;map.needsUpdate=true}
let [x,y,w,h]=reveal?[0,0,pic.width,pic.height]:pic?crop(pic,points[i],i,low?.5:Math.max(0,Math.min(1,t*count-i))):parts[i];
map.repeat.set(w/source.width,h/source.height);map.offset.set(x/source.width,1-(y+h)/source.height);
let anchor=path.getPointAt(low?0:pic?t-delta*.08:s),height=Math.min(mobile?2.45:3.95,(mobile?4.55:2.48)*cam.aspect*h/w);
obj.position.set(anchor.x+(mobile?0:1.04*cam.aspect),anchor.y-(mobile?.48:0),anchor.z-6);
if(pic){
 obj.renderOrder=6-i
 if(reveal){
  height=Math.min(2.95,5.1*cam.aspect*h/w)
  obj.position.set(cam.position.x,cam.position.y-.25,cam.position.z-6)
 }else{
  const u=low?.5:phase
  const lane=[1,-1,1][i],offset=lane*(mobile?.32:1.2)*Math.min(cam.aspect,1.65)
  height=Math.min(3.65,4.45*cam.aspect)
  obj.position.set(cam.position.x+offset*(1.36-u),cam.position.y+(i===1?1:-1)*(.22+.68*(.5-u)),cam.position.z-dist)
 }
}else obj.renderOrder=2
obj.scale.set(height*w/h,height,1);obj.rotation.z=reveal?cam.rotation.z:low?0:delta*.48;let un=obj.material.uniforms;un.kind.value=pic?(reveal?-1:1):i;un.fade.value=opacity;un.drift.value=low?0:1;un.crop.value.set(map.offset.x,map.offset.y,map.repeat.x,map.repeat.y);
}
r.render(scene,cam)
}
rippleUI()
function align(){edit.style.setProperty('--nav-height',edit.querySelector('nav').getBoundingClientRect().height+'px')}
init();gallery(blank)
if(!scan)exhibits.forEach((item,i)=>load(item).then(()=>{if(i===look&&available()&&item.photo)render()}))
setupVault();align();window.addEventListener('resize',align);document.fonts.ready?.then(align)
const splash=$('splash')
const intro=!(low||scan)&&portal(splash,false,true)
if(!intro)splash.remove()
// The profiler comes first, right after the intro, unless a memory or a public design was opened.
if(!scan)(intro&&transition?transition.finished.catch(()=>{}):Promise.resolve()).then(()=>{if(!persona&&!scan&&!edit.hidden&&!photo)openProfiler()})
function frame(ts){
cycle(ts);
let dt=Math.min(80,ts-last)/1000;last=ts;
if(!document.hidden&&!journey.hidden&&!$('intro').open){
if(run){t=Math.min(1,t+dt/18);if(t===1)play(false);update()}
if(low)shared.age.value=10;else if(r){
shared.age.value+=dt;
if(run||(!t&&go.dataset.stopped!=='yes'))elapsed+=dt;
if(shared.age.value<2.6||(!t&&go.dataset.stopped!=='yes'&&ts-painted>38))dirty=true
}
if(dirty){paint();dirty=false;painted=ts}
}
requestAnimationFrame(frame)
}requestAnimationFrame(frame)