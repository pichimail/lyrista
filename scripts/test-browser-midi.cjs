const assert=require('node:assert/strict');
const {detectNotes}=require('../public/browser-midi-worker.js');
const rate=16000, a=new Float32Array(rate*2);
for(let i=0;i<a.length;i++){const f=i<rate?440:261.6256;a[i]=0.4*Math.sin(2*Math.PI*f*i/rate);}
const n=detectNotes(a,rate);
assert(n.some(x=>x.pitch===69)); assert(n.some(x=>x.pitch===60)); assert.equal(detectNotes(new Float32Array(rate),rate).length,0);
console.log('Browser MIDI DSP test: A4, C4 and silence passed');
