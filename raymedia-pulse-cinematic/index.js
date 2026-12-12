// Raymedia Pulse Cinematic 0.2.0
export default function createPlugin({properties,seed=1}){
 const N=240,TAU=Math.PI*2;
 const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const num=(v,d)=>Number.isFinite(Number(v))?Number(v):d;
 const fract=x=>x-Math.floor(x);
 const hash=x=>fract(Math.sin(x*127.1+311.7)*43758.5453123);
 const color=(x,d)=>/^#[0-9a-f]{6}$/i.test(String(x))?String(x):d;
 const gauss=(x,c,s)=>Math.exp(-.5*((x-c)/s)**2);
 let p={...properties},canvas,ctx;
 function read(fft,f){
   if(!fft?.length)return 0;
   const k=cl((f-20)/6480)*(fft.length-1),i=Math.floor(k);
   return cl(num(fft[i],0)*(1-k+i)+num(fft[Math.min(i+1,fft.length-1)],0)*(k-i));
 }
 function band(fft,lo,hi){
   let total=0; for(let i=0;i<9;i++)total+=read(fft,lo*Math.pow(hi/lo,i/8));return total/9;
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
 return {
 init({canvas:c}){canvas=c;ctx=c.getContext("2d");},
 update(next){p={...p,...next};},
 render(frame){
  const w=Math.round(cl(num(p.width,960),128,2048)),h=Math.round(cl(num(p.height,960),128,2048));
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  const half=Math.min(w,h)/2,u=half/480,t=num(frame.time,0)*cl(num(p.motion,.65),0,2);
  const sensitivity=cl(num(p.sensitivity,1.55),.1,3),amplitude=cl(num(p.amplitude,1.04),0,1.3);
  const bassPulse=cl(num(p.bassPulse,.38)),glow=cl(num(p.glow,.78)),spread=cl(num(p.layerSpread,.84));
  const thick=cl(num(p.thickness,8),1,14)*u,crestWidth=cl(num(p.crestWidth,.55),.2,1);
  const core=color(p.colorCore,"#FFFFFF"),ribbons=[color(p.colorOuter,"#FF426B"),color(p.colorRibbon,"#9264FF"),color(p.colorMid,"#19D8FF")];
  const fft=frame.fft,vol=cl(num(frame.volume,0));
  const bass=cl(band(fft,35,135)*sensitivity),low=cl(band(fft,135,440)*sensitivity),mid=cl(band(fft,440,2200)*sensitivity),air=cl(band(fft,2200,6200)*sensitivity);
  const energy=cl(.62*bass+.28*low+.10*mid);
  const base=half*(cl(num(p.radius,.52),.15,.65)+bass*bassPulse*.13);
  const cap=half*.88;
  const rim=[],layers=[[],[],[]],envs=[];
  for(let i=0;i<N;i++){
   const a=i*TAU/N, signed=a>Math.PI?a-TAU:a, x=Math.abs(signed);
   const v=p.mirror===false?signed:x;
   // Two broad, musical crests at the crown rather than a uniform jagged circle.
   const crown=gauss(x,.48,.12+.26*crestWidth)+.38*gauss(x,1.15,.24+.17*crestWidth);
   const f=40*Math.pow(140,cl(x/Math.PI));
   const spectral=cl((.6*read(fft,f)+.2*read(fft,f*.82)+.2*read(fft,f*1.22))*sensitivity);
   const local=.72*energy+.28*spectral;
   const fine=(.55+.45*Math.cos(v*7-t*1.4))*mid*.014+( .5+.5*Math.cos(v*13+t*2))*air*.006;
   const crest=half*amplitude*(.23*crown*Math.pow(local,.88)+fine+.018*spectral*(.3+.7*Math.max(0,Math.cos(a))));
   const rimR=Math.min(cap,base+crest*cl(num(p.rimMotion,.2))+.009*half*amplitude*bass*Math.cos(v*4));
   rim.push(rimR);envs.push(crest);
   for(let j=0;j<3;j++){
    const depth=3-j;
    const wave=1+.09*Math.sin(v*5+t*(.7+depth*.23)+depth*.9);
    const offset=half*spread*(.006*depth+.016*depth*crown*(.15+.85*energy));
    layers[j].push(Math.min(cap+depth*.012*half,Math.max(rimR+.5*u,base+crest*(.65+.19*depth)*spread*wave+offset)));
   }
  }
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);ctx.lineJoin="round";ctx.lineCap="round";
  // Soft wide colored bloom under crisp ribbon silhouettes.
  for(let j=0;j<3;j++){
   shape(layers[j]);ctx.strokeStyle=ribbons[j];ctx.shadowColor=ribbons[j];ctx.shadowBlur=0;
   if(glow>0){ctx.globalAlpha=(.10+.16*energy)*glow;ctx.lineWidth=(13+12*glow)*u;ctx.shadowBlur=26*u*glow;ctx.stroke();ctx.shadowBlur=0;}
   annulus(layers[j],rim);ctx.fillStyle=ribbons[j];ctx.globalAlpha=.88-j*.04;ctx.fill("evenodd");
   shape(layers[j]);ctx.globalAlpha=.92;ctx.lineWidth=(1.9+(2-j)*.55)*u;ctx.stroke();
  }
  // Optional matte disk preserves a clean space for a separate logo layer.
  if(p.disc!==false){shape(rim);ctx.fillStyle=color(p.discColor,"#101014");ctx.globalAlpha=cl(num(p.discOpacity,1));ctx.fill();}
  shape(rim);ctx.strokeStyle=core;ctx.shadowColor=core;
  if(glow>0){ctx.globalAlpha=.28*glow;ctx.shadowBlur=(12+13*bass)*u*glow;ctx.lineWidth=thick*2.7;ctx.stroke();ctx.shadowBlur=0;}
  ctx.globalAlpha=1;ctx.lineWidth=thick;ctx.stroke();
  // Small sparks travel radially outside the ribbon and brighten on attacks.
  const intensity=cl(num(p.particles,.46)),count=Math.round(cl(num(p.particleCount,110),0,180)),sizing=cl(num(p.sparkSize,1.1),.2,2);
  if(intensity>0)for(let i=0;i<count;i++){
   const s=i+num(frame.seed,num(seed,1))*31.1;
   const a=hash(s+5)*TAU-Math.PI/2,ix=Math.round(((a+Math.PI/2+TAU)%TAU)/TAU*N)%N;
   const life=fract(hash(s+11)+t*(.10+hash(s+31)*.17));
   const start=Math.max(rim[ix],...layers.map(l=>l[ix]))+half*.02;
   const r=Math.min(half*.97,start+life*half*(.08+.12*energy));
   if(r<start)continue;
   const alpha=cl(intensity*(.16+.48*energy+.16*vol)*Math.sin(Math.PI*life));
   const size=u*sizing*(.5+hash(s+19)*1.9)*(1+.5*bass);
   ctx.fillStyle=i%4===0?ribbons[i%3]:core;ctx.globalAlpha=alpha;ctx.beginPath();ctx.arc(Math.cos(a)*r,Math.sin(a)*r,size,0,TAU);ctx.fill();
  }
  ctx.restore();return {width:w,height:h};
 },
 dispose(){canvas=null;ctx=null;}
 };
}
