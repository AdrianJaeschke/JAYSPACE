// A 4x4 self-organising map trained on colour, contrast and axial gradient features.
const clamp=x=>Math.max(0,Math.min(1,x))
const hex=v=>'#'+v.slice(0,3).map(x=>Math.round(clamp(x)*255).toString(16).padStart(2,'0')).join('')
const dist=(a,b)=>a.reduce((s,v,i)=>s+(v-b[i])**2,0)
export const moods=['Still','Warm','Verspielt','Intensiv','Melancholisch','Klar']
export function analyse(photo,canvas){
 const n=80;canvas.width=canvas.height=n
 const g=canvas.getContext('2d',{willReadFrequently:true});g.drawImage(photo,0,0,n,n)
 const px=g.getImageData(0,0,n,n).data,L=[],rows=[]
 let sum=0,sq=0,dx=0,dy=0,edges=0,seed=2166136261
 for(let i=0;i<n*n;i++){
 const p=i*4,l=(.2126*px[p]+.7152*px[p+1]+.0722*px[p+2])/255
 L.push(l);sum+=l;sq+=l*l;seed=Math.imul(seed^Math.round(l*255),16777619)>>>0
 }
 for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
 const i=y*n+x,p=i*4,a=L[i+1]-L[i-1],b=L[i+n]-L[i-n],r=Math.hypot(a,b)
 const u=(b*b-a*a)/(r+.0001),v=-2*a*b/(r+.0001)
 dx+=u;dy+=v;edges+=r
 rows.push([px[p]/255,px[p+1]/255,px[p+2]/255,.66*r,.44*u,.44*v])
 }
 const nodes=Array.from({length:16},(_,i)=>rows[(i*337+211)%rows.length].slice())
 function best(v){let k=0,m=100;for(let i=0;i<16;i++){let d=dist(v,nodes[i]);if(d<m){m=d;k=i}}return k}
 for(let j=0;j<5500;j++){
 const v=rows[(j*1853+13)%rows.length],b=best(v),f=1-j/5500
 for(let k=0;k<16;k++){
 const d=(k%4-b%4)**2+((k>>2)-(b>>2))**2
 const rate=(.04+.36*f)*Math.exp(-d/(.19+4*f*f))
 if(rate>.0001)for(let i=0;i<6;i++)nodes[k][i]+=rate*(v[i]-nodes[k][i])
 }}
 const counts=nodes.map(()=>0);for(let row of rows)counts[best(row)]++
 const clusters=nodes.map((node,i)=>({node,rgb:node.slice(0,3),weight:counts[i]/rows.length}))
 const avg=fn=>clusters.reduce((s,x)=>s+fn(x)*x.weight,0)
 const sat=x=>Math.max(...x.rgb)-Math.min(...x.rgb)
 const saturation=avg(sat),warmth=avg(x=>x.rgb[0]-x.rgb[2])
 const light=sum/(n*n),contrast=clamp(Math.sqrt(Math.max(0,sq/(n*n)-light**2))*3.4)
 const detail=clamp(.5*edges/rows.length*4+.5*avg(x=>x.node[3])*6)
 const direction=Math.round((.5*Math.atan2(dy,dx)/Math.PI+1)*180)%180
 const coherence=Math.hypot(dx,dy)/(edges+.00001)
 const selected=[]
 for(let i=0;i<3;i++){
 const score=x=>(.06+x.weight)**.55*(1+sat(x)*2.5)*(i?Math.min(...selected.map(t=>dist(t.rgb,x.rgb))):1)
 selected.push(clusters.slice().sort((a,b)=>score(b)-score(a))[0])
 }
 const palette=selected.map(x=>hex(x.rgb))
 if(dist(selected[0].rgb,selected[1].rgb)<.055)palette[1]=light>.5?'#191724':'#e9e2d4'
 if(dist(selected[0].rgb,selected[2].rgb)<.02)palette[2]=light>.5?'#827d77':'#8e8b98'
 // An editable aesthetic reading of the learned palette, not a prediction about people.
 const signal=[light,contrast,saturation,clamp(.5+warmth),detail]
 const refs=[[.72,.32,.15,.48,.18],[.61,.55,.34,.72,.38],[.7,.68,.62,.51,.54],[.43,.91,.43,.46,.78],[.29,.51,.19,.39,.33],[.55,.7,.34,.46,.52]]
 const mood=refs.map((r,i)=>[dist(r,signal),i]).sort((a,b)=>a[0]-b[0])[0][1]
 const line=coherence<.09?'Freie Konturen':direction<23||direction>157?'Horizontale Linien':direction>67&&direction<113?'Vertikale Linien':'Diagonale Linien'
 const description=line+' · '+(detail>.55?'feine Texturen':detail>.27?'wechselnde Dichte':'große Flächen')+' · '+(contrast>.7?'starker':contrast>.4?'mittlerer':'sanfter')+' Kontrast'
 return {saturation,seed,palette,description,mood,direction,detail:Math.round(detail*100),contrast:Math.round(contrast*100),light:Math.round(light*100),style:coherence>.23?2:detail>.55?3:light<.4?1:0}
}
