import {randomInt} from 'node:crypto'
import {clean} from '../ai-spec.js'

// The AI art director: reads a short profile of the person a shirt is for and composes an abstract pattern
// as data (see ai-spec.js), never as code or pixels. Calls go through Vercel AI Gateway, authenticated with
// the deployment's OIDC token. Names and the photo itself never reach the model, only its colour reading.
const MODEL='anthropic/claude-sonnet-5.5'
const SYSTEM=`You are the art director of JAY SPACE, a studio that turns a shared memory into a one-of-a-kind T-shirt print. Someone is making a shirt for a person they love. You get a short profile of that person, optional milestones of their story and a summary of the photo they chose. Compose an abstract pattern that could only belong to this person.

The input: profile.energy (0 quiet to 100 loud) and profile.chaos (0 orderly to 100 chaotic), three words for the person, their place, their sound and season, all written by the giver; short milestones of their story; the photo's palette, its light, contrast, detail and saturation from 0 to 100 and a description of its lines; and a random variation number.

The pattern fills a large organic letter on the back of the shirt, about 28 cm wide. A renderer draws it from layers, bottom to top, on a 480 × 570 canvas. The person's photo lies under all layers: sparse layers (dots, strokes, narrow rays, a few blobs) and "reveal" let it show through.

Answer with one JSON object and nothing else:
{
 "title": "2 to 4 German words, poetic, no names",
 "reading": "one or two German sentences, at most 200 characters, telling the giver (address them as du) how you read the person and why the pattern looks this way; warm and concrete, no clichés, no names",
 "word": "one German or English word in capitals, at most 12 letters, for the front of the shirt, taken from the story, no names",
 "palette": ["#rrggbb", "... 3 to 5 colours; the first three are the main inks"],
 "ground": "index of the palette colour under everything",
 "layers": [{"kind": "...", "colors": ["palette indices"], "opacity": 0-1, "reveal": 0-1, "blend": "normal|multiply|screen|overlay", "...": "fields of the kind"}]
}

Layer kinds and fields (numbers from 0 to 1 unless a range is given):
- waves: angle (0-180 degrees), spacing (band width), amplitude, frequency, drift (a second wobble). Flowing ribbons that cover everything.
- rings: x, y (centre in the frame), spacing, wobble, lobes (2-9), squash. Concentric organic rings that cover everything.
- dots: spacing, size, jitter, variation (of size), angle (0-180 degrees). A dot grid.
- arcs: cell, weight, turns (randomness). Truchet arcs, a woven maze that covers everything.
- blobs: count (1-12), size, softness, spread. Large organic shapes.
- rays: x, y (centre), count (6-64), twist (-1 to 1), width. A sunburst or a spiral.
- strokes: count (10-400), length, weight, angle (0-180 degrees), spread. Hand-drawn marks.
- photo: the photo again at this point of the stack, with opacity and blend; at most once.
"colors" cycles through the listed palette indices band by band or item by item, so order and repetition set the rhythm (for example [1,1,2,0]). "reveal" turns some bands translucent so the photo shows through, like light through a window.

How to decide:
- Translate the profile into structure, never into pictures: energy into amplitude, contrast and scale; order or chaos into regular grids and clean bands or jitter, twist and scattered marks; place, sound and season into colour temperature, rhythm and the kind of layer.
- Start from the photo palette and tune it to the person; keep at least one strong contrast so the pattern reads on fabric, and avoid muddy mid-tones throughout.
- One dominant layer plus one to three accents reads best. Use the full range of every field: bold, specific choices beat safe middles.
- Every reply must be a new design: let the variation number push you away from the most obvious choice for this profile.`

const SEASONS=['Frühling','Sommer','Herbst','Winter']
const text=(v,n)=>typeof v==='string'?[...v.replace(/[\u0000-\u001f\u007f<>{}]/g,' ').replace(/\s+/g,' ').trim()].slice(0,n).join(''):''
const pct=v=>Number.isFinite(+v)&&v!==''&&v!==null?Math.max(0,Math.min(100,Math.round(+v))):50

// Only short texts and small numbers pass: everything else in the request is dropped.
function read(body){
 const p=body?.profile||{},photo=body?.photo||{}
 return {
  profile:{energy:pct(p.energy),chaos:pct(p.chaos),words:text(p.words,60),place:text(p.place,60),sound:text(p.sound,60),season:SEASONS.includes(p.season)?p.season:''},
  milestones:(Array.isArray(body?.milestones)?body.milestones:[]).slice(0,3).map(m=>text(m,100)).filter(Boolean),
  photo:{palette:(Array.isArray(photo.palette)?photo.palette:[]).filter(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)).slice(0,3),
   light:pct(photo.light),contrast:pct(photo.contrast),detail:pct(photo.detail),saturation:pct(photo.saturation),description:text(photo.description,80)}
 }
}

async function compose(data,token){
 const seed=randomInt(1,2**32-1)
 const r=await fetch('https://ai-gateway.vercel.sh/v1/chat/completions',{
  method:'POST',signal:AbortSignal.timeout(50000),
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({model:MODEL,temperature:1,max_tokens:1600,messages:[{role:'system',content:SYSTEM},{role:'user',content:JSON.stringify({...data,variation:seed})}]})
 })
 if(!r.ok)throw Object.assign(Error('gateway'),{status:r.status,detail:(await r.text()).slice(0,300)})
 const reply=(await r.json()).choices?.[0]?.message?.content||''
 const json=reply.slice(reply.indexOf('{'),reply.lastIndexOf('}')+1)
 let spec=null;try{spec=clean({...JSON.parse(json),seed})}catch{}
 if(!spec)throw Object.assign(Error('spec'),{status:422,detail:reply.slice(0,300)})
 return spec
}

// A light brake per instance; the firewall rule for /api/ai-design is the real limit in production.
const recent=new Map()
function busy(ip){
 const now=Date.now(),list=(recent.get(ip)||[]).filter(t=>now-t<600000)
 list.push(now);recent.set(ip,list)
 if(recent.size>5000)recent.clear()
 return list.length>20
}

const SAMPLE={profile:{energy:82,chaos:75,words:'mutig, warm, chaotisch',place:'Ostsee bei Nacht',sound:'Jazz und Vinyl',season:'Herbst'},
 milestones:['Das erste Lagerfeuer','Umzug nach Hamburg'],photo:{palette:['#2a3b4c','#c98b5e','#e8dcc8'],light:38,contrast:62,detail:55,saturation:31,description:'Diagonale Linien · feine Texturen · mittlerer Kontrast'}}

export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 const token=process.env.AI_GATEWAY_API_KEY||req.headers['x-vercel-oidc-token']||process.env.VERCEL_OIDC_TOKEN
 // Preview deployments only: one sample design, to check the gateway without the studio.
 if(req.method==='GET'&&req.query.probe==='1'&&process.env.VERCEL_ENV==='preview'){
  const t=Date.now()
  try{const spec=await compose(read(req.query.profile?{...SAMPLE,profile:JSON.parse(req.query.profile)}:SAMPLE),token);return res.status(200).json({model:MODEL,ms:Date.now()-t,spec})}
  catch(e){return res.status(502).json({token:!!token,error:e.message,status:e.status,detail:e.detail})}
 }
 if(req.method!=='POST')return res.status(405).end()
 if(req.headers.origin!=='https://'+req.headers.host)return res.status(403).end()
 if(!token)return res.status(503).json({error:'AI nicht eingerichtet'})
 if(JSON.stringify(req.body||{}).length>4000)return res.status(413).end()
 if(busy(String(req.headers['x-real-ip']||req.headers['x-forwarded-for']||'')))return res.status(429).json({error:'Kurz durchatmen, gleich geht es weiter.'})
 const data=read(req.body)
 for(let attempt=0;attempt<2;attempt++){
  try{return res.status(200).json({spec:await compose(data,token)})}
  catch(e){console.error('ai-design',e.message,e.status,e.detail);if(e.status&&e.status!==422)break}
 }
 return res.status(502).json({error:'Die AI ist gerade nicht erreichbar.'})
}
