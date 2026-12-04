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
const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
export async function saveTrip(state){
 const key=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
 const k=await crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt'])
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(JSON.stringify(state)))
 const bytes=new Uint8Array(data.byteLength+12);bytes.set(iv);bytes.set(new Uint8Array(data),12)
 const r=await fetch('/api/memory',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:encode(bytes)})})
 if(!r.ok)throw Error('save')
 const {id}=await r.json()
 return location.origin+'/#m='+id+'.'+encode(key).slice(0,22)
}
export async function loadTrip(hash){
 const [id,key]=hash.slice(3).split('.')
 const r=await fetch('/api/memory?id='+encodeURIComponent(id))
 if(!r.ok)throw Error('load')
 const bytes=decode((await r.json()).data),k=await crypto.subtle.importKey('raw',decode(key+'=='),'AES-GCM',false,['decrypt'])
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},k,bytes.slice(12))))
}
