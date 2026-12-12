import fs from 'node:fs/promises';
const m=JSON.parse(await fs.readFile(new URL('./astrofox.plugin.json',import.meta.url),'utf8'));
const source=await fs.readFile(new URL('./index.js',import.meta.url),'utf8');
const {default:createPlugin}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
async function runTests(createPlugin,m){
 function check(v,msg){if(!v)throw Error(msg);}
 let ops=[];
 const ctx=new Proxy({}, {get(t,k){return t[k]??((...args)=>{check(!args.some(v=>typeof v==="number"&&!Number.isFinite(v)),"nonfinite "+k);ops.push([k,...args]);});},set(t,k,v){t[k]=v;return true;}});
 let closed=0,resolveSlow;
 const mockImage={width:400,height:200,close(){closed++;}};
 const plugin=createPlugin({properties:m.defaultProperties,seed:1,decodeImage:d=>d.endsWith("AAAA")?new Promise(r=>resolveSlow=r):Promise.resolve(mockImage)});
 const c={width:0,height:0,getContext:()=>ctx};plugin.init({canvas:c});
 const zero=new Float32Array(512),strong=new Float32Array(512).fill(.65),bass=new Float32Array(512);bass.fill(.85,1,11);
 function draw(fft,time=1.75){ops=[];const dims=plugin.render({fft,volume:0,time,seed:42});check(dims.width===960&&dims.height===960,"dimensions");return JSON.stringify(ops);}
 const quiet=draw(zero),loud=draw(strong);check(quiet!==loud&&loud===draw(strong)&&quiet===draw(undefined),"audio/determinism/missing FFT");
 const b1=draw(bass,1),b2=draw(bass,2.1);check(b1!==b2,"roaming animation");
 // Outer contour must expand in every quadrant on bass-only input.
 function quadrants(fft){draw(fft,1);const q=[0,0,0,0];for(const o of ops.filter(o=>o[0]==="quadraticCurveTo").slice(0,240)){const [,x,y]=o;const i=(x<0?1:0)+(y<0?2:0);q[i]=Math.max(q[i],Math.hypot(x,y));}return q;}
 const q0=quadrants(zero),q1=quadrants(bass);check(q1.every((r,i)=>r>q0[i]+8),"bass does not reach all quadrants");
 plugin.update({crownMode:true});check(draw(bass,1)!==b1,"crown mode");
 plugin.update({particles:0});draw(strong);check(!ops.some(o=>o[0]==="arc"),"particle toggle");
 plugin.update({imageData:"data:image/png;base64,AAAA"});await Promise.resolve();
 plugin.update({imageData:"data:image/png;base64,BBBB",imageZoom:1.3,imageX:.5});await Promise.resolve();await Promise.resolve();await Promise.resolve();await Promise.resolve();
 resolveSlow({width:100,height:100,close(){closed++;}});await Promise.resolve();await Promise.resolve();await Promise.resolve();
 draw(strong);const image=ops.find(o=>o[0]==="drawImage");check(image&&image[1]===mockImage&&ops.some(o=>o[0]==="clip"),"image loading, clipping or stale decode");
 check(image[4]>image[5],"aspect ratio");check(closed===1,"stale image resource");
 plugin.update({imageData:""});draw(strong);check(!ops.some(o=>o[0]==="drawImage")&&closed===2,"clear image");
 plugin.dispose();
 for(const [k,v] of Object.entries(m.controls)){check(k in m.defaultProperties,"missing "+k);if(v.type==="number")check(m.defaultProperties[k]>=v.min&&m.defaultProperties[k]<=v.max,"range "+k);}
 return {quadrantsQuiet:q0.map(Math.round),quadrantsBass:q1.map(Math.round),checks:"audio, determinism, roaming, all quadrants, crown, particles, image crop, stale decode, clear, controls"};
}
console.log(await runTests(createPlugin,m));
