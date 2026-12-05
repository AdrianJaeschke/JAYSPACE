// The AI art director's pattern spec: which layers the model may ask for and how far each value goes.
// The API cleans every model reply and the studio cleans every stored spec, so neither a model nor a
// crafted memory link can draw outside these limits. Plain data, no code: runs in the browser and in Node.

export const KINDS=['waves','rings','dots','arcs','blobs','rays','strokes','photo']
export const BLENDS=['normal','multiply','screen','overlay']

// Per kind: [field, min, max, default]. Values from 0 to 1 are mapped to sizes by ai-pattern.js.
export const FIELDS={
 waves:[['angle',0,180,30],['spacing',0,1,.4],['amplitude',0,1,.5],['frequency',0,1,.4],['drift',0,1,.3]],
 rings:[['x',0,1,.5],['y',0,1,.5],['spacing',0,1,.4],['wobble',0,1,.4],['lobes',2,9,4],['squash',0,1,.5]],
 dots:[['spacing',0,1,.4],['size',0,1,.5],['jitter',0,1,.2],['variation',0,1,.3],['angle',0,180,0]],
 arcs:[['cell',0,1,.4],['weight',0,1,.4],['turns',0,1,.5]],
 blobs:[['count',1,12,4],['size',0,1,.5],['softness',0,1,.5],['spread',0,1,.6]],
 rays:[['x',0,1,.5],['y',0,1,.5],['count',6,64,24],['twist',-1,1,0],['width',0,1,.5]],
 strokes:[['count',10,400,120],['length',0,1,.4],['weight',0,1,.3],['angle',0,180,45],['spread',0,1,.3]],
 photo:[]
}
const WHOLE=new Set(['lobes','count']),HEX=/^#[0-9a-f]{6}$/i

const num=(v,lo,hi,d)=>{v=typeof v==='number'?v:typeof v==='string'&&v.trim()?Number(v):NaN;return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d}
const int=(v,lo,hi,d)=>Math.round(num(v,lo,hi,d))
const text=(v,n)=>typeof v==='string'?[...v.replace(/[\u0000-\u001f\u007f<>]/g,' ').replace(/\s+/g,' ').trim()].slice(0,n).join(''):''

// Returns a safe copy of spec, or null when too little of it is usable.
export function clean(spec){
 if(!spec||typeof spec!=='object')return null
 const palette=(Array.isArray(spec.palette)?spec.palette:[]).filter(c=>typeof c==='string'&&HEX.test(c)).slice(0,5).map(c=>c.toLowerCase())
 if(palette.length<3)return null
 const layers=[];let photos=0
 for(const l of Array.isArray(spec.layers)?spec.layers.slice(0,6):[]){
  if(!l||typeof l!=='object'||!KINDS.includes(l.kind)||layers.length>=5)continue
  if(l.kind==='photo'&&photos++)continue
  const out={kind:l.kind}
  for(const [k,lo,hi,d] of FIELDS[l.kind])out[k]=WHOLE.has(k)?int(l[k],lo,hi,d):num(l[k],lo,hi,d)
  const colors=(Array.isArray(l.colors)?l.colors:[]).slice(0,6).map(i=>int(i,0,palette.length-1,0))
  out.colors=colors.length?colors:[1]
  out.opacity=num(l.opacity,0,1,1);out.reveal=num(l.reveal,0,1,0)
  out.blend=BLENDS.includes(l.blend)?l.blend:'normal'
  layers.push(out)
 }
 if(!layers.some(l=>l.kind!=='photo'))return null
 const word=text(spec.word,12).toLocaleUpperCase('de').replace(/[^\p{L}\p{N} ]/gu,'').trim()
 return {v:1,title:text(spec.title,40),reading:text(spec.reading,240),word,palette,
  ground:int(spec.ground,0,palette.length-1,0),layers,seed:int(spec.seed,1,4294967295,1)}
}

// A short code that names one spec, printed as "Unikat" so every design can be told apart.
export function unique(spec){
 let h=2166136261
 for(const ch of JSON.stringify(spec))h=Math.imul(h^ch.codePointAt(0),16777619)>>>0
 return h.toString(36).toUpperCase().padStart(6,'0').slice(-6)
}
