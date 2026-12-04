import {put,get} from '@vercel/blob'
import {randomBytes} from 'node:crypto'
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 try{
 if(req.method==='POST'){
 if(req.headers.origin!=='https://'+req.headers.host)return res.status(403).end()
 const data=req.body?.data
 if(typeof data!=='string'||data.length<64||data.length>3600000||!/^[A-Za-z0-9+/=]+$/.test(data))return res.status(400).end()
 const id=randomBytes(16).toString('hex')
 await put('trips/'+id,data,{access:'private',addRandomSuffix:false,contentType:'text/plain'})
 return res.status(201).json({id})
 }
 if(req.method!=='GET')return res.status(405).end()
 if(req.query.ready==='1')return res.status(process.env.BLOB_READ_WRITE_TOKEN?200:503).json({ready:!!process.env.BLOB_READ_WRITE_TOKEN})
 const id=req.query.id
 if(typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id))return res.status(400).end()
 const hit=await get('trips/'+id,{access:'private'})
 if(!hit?.stream)return res.status(404).end()
 return res.status(200).json({data:await new Response(hit.stream).text()})
 }catch{return res.status(503).json({error:'Speicher nicht erreichbar'})}
}
