/* Local monophonic pitch detection (YIN-style difference function). No model or network. */
function detectNotes(samples, rate) {
  const windowSize=1024, hop=320, minLag=Math.floor(rate/1100), maxLag=Math.min(400,Math.ceil(rate/55));
  const d=new Float64Array(maxLag+1), notes=[];
  let active=null;
  const flush=()=>{if(active && active.end-active.start>=0.075)notes.push(active); active=null;};
  for(let offset=0;offset+windowSize+maxLag<samples.length;offset+=hop){
    let energy=0;for(let i=0;i<windowSize;i++)energy+=samples[offset+i]**2;
    const rms=Math.sqrt(energy/windowSize), time=offset/rate;
    let pitch=null;
    if(rms>=0.009){
      let running=0;d[0]=1;
      for(let lag=1;lag<=maxLag;lag++){let sum=0;for(let i=0;i<windowSize;i+=2){const delta=samples[offset+i]-samples[offset+i+lag];sum+=delta*delta;}running+=sum;d[lag]=running>0?sum*lag/running:1;}
      for(let lag=minLag;lag<maxLag-1;lag++){if(d[lag]<0.16){while(lag<maxLag-1&&d[lag+1]<d[lag])lag++;const a=d[lag-1],b=d[lag],c=d[lag+1],den=2*(a-2*b+c);const delta=den?Math.max(-.5,Math.min(.5,(a-c)/den)):0;const p=Math.round(69+12*Math.log2(rate/(lag+delta)/440));if(p>=21&&p<=108)pitch=p;break;}}
    }
    if(pitch===null){flush();continue;}
    if(active?.pitch===pitch){active.end=time+hop/rate;continue;}
    flush();active={pitch,start:time,end:time+hop/rate,velocity:Math.min(0.95,Math.max(0.15,rms*3))};
  }
  flush();return notes;
}
if(typeof self!=="undefined")self.onmessage=({data})=>{try{self.postMessage({notes:detectNotes(new Float32Array(data.buffer),data.rate)});}catch(e){self.postMessage({error:String(e)});}};
if(typeof module!=="undefined")module.exports={detectNotes};
