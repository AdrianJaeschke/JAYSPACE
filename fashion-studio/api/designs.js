import {put,list,get,head} from '@vercel/blob'
import {createHash} from 'node:crypto'
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 const owner=req.headers['x-collection']
 if(typeof owner!=='string'||!/^[a-f0-9]{64}$/.test(owner))return res.status(400).end()
 const prefix='collections/'+createHash('sha256').update(owner).digest('hex')+'/'
 try{
 if(req.method==='POST'){
 if(req.headers.origin!=='https://'+req.headers.host)return res.status(403).end()
 const {id,data}=req.body||{}
 if(!/^[a-f0-9]{32}$/.test(id)||typeof data!=='string'||data.length>160000||!data.length||!/^[A-Za-z0-9+/=]+$/.test(data))return res.status(400).end()
 const path=prefix+id
 // Saving the same design twice is fine: put() refuses to overwrite, and an existing entry counts as saved.
 // This skips the list() call each save used to cost.
 try{await put(path,data,{access:'private',contentType:'text/plain',addRandomSuffix:false})}
 catch(e){try{await head(path)}catch{throw e}}
 return res.status(201).json({id})
 }
 if(req.method!=='GET')return res.status(405).end()
 const batch=await list({prefix,limit:12,cursor:req.query.cursor||undefined})
 const entries=await Promise.all(batch.blobs.map(async item=>{
 const hit=await get(item.pathname,{access:'private'})
 return hit?.stream?await new Response(hit.stream).text():null
 }))
 return res.json({entries:entries.filter(Boolean),cursor:batch.hasMore?batch.cursor:null})
 }catch{return res.status(503).end()}
}
