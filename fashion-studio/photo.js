function nativeImage(blob){
 return new Promise((resolve,reject)=>{
 const img=new Image(),url=URL.createObjectURL(blob)
 const end=(fn,v)=>{clearTimeout(timer);img.onload=img.onerror=null;URL.revokeObjectURL(url);fn(v)}
 const timer=setTimeout(()=>end(reject,new Error('timeout')),20000)
 img.onload=()=>end(resolve,img);img.onerror=()=>end(reject,new Error('image'));img.src=url
 })
}
export async function decodePhoto(f){
 try{return await nativeImage(f)}catch{}
 if(typeof createImageBitmap==='function')try{return await createImageBitmap(f)}catch{}
 if(f.size<=12000000&&typeof FileReader!=='undefined'){
 try{return await new Promise((resolve,reject)=>{
 const rd=new FileReader(),img=new Image()
 rd.onload=()=>{img.onload=()=>resolve(img);img.onerror=reject;img.src=rd.result}
 rd.onerror=reject;rd.onabort=reject;rd.readAsDataURL(f)
 })}catch{}
 }
 if(/hei[cf]/i.test(f.type+' '+f.name)||/ftyp(hei|mif)/.test(await f.slice(0,20).text())){
 const {heicTo}=await import('./heic.js')
 return nativeImage(await heicTo({blob:f,type:'image/jpeg',quality:.94}))
 }
 throw Error('format')
}
export function preparePhoto(img,c){
 const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height
 if(!(w&&h))throw Error('size')
 const z=Math.min(1,1536/Math.max(w,h))
 c.width=Math.max(1,Math.round(w*z));c.height=Math.max(1,Math.round(h*z))
 const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#faf9f4';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);img.close?.()
 const list=[]
 for(let i=1;i<9;i++)for(let j=1;j<9;j++)list.push([...g.getImageData(c.width*i/9,c.height*j/9,1,1).data.slice(0,3)])
 const sat=x=>Math.max(...x)-Math.min(...x);list.sort((a,b)=>sat(b)-sat(a))
 return {photo:c,list,palette:[0,14,40].map(i=>'#'+list[i].map(x=>x.toString(16).padStart(2,'0')).join(''))}
}
