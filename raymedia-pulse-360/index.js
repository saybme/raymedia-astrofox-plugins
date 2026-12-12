// Raymedia Pulse 360 v0.3.0 — offline image data, deterministic audio-reactive canvas.
export default function createPlugin({properties,seed=1,decodeImage}){
 const N=240,TAU=Math.PI*2;
 const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const num=(v,d)=>Number.isFinite(Number(v))?Number(v):d;
 const fract=x=>x-Math.floor(x);
 const hash=x=>fract(Math.sin(x*127.1+311.7)*43758.5453123);
 const mix=(a,b,t)=>a+(b-a)*t;
 const ease=x=>x*x*(3-2*x);
 const color=(x,d)=>/^#[0-9a-f]{6}$/i.test(String(x))?String(x):d;
 const distance=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
 const bell=(a,b,w)=>Math.exp(-.5*(distance(a,b)/w)**2);
 let p={...properties},canvas,ctx,bitmap=null,source=null,loadToken=0,dead=false;
 // Local data only: no URL fetching, no network permission. Limit decode size.
 async function decode(data){
  const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/i.exec(data);
  if(!match||match[2].length>2000000)throw Error("Invalid or oversized image data");
  const raw=atob(match[2]),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  const image=await createImageBitmap(new Blob([bytes],{type:"image/"+match[1].toLowerCase()}));
  if(image.width>4096||image.height>4096){image.close();throw Error("Image dimensions exceed limit");}
  return image;
 }
 function syncImage(){
  const next=String(p.imageData||"").trim();
  if(next===source)return;
  source=next;const token=++loadToken;
  if(bitmap){bitmap.close?.();bitmap=null;}
  if(!next||!/^data:image\/(?:png|jpeg|webp);base64,/i.test(next)||next.length>2000100)return;
  Promise.resolve().then(()=> (decodeImage||decode)(next)).then(img=>{
   if(dead||token!==loadToken){img.close?.();return;}
   if(img.width>0&&img.height>0)bitmap=img;else img.close?.();
  }).catch(()=>{ /* Invalid images fall back to the selected center color. */ });
 }
 function read(fft,f){
  if(!fft?.length)return 0;
  const k=cl((f-20)/6480)*(fft.length-1),i=Math.floor(k);
  return cl(mix(num(fft[i],0),num(fft[Math.min(i+1,fft.length-1)],0),k-i));
 }
 function band(fft,lo,hi){
  let sum=0;for(let i=0;i<12;i++)sum+=read(fft,lo*Math.pow(hi/lo,i/11));return sum/12;
 }
 function trace(radii,reverse=false){
  const pts=Array.from({length:N},(_,i)=>{const j=reverse?(N-i)%N:i,a=j*TAU/N-Math.PI/2;return [Math.cos(a)*radii[j],Math.sin(a)*radii[j]]});
  const last=pts[N-1],first=pts[0];
  ctx.moveTo((last[0]+first[0])/2,(last[1]+first[1])/2);
  for(let i=0;i<N;i++){const a=pts[i],b=pts[(i+1)%N];ctx.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);}
  ctx.closePath();
 }
 function shape(r){ctx.beginPath();trace(r);}
 function annulus(outer,inner){ctx.beginPath();trace(outer);trace(inner,true);}
 function roaming(a,clock,s,width){
  const step=Math.floor(clock),blend=ease(fract(clock));let total=0;
  for(let j=0;j<4;j++){
   const k=s*17.73+j*147.11;
   const from=hash(k+step*31.7)*TAU,to=hash(k+(step+1)*31.7)*TAU;
   const a0=from+distance(to,from)*blend;
   const strength=mix(.45+.55*hash(k+step*13.9+7),.45+.55*hash(k+(step+1)*13.9+7),blend);
   total+=strength*bell(a,a0,width*(.72+.35*hash(k+93)));
  }
  return 1-Math.exp(-1.25*total);
 }
 return {
 init({canvas:c}){canvas=c;ctx=c.getContext("2d");syncImage();},
 update(next){p={...p,...next};syncImage();},
 render(frame){
  const w=Math.round(cl(num(p.width,960),128,2048)),h=Math.round(cl(num(p.height,960),128,2048));
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  const half=Math.min(w,h)/2,u=half/480,t=num(frame.time,0),motion=t*cl(num(p.motion,.65),0,2);
  const s=num(frame.seed,num(seed,1)),travel=cl(num(p.bassTravel,1.1),0,3),clock=t*travel;
  const sensitivity=cl(num(p.sensitivity,1.45),.1,3),amplitude=cl(num(p.amplitude,1.55),0,2.2);
  const impact=cl(num(p.bassPulse,.85),0,1.5),chaos=cl(num(p.chaos,.8)),spread=cl(num(p.layerSpread,.84),0,1.5);
  const glow=cl(num(p.glow,.78)),thick=cl(num(p.thickness,7),1,14)*u,peakWidth=cl(num(p.peakSpread,.53),.15,1);
  const core=color(p.colorCore,"#FFFFFF"),ribbons=[color(p.colorOuter,"#FF426B"),color(p.colorRibbon,"#9264FF"),color(p.colorMid,"#19D8FF")];
  const fft=frame.fft,vol=cl(num(frame.volume,0));
  const bass=cl(band(fft,30,140)*sensitivity),low=cl(band(fft,140,450)*sensitivity),mid=cl(band(fft,450,2300)*sensitivity),air=cl(band(fft,2300,6400)*sensitivity);
  const energy=cl(.56*bass+.28*low+.13*mid+.03*air);
  const base=half*(cl(num(p.radius,.49),.15,.65)+bass*impact*.025);
  const available=Math.max(half*.075,half*.89-base),rim=[],layers=[[],[],[]];
  const phase=hash(s+31)*TAU,rotate=motion*.55+phase;
  for(let i=0;i<N;i++){
   const a=i*TAU/N,signed=a>Math.PI?a-TAU:a;
   const folded=(1-Math.cos(a-rotate))/2;
   const f=40*Math.pow(150,folded);
   const spectral=cl((.6*read(fft,f)+.2*read(fft,f*.82)+.2*read(fft,f*1.22))*sensitivity);
   const roamingZone=roaming(a,clock,s,.17+.38*peakWidth);
   const lobe1=(.5+.5*Math.cos(a*5+phase+motion*.9));
   const lobe2=(.5+.5*Math.cos(a*9-phase-motion*.63));
   const local=(.28+.38*lobe1+.20*lobe2+.14*spectral);
   const crown=bell(a,.50,.15+.30*peakWidth)+bell(a,-.50,.15+.30*peakWidth);
   const allRing=.20*energy+.20*spectral*local+.14*low*lobe1+.06*mid*lobe2+.32*bass*impact*mix(.55,roamingZone,chaos)+.055*air*lobe2;
   const topOnly=(.09*energy+.37*crown*(.62*bass+.38*low)*impact+.04*spectral);
   const amount=half*amplitude*(p.crownMode?topOnly:allRing);
   // Compress peaks smoothly before the layer boundary; no hard flat-topping.
   const deform=available*(1-Math.exp(-amount/available));
   const rr=base+deform*cl(num(p.rimMotion,.035));
   rim.push(rr);
   // Draw ordered nested layers; each one has a different flowing contour.
   let inner=rr;
   for(let j=2;j>=0;j--){
    const depth=3-j;
    const wave=.89+.11*Math.cos(a*(4+depth*2)+phase+motion*(.8+depth*.23)+depth);
    const target=base+deform*(.48+depth*.19)*wave;
    const space=half*spread*(.0035+.011*energy+.006*bass*(p.crownMode?cl(crown):roamingZone));
    const gap=Math.min(space,Math.max(0,(half*.91-inner)/(depth===1?3:depth===2?2:1)));
    inner=Math.min(half*.91,Math.max(inner+gap,target+gap*depth));
    layers[j].push(inner);
   }
  }
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);ctx.lineJoin="round";ctx.lineCap="round";
  for(let j=0;j<3;j++){
   shape(layers[j]);ctx.strokeStyle=ribbons[j];ctx.shadowColor=ribbons[j];ctx.shadowBlur=0;
   if(glow>0){ctx.globalAlpha=(.10+.16*energy)*glow;ctx.lineWidth=(13+12*glow)*u;ctx.shadowBlur=26*u*glow;ctx.stroke();ctx.shadowBlur=0;}
   annulus(layers[j],rim);ctx.fillStyle=ribbons[j];ctx.globalAlpha=.88-j*.04;ctx.fill("evenodd");
   shape(layers[j]);ctx.globalAlpha=.92;ctx.lineWidth=(1.9+(2-j)*.55)*u;ctx.stroke();
  }
  if(p.disc!==false){shape(rim);ctx.fillStyle=color(p.discColor,"#101014");ctx.globalAlpha=cl(num(p.discOpacity,1));ctx.fill();}
  if(bitmap){
   ctx.save();shape(rim);ctx.clip();ctx.globalAlpha=cl(num(p.imageOpacity,1));
   const radius=Math.max(...rim),diameter=2*radius;
   const scale=Math.max(diameter/bitmap.width,diameter/bitmap.height)*cl(num(p.imageZoom,1),1,3);
   const iw=bitmap.width*scale,ih=bitmap.height*scale;
   // Position within available crop area; never expose an empty edge.
   const x=-iw/2+cl(num(p.imageX,0),-1,1)*Math.max(0,(iw-diameter)/2);
   const y=-ih/2+cl(num(p.imageY,0),-1,1)*Math.max(0,(ih-diameter)/2);
   ctx.drawImage(bitmap,x,y,iw,ih);ctx.restore();
  }
  shape(rim);ctx.strokeStyle=core;ctx.shadowColor=core;
  if(glow>0){ctx.globalAlpha=.28*glow;ctx.shadowBlur=(12+13*bass)*u*glow;ctx.lineWidth=thick*2.7;ctx.stroke();ctx.shadowBlur=0;}
  ctx.globalAlpha=1;ctx.lineWidth=thick;ctx.stroke();
  const intensity=cl(num(p.particles,.42)),count=Math.round(cl(num(p.particleCount,100),0,180)),sizing=cl(num(p.sparkSize,1.05),.2,2);
  if(intensity>0)for(let i=0;i<count;i++){
   const k=i+s*31.1,a=hash(k+5)*TAU-Math.PI/2,ix=Math.round(((a+Math.PI/2+TAU)%TAU)/TAU*N)%N;
   const life=fract(hash(k+11)+motion*(.10+hash(k+31)*.17));
   const start=layers[0][ix]+half*.012,r=Math.min(half*.975,start+life*half*(.08+.12*energy));if(r<start)continue;
   const alpha=cl(intensity*(.16+.48*energy+.16*vol)*Math.sin(Math.PI*life));
   const size=u*sizing*(.5+hash(k+19)*1.9)*(1+.5*bass);
   ctx.fillStyle=i%4===0?ribbons[i%3]:core;ctx.globalAlpha=alpha;ctx.beginPath();ctx.arc(Math.cos(a)*r,Math.sin(a)*r,size,0,TAU);ctx.fill();
  }
  ctx.restore();return {width:w,height:h};
 },
 dispose(){dead=true;loadToken++;bitmap?.close?.();bitmap=null;canvas=null;ctx=null;}
 };
}
