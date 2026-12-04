import {code,artwork} from './design.js?v=32'
import {loadTrip} from './print.js'
const $=id=>document.getElementById(id)
const hex=a=>Array.from(a,n=>n.toString(16).padStart(2,'0')).join('')
const keyName='jay-vault-v1'
const valid=/^#m=[a-f0-9]{32}\.[a-zA-Z0-9+/]{22}$/
let ephemeral
async function access(){
 let token=ephemeral
 try{token=token||localStorage.getItem(keyName)}catch{}
 if(!token){token=hex(crypto.getRandomValues(new Uint8Array(32)));try{localStorage.setItem(keyName,token)}catch{}}
 ephemeral=token
 const raw=Uint8Array.from(token.match(/../g),x=>parseInt(x,16))
 const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
 const headers={'X-Collection':hex(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)))}
 return {token,key,headers}
}
export async function archive(hash,state,source){
 if(!valid.test(hash))throw Error('Link ungültig')
 const {key,headers}=await access(),thumb=document.createElement('canvas')
 thumb.width=168;thumb.height=200
 if(source){const g=thumb.getContext("2d");g.fillStyle="#f8f5ed";g.fillRect(0,0,168,200);g.drawImage(source,0,0,168,200)}
 else{const im=new Image();im.src=state.image;await im.decode();artwork(thumb,state,im)}
 const title=[state.maker,state.recipient].filter(Boolean).join(' → ')||state.lines[0]||'JAY SPACE'
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const data=new TextEncoder().encode(JSON.stringify({title,hash,time:Date.now(),thumb:thumb.toDataURL('image/jpeg',.75)}))
 const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,data))
 const bytes=new Uint8Array(12+encrypted.length);bytes.set(iv);bytes.set(encrypted,12)
 let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192))
 const r=await fetch('/api/designs',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({id:hash.slice(3,35),data:btoa(str)})})
 if(!r.ok)throw Error('Archiv nicht verfügbar')
}
const status=text=>$('vaultStatus').textContent=text
async function copy(url){
 try{await navigator.clipboard.writeText(url);status('Link kopiert.')}catch{window.prompt('Link kopieren',url)}
}
function entry(s){
 if(!valid.test(s.hash))return
 const el=document.createElement('div');el.className='entry'
 el.innerHTML='<img alt=""><div><strong></strong><a target="_blank" rel="noopener">Öffnen ↗</a><button>Link kopieren</button><a download="JAY-SPACE-QR.png">QR-Code ↓</a></div><canvas></canvas>'
 const url=location.origin+'/'+s.hash,q=el.querySelector('canvas')
 code(q,url)
 el.querySelector('img').src=s.thumb
 el.querySelector('strong').textContent=s.title+' · '+new Date(s.time).toLocaleDateString('de-DE')
 el.querySelector('a').href=url;el.querySelector('button').onclick=()=>copy(url)
 el.querySelector('a[download]').href=q.toDataURL()
 $('entries').append(el)
}
async function overview(){
 const box=$('entries');box.replaceChildren();status('Designs werden geladen …')
 try{
 const {key,headers}=await access(),items=[]
 let cursor=''
 do{
 const r=await fetch('/api/designs?cursor='+encodeURIComponent(cursor),{headers})
 if(!r.ok)throw Error()
 const page=await r.json();cursor=page.cursor
 for(const enc of page.entries){
 const a=Uint8Array.from(atob(enc),c=>c.charCodeAt(0))
 const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:a.slice(0,12)},key,a.slice(12))
 items.push(JSON.parse(new TextDecoder().decode(clear)))
 }
 }while(cursor)
 box.replaceChildren();items.sort((a,b)=>b.time-a.time).forEach(entry)
 status(items.length?'':'Noch keine Designs. Speichere dein erstes Design im Checkout.')
 }catch{status('Designs konnten nicht geladen werden. Bitte erneut versuchen.')}
}
export function setupVault(){
 const dialog=$('vault')
 $('collection').onclick=()=>{dialog.showModal();overview()}
 $('dismissVault').onclick=()=>dialog.close()
 $('backup').onclick=async()=>copy(location.origin+'/#designs='+(await access()).token)
 $('importTrip').onclick=async()=>{
 const input=window.prompt('Vollständigen JAY-SPACE-Link einfügen')
 if(!input)return
 try{
 const hash=new URL(input).hash;if(!valid.test(hash))throw Error()
 status('Design wird hinzugefügt …');await archive(hash,await loadTrip(hash));await overview()
 }catch{status('Bitte prüfe den vollständigen Erinnerungslink.')}
 }
 if(/^#designs=[a-f0-9]{64}$/.test(location.hash)){
 ephemeral=location.hash.slice(9)
 try{if(!localStorage.getItem(keyName))localStorage.setItem(keyName,ephemeral)}catch{}
 history.replaceState(null,'',location.pathname)
 $('collection').click()
 }
}
