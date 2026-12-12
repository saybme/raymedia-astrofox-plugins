// Raymedia Pulse 0.1.0 — Astrofox 2.x canvas worker display.
// No dependencies, network access or wall-clock animation.
const TAU = Math.PI * 2;
const clamp = (x, a=0, b=1) => Math.min(b, Math.max(a, x));
const mix = (a,b,t) => a+(b-a)*t;
const fract = x => x-Math.floor(x);
const hash = (x) => fract(Math.sin(x*127.1+311.7)*43758.5453123);
const finite = (x, fallback) => Number.isFinite(Number(x)) ? Number(x) : fallback;
const hex = (x, fallback) => /^#[0-9a-f]{6}$/i.test(String(x)) ? String(x) : fallback;
export default function createPlugin({properties, seed=1}) {
  let p = {...properties}, canvas, ctx;
  const N=160;
  let shape=new Float32Array(N), bands=new Float32Array(N);
  function read(fft, f) {
    if (!fft || !fft.length) return 0;
    const k=clamp((f-20)/6480)*(fft.length-1), i=Math.floor(k);
    return clamp(mix(finite(fft[i],0),finite(fft[Math.min(i+1,fft.length-1)],0),k-i));
  }
  function path(radii) {
    // Closed quadratic spline, including the seam at the top.
    const pts=radii.map((r,i)=>[Math.cos(i*TAU/N-Math.PI/2)*r,Math.sin(i*TAU/N-Math.PI/2)*r]);
    const last=pts[N-1], first=pts[0];
    ctx.beginPath(); ctx.moveTo((last[0]+first[0])/2,(last[1]+first[1])/2);
    for(let i=0;i<N;i++){const a=pts[i],b=pts[(i+1)%N];ctx.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);}
    ctx.closePath();
  }
  return {
    init({canvas:c}){canvas=c;ctx=c.getContext('2d');},
    update(next){p={...p,...next};},
    render(frame){
      const w=Math.round(clamp(finite(p.width,960),128,2048)),h=Math.round(clamp(finite(p.height,960),128,2048));
      if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
      const half=Math.min(w,h)/2, unit=half/480;
      const t=finite(frame.time,0)*clamp(finite(p.motion,.45),0,2);
      const sensitivity=clamp(finite(p.sensitivity,1.45),.1,3);
      const amp=clamp(finite(p.amplitude,.68),0,1.3);
      const pulse=clamp(finite(p.bassPulse,.32));
      const spread=clamp(finite(p.layerSpread,.55));
      const glow=clamp(finite(p.glow,.65));
      const thick=clamp(finite(p.thickness,5),1,14)*unit;
      const colors=[hex(p.colorOuter,'#A6553D'),hex(p.colorMid,'#E9AA68'),hex(p.colorCore,'#FFF3E3')];
      const fft=frame.fft;
      const bass=clamp((read(fft,45)+read(fft,70)+read(fft,100)+read(fft,135))/4*sensitivity);
      const vol=clamp(finite(frame.volume,0));
      const base=half*(clamp(finite(p.radius,.48),.15,.65)+bass*pulse*.12);
      for(let i=0;i<N;i++){
        const u=i/N;
        // Low frequencies at top, rising frequencies down both sides.
        const fpos=p.mirror===false ? u : Math.abs(Math.sin(Math.PI*u));
        const f=40*Math.pow(150,fpos);
        const v=read(fft,f)*.54+read(fft,f*.89)*.23+read(fft,f*1.12)*.23;
        bands[i]=Math.pow(clamp(v*sensitivity),1.65);
      }
      for(let i=0;i<N;i++){
        const a=i*TAU/N;
        const b=bands[i]*.52+(bands[(i+1)%N]+bands[(i+N-1)%N])*.19+(bands[(i+2)%N]+bands[(i+N-2)%N])*.05;
        const envelope=.35+.65*Math.pow((1+Math.cos(a))/2,1.4);
        const ripple=(.86+.14*Math.cos(a*8-t*3));
        shape[i]=b*envelope*ripple;
      }
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);
      ctx.lineJoin='round';ctx.lineCap='round';
      // Outer warm aura and two independently offset contours.
      for(let layer=0;layer<3;layer++){
        const k=2-layer;
        const rr=Array.from(shape,(v,i)=>{
          const a=i*TAU/N;
          const offset=k*spread*half*(.014+.075*v);
          const drift=k*spread*half*.018*v*Math.sin(a*6+t*(1+k*.4)+k);
          return clamp(base+half*.31*amp*v+offset+drift,half*.1,half*.82);
        });
        path(rr);ctx.strokeStyle=colors[layer];
        ctx.shadowColor=colors[layer];ctx.shadowBlur=0;
        if(glow>0){ctx.globalAlpha=(.10+.12*bass)*glow;ctx.lineWidth=thick*(6+k*2)*glow+thick;ctx.stroke();
          ctx.globalAlpha=.22*glow;ctx.lineWidth=thick*(2.5+k)*glow+thick;ctx.stroke();}
        ctx.globalAlpha=layer===2?1:layer===1?.79:.58;ctx.lineWidth=thick*(layer===2?1:.8);ctx.stroke();
      }
      // Procedural particles: deterministic positions and lifetimes, audio-driven expansion.
      const intensity=clamp(finite(p.particles,.35));
      const count=Math.round(clamp(finite(p.particleCount,90),0,180));
      const seedNumber=finite(frame.seed,finite(seed,1));
      if(intensity>0 && count>0){
        for(let i=0;i<count;i++){
          const s=i+seedNumber*19.17;
          const a=hash(s+7)*TAU+Math.sin(t*.7+hash(s+2)*TAU)*.08;
          const life=fract(hash(s+13)+t*(.09+hash(s+31)*.17));
          const ix=Math.round(((a+Math.PI/2+TAU)%TAU)/TAU*N)%N;
          const energy=shape[ix];
          const r=Math.min(half*.95,base+half*(.035+energy*amp*.33+life*(.08+.13*bass)));
          const alpha=intensity*(.07+.55*energy+.23*vol)*Math.sin(Math.PI*life);
          const size=(.7+hash(s+20)*2.1)*(1+bass*.55)*unit;
          ctx.globalAlpha=clamp(alpha);ctx.fillStyle=colors[i%3];ctx.beginPath();ctx.arc(Math.cos(a)*r,Math.sin(a)*r,size,0,TAU);ctx.fill();
        }
      }
      ctx.restore();return {width:w,height:h};
    },
    dispose(){canvas=null;ctx=null;}
  };
}
