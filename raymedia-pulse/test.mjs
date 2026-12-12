import assert from 'node:assert/strict';
import fs from 'node:fs';
import createPlugin from './index.js';
const m=JSON.parse(fs.readFileSync(new URL('./astrofox.plugin.json',import.meta.url)));
assert.equal(m.api,1); assert.equal(m.audio.fft.bins,256);
for(const [k,v] of Object.entries(m.controls)){assert.ok(k in m.defaultProperties);if(v.type==='number')assert.ok(m.defaultProperties[k]>=v.min&&m.defaultProperties[k]<=v.max);}
let ops=[];
const ctx=new Proxy({}, {get(t,k){return t[k]??((...args)=>{assert.ok(args.every(a=>typeof a!=='number'||Number.isFinite(a)));ops.push([k,...args]);});},set(t,k,v){t[k]=v;return true;}});
const canvas={width:0,height:0,getContext:()=>ctx};const plugin=createPlugin({properties:m.defaultProperties,seed:1});plugin.init({canvas});
function draw(fft,volume=0){ops=[];const dims=plugin.render({time:2,seed:7,fft,volume});assert.equal(dims.width,960);assert.equal(dims.height,960);return JSON.stringify(ops);}
const quiet=draw(new Float32Array(256));const active=draw(new Float32Array(256).fill(.7),.6);assert.notEqual(quiet,active);assert.equal(active,draw(new Float32Array(256).fill(.7),.6));assert.equal(quiet,draw(undefined));
plugin.update({particles:0});draw(new Float32Array(256));assert.equal(ops.filter(x=>x[0]==='arc').length,0);plugin.dispose();console.log('PASS: manifest, render calls, audio response, determinism, missing FFT, particle toggle');
