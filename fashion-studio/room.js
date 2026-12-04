// Clockwise wall bays, with three framed views on the entrance wall.
export const bays=[7,0,1,2,-1,3,-2,4,-1,5,-1,6]
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export function wall(index,tee,title,accent){
 const c=document.createElement('canvas');c.width=c.height=600
 const g=c.getContext('2d')
 let seed=13+index,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
 function type(str,x,y,size,color,max=530){g.fillStyle=color;g.textAlign='center';g.font='900 '+size+'px Archivo, sans-serif';g.fillText(str,x,y,max)}
 rect(0,0,600,600,'#1a1720')
 for(let y=0;y<600;y+=60)for(let x=-(y%120?80:0);x<600;x+=160){
 const n=38+Math.round(rand()*12)
 rect(x+1,y+1,158,58,'rgb('+n+','+(n-3)+','+(n+3)+')');rect(x+1,y+1,158,2,'#45414a')
 }
 for(let j=0;j<30000;j++)rect(rand()*600,rand()*600,rand()*3,2,rand()<.5?'#ffffff0c':'#00000022')
 const beam=g.createRadialGradient(300,105,15,300,175,365)
 beam.addColorStop(0,'#ffe5b55c');beam.addColorStop(1,'#17111a00');rect(0,0,600,600,beam)
 for(let x of [0,567]){
 rect(x,0,33,600,'#100e15');rect(x+3,0,26,600,'#3f3b3d');rect(x+7,0,17,600,'#1f1d24')
 for(let y=28;y<600;y+=91)rect(x+14,y,5,5,'#736f66')
 }
 rect(0,0,600,41,'#110f17');rect(0,10,600,4,'#574758');rect(0,558,600,42,'#110f17')
 rect(0,565,600,4,'#db2458');rect(0,570,600,2,'#6d102c')
 rect(193,26,214,26,'#08090c');g.shadowBlur=19;g.shadowColor='#fff9cf';rect(201,34,198,10,'#fffde3');g.shadowBlur=0
 if(index>=0){
 rect(111,98,393,397,'#00000094');rect(102,87,396,400,'#100d12')
 rect(105,90,390,394,'#776b65');rect(109,94,382,386,'#211e21')
 rect(117,102,366,370,accent);rect(120,105,360,364,'#131116')
 g.drawImage(tee,146,113,308,344)
 type('0'+(index+1)+'   /   '+title.toUpperCase(),300,530,22,'#fff5de')
 }else{
 type(index===-2?'JAY':'JS',300,264,138,'#e8eb49')
 type(index===-2?'SPACE':'→',300,373,114,'#e8eb49')
 type('MEMORIES TO WEAR',300,442,25,'#ffefdf')
 }
 return c
}
export function cast(x,y,angle){
 const dx=Math.sin(angle),dy=-Math.cos(angle)
 return ray(x,y,dx,dy)
}
function ray(x,y,dx,dy){
 const tx=dx>0?(12-x)/dx:dx<0?-x/dx:Infinity
 const ty=dy>0?(12-y)/dy:dy<0?-y/dy:Infinity
 const d=Math.min(tx,ty),wall=tx<ty?(dx>0?1:3):(dy>0?2:0)
 const u=clamp([x+dx*d,y+dy*d,12-x-dx*d,12-y-dy*d][wall],0,11.9999)/4
 return {d,wall,index:bays[wall*3+Math.floor(u)],u:u%1}
}
export function room(canvas,textures){
 const g=canvas.getContext('2d',{alpha:false})
 const pos={x:3.7,y:6.45,a:.345}
 let pixels,W,H,F
 function size(w,h){
 const scale=Math.min(1,870/w,620/h)
 W=canvas.width=Math.round(w*scale);H=canvas.height=Math.round(h*scale)
 F=Math.min(W*.74,H*.96);if(W<H)F=Math.min(H*.76,W*1.08)
 pixels=g.createImageData(W,H);g.imageSmoothingEnabled=false
 }
 function hit(x,y){
 const offset=(x-.5)*W/F
 const h=cast(pos.x,pos.y,pos.a+Math.atan(offset))
 return h.u>.166&&h.u<.834&&Math.abs(y-.5)*H*h.d/Math.hypot(1,offset)/F<1.34?h.index:-1
 }
 function draw(bob=0){
 const dx=Math.sin(pos.a),dy=-Math.cos(pos.a),hor=Math.floor(H*.5+bob*H),data=pixels.data
 for(let j=0;j<H;j++){
 const floor=j>hor,d=2*F/Math.max(1,Math.abs(j-hor))
 if(d>18)continue
 const step=d/F
 let x=pos.x+d*dx+dy*step*W/2,y=pos.y+d*dy-dx*step*W/2
 for(let i=0;i<W;i++,x-=dy*step,y+=dx*step){
 const a=x-Math.floor(x),b=y-Math.floor(y),p=(j*W+i)*4
 const seam=a<.015||b<.015,light=floor?false:((a<.075&&Math.floor(x)%4===2)||(b<.075&&Math.floor(y)%4===2))
 const near=Math.min(x,y,12-x,12-y)
 const strip=floor&&Math.abs(near-.44)<.035
 const shade=(seam?10:(floor?34:18)+(((x*27|0)^(y*83|0))&7)+((Math.floor(x)+Math.floor(y))&1)*6)/(1+d*.11)
 data[p]=strip?233:light?210:shade+(floor?38/(1+near*near*4):0)
 data[p+1]=strip?32:light?199:shade*.92
 data[p+2]=strip?99:light?156:shade*1.15+3;data[p+3]=255
 }
 }
 g.putImageData(pixels,0,0)
 for(let i=0;i<W;i++){
 const k=(i-W/2)/F,h=ray(pos.x,pos.y,dx-dy*k,dy+dx*k),height=4*F/h.d
 const top=Math.floor(hor-height/2),len=Math.ceil(height)+1
 g.drawImage(textures.get(h.index),Math.floor(h.u*600),0,1,600,i,top,1,len)
 g.fillStyle='rgba(10,5,17,'+clamp((h.d-3)*.042,0,.59)+')';g.fillRect(i,top,1,len)
 }
 }
 function step(fwd,strafe,turn,dt){
 pos.a+=turn*dt*1.85
 const s=Math.sin(pos.a),c=Math.cos(pos.a),v=dt*3.3/Math.max(1,Math.hypot(fwd,strafe))
 pos.x=clamp(pos.x+(fwd*s+strafe*c)*v,.7,11.3)
 pos.y=clamp(pos.y+(-fwd*c+strafe*s)*v,.7,11.3)
 }
 return {pos,size,draw,step,hit}
}
