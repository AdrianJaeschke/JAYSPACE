// Choose one high-information patch per band along the long image axis.
export function suggest(img,sample){
 const n=60;sample.width=sample.height=n
 const g=sample.getContext('2d');g.drawImage(img,0,0,n,n)
 const d=g.getImageData(0,0,n,n).data,wide=img.width>img.height
 return [0,1,2].map(i=>{
 let top=-1,point=[.5,.5]
 for(let a=i*20+6;a<=i*20+14;a+=2)for(let b=12;b<=48;b+=3){
 let x=wide?a:b,y=wide?b:a,score=0
 for(let u=x-5;u<=x+5;u++)for(let v=y-5;v<=y+5;v++){
 let p=(v*n+u)*4
 for(let k=p;k<p+3;k++)score+=Math.abs(d[k]-d[k+4])+Math.abs(d[k]-d[k+4*n])
 }
 score=(score+1)*(1-.33*Math.abs(b-30)/18)
 if(score>top){point=[x/n,y/n];top=score}
 }
 return point
 })
}
export function crop(img,point,i,progress=.5){
 const {width:w,height:h}=img
 const side=Math.min(w,h,Math.max(1,Math.round(Math.min(w,h)*(point[2]||[.48,.56,.68][i])*(1.06-.12*progress))))
 const xy=(p,n)=>Math.max(0,Math.min(n-side,Math.round(p*n-side/2)))
 return [xy(point[0],w),xy(point[1],h),side,side]
}
