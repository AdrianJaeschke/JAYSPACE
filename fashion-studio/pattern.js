export function pattern(g,s,photo){
 const {seed,energy,density,style,palette,profile}=s
 let x=seed>>>0;const rand=()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}
 const [angle,detail,contrast,mood]=profile
 const turn=angle*Math.PI/180+(rand()-.5)*.95,phase=rand()*Math.PI*2
 const curve=energy*.49+4,period=43+rand()*47,step=29-density*.195
 const inks=[palette[0],palette[1],palette[0],palette[2],palette[1],palette[2],palette[0],mood===4?'#151020':'#fff6df']
 const offset=Math.floor(rand()*7),curl=.16+rand()*.5+detail*.003
 g.save();g.translate(240,285);g.rotate(turn);g.lineJoin='round';g.lineCap='round'
 function pen(i){
 const a=inks[((i+offset)%8+8)%8]
 g.strokeStyle=g.fillStyle=a
 g.globalAlpha=photo?1-s.mix*.01*(.1+.9*Math.pow(Math.abs(Math.sin(i*.275+phase)),6)):1
 }
 function line(i,u){return i*step+curve*(Math.sin(u/period+phase+i*.13)+curl*Math.sin(u/29-i*.09+phase)+.19*Math.sin(u/13+phase))}
 if(style===0){
 for(let i=-62;i<=62;i++){
 pen(i);g.beginPath()
 for(let u=-420;u<=420;u+=4)g.lineTo(u,line(i,u))
 for(let u=420;u>=-420;u-=4)g.lineTo(u,line(i+1,u)+.4)
 g.fill()
 if(i%3===0){g.lineWidth=1.2;g.strokeStyle='#fff8e6';g.stroke()}
 }
 }else if(style===1){
 g.translate(100*(rand()-.5),140*(rand()-.5))
 const lobes=3+Math.floor(rand()*5)
 for(let i=0;i<660/step;i++){
 pen(i);g.lineWidth=step*(.84+.2*Math.sin(i*.61));g.beginPath()
 for(let j=0;j<=240;j++){
 let a=j*Math.PI/120,r=i*step+(.35*curve*Math.sin(lobes*a+phase+i*.14)+curve*.66*Math.sin(3*a-phase))*Math.min(1,i*.24)
 g.lineTo(Math.cos(a)*r,Math.sin(a)*r*.92)
 }
 g.closePath();g.stroke()
 }
 }else if(style===2){
 const cell=step*1.43
 for(let i=-32;i<32;i++)for(let j=-32;j<32;j++){
 const v=Math.sin(i*.31+phase)+Math.cos(j*.43)+Math.sin((j-i)*curl)
 pen(Math.floor(v*3)+i);g.save();g.translate(i*cell,j*cell)
 g.rotate(Math.PI*.5*Math.floor(v*energy*.035+4));g.lineWidth=cell*(.25+contrast*.004)
 g.beginPath();g.arc(-cell/2,-cell/2,cell*.6,0,Math.PI*.5);g.stroke();g.restore()
 }
 }else{
 for(let i=-55;i<=55;i++){
 pen(i)
 for(let u=-405;u<408;u+=step*.46){
 const y=line(i,u),w=step*(.12+.38*(.5+.5*Math.sin(u/32+phase+i*.47)))
 g.beginPath();g.ellipse(u,y,w,w*(1.25+detail*.008),Math.sin(y/47+phase),0,Math.PI*2);g.fill()
 }}
 }
 g.restore()
}
