import {ORIGIN} from './config.js'
// PNG physical resolution in pixels per metre, including a fresh chunk CRC.
export async function png300(canvas){
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 const bytes=new Uint8Array(await blob.arrayBuffer()),dv=new DataView(bytes.buffer)
 const chunk=new Uint8Array(21),v=new DataView(chunk.buffer)
 v.setUint32(0,9);chunk.set([112,72,89,115],4);v.setUint32(8,11811);v.setUint32(12,11811);chunk[16]=1
 let crc=-1
 for(const x of chunk.slice(4,17)){crc^=x;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
 v.setUint32(17,~crc)
 const parts=[bytes.slice(0,33),chunk]
 for(let i=33;i<bytes.length;){const end=i+12+dv.getUint32(i);if(dv.getUint32(i+4)!==0x70485973)parts.push(bytes.subarray(i,end));i=end}
 return new Blob(parts,{type:'image/png'})
}
const encode=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)}
const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0))
const hex=a=>Array.from(a,n=>n.toString(16).padStart(2,'0')).join('')
// A memory link is #m= plus one secret 128-bit code (22 URL-safe characters), which keeps the QR code coarse.
// The code derives the public storage id and the AES key separately, so the server never learns the key.
// Older links carry the server id and the key side by side and still open.
export const memoryLink=/^#m=(?:([a-f0-9]{32})\.([A-Za-z0-9+/]{22})|([A-Za-z0-9_-]{22}))$/
async function derive(code){
 const base=await crypto.subtle.importKey('raw',code,'HKDF',false,['deriveBits','deriveKey'])
 const part=label=>({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(0),info:new TextEncoder().encode('jay-space/memory/'+label)})
 const id=hex(new Uint8Array(await crypto.subtle.deriveBits(part('id'),base,128)))
 const key=await crypto.subtle.deriveKey(part('key'),base,{name:'AES-GCM',length:128},false,['encrypt','decrypt'])
 return {id,key}
}
async function unlock(hash){
 const m=memoryLink.exec(hash)
 if(!m)throw Error('link')
 if(m[3])return derive(decode(m[3]))
 return {id:m[1],key:await crypto.subtle.importKey('raw',decode(m[2]+'=='),'AES-GCM',false,['decrypt'])}
}
export async function memoryId(hash){return (await unlock(hash)).id}
export async function saveTrip(state){
 const code=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),{id,key}=await derive(code)
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(state)))
 const bytes=new Uint8Array(data.byteLength+12);bytes.set(iv);bytes.set(new Uint8Array(data),12)
 const r=await fetch('/api/memory',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,data:encode(bytes)})})
 if(!r.ok)throw Error('save')
 return ORIGIN+'/#m='+encode(code).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}
export async function loadTrip(hash){
 const {id,key}=await unlock(hash)
 const r=await fetch('/api/memory?id='+id)
 if(!r.ok)throw Error('load')
 const bytes=decode((await r.json()).data)
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))))
}
