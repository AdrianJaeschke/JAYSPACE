import {put,get,head} from '@vercel/blob'
import {randomBytes} from 'node:crypto'
const present=async path=>{try{await head(path);return true}catch{return false}}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 try{
 if(req.method==='POST'){
 if(req.headers.origin!=='https://'+req.headers.host)return res.status(403).end()
 const {id:wanted,data}=req.body||{}
 if(typeof data!=='string'||data.length<64||data.length>3600000||!/^[A-Za-z0-9+/=]+$/.test(data))return res.status(400).end()
 // New pages derive the id from the secret link code; pages opened before that change still let the server choose.
 if(wanted!==undefined&&(typeof wanted!=='string'||!/^[a-f0-9]{32}$/.test(wanted)))return res.status(400).end()
 const id=wanted||randomBytes(16).toString('hex'),path='trips/'+id
 // put() refuses to overwrite an existing blob, so a stored memory can never be replaced.
 try{await put(path,data,{access:'private',addRandomSuffix:false,contentType:'text/plain'})}
 catch(e){if(await present(path))return res.status(409).end();throw e}
 return res.status(201).json({id})
 }
 if(req.method!=='GET')return res.status(405).end()
 if(req.query.ready==='1')return res.status(process.env.BLOB_READ_WRITE_TOKEN?200:503).json({ready:!!process.env.BLOB_READ_WRITE_TOKEN})
 const id=req.query.id
 if(typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id))return res.status(400).end()
 const hit=await get('trips/'+id,{access:'private'})
 if(!hit?.stream)return res.status(404).end()
 const data=await new Response(hit.stream).text()
 // A stored memory never changes and stays encrypted, so the CDN may keep it; the tag allows a targeted purge.
 res.setHeader('Cache-Control','public, max-age=86400')
 res.setHeader('Vercel-CDN-Cache-Control','max-age=31536000')
 res.setHeader('Vercel-Cache-Tag','memory-'+id)
 return res.status(200).json({data})
 }catch{return res.status(503).json({error:'Speicher nicht erreichbar'})}
}
