// HT-Demucs exported waveform-to-waveform graph. Pinned ONNX artifact and checksum.
// Source: https://huggingface.co/StemSplitio/htdemucs-onnx (MIT model card).
import * as ort from "/ort/ort.wasm.min.mjs";
const MODEL="https://huggingface.co/StemSplitio/htdemucs-onnx/resolve/d54ed9eb60e258ea82131c6ee14578628816456a/htdemucs_fp16weights.onnx";
const SHA="d05c269d0178d2a72ad484b10b11dd370193fc923201c3b27a99f848745db70a";
const SEG=343980, OVERLAP=Math.floor(SEG/4), STEP=SEG-OVERLAP;
ort.env.wasm.numThreads=1;
ort.env.wasm.wasmPaths=new URL("/ort/",self.location.origin).href;
ort.env.wasm.proxy=false;
async function separate(left,right){
  if(left.length!==right.length||left.length<1||left.length>44100*60)throw Error("Unsupported audio length.");
  self.postMessage({status:"Downloading and verifying the 166 MB model…"});
  const response=await fetch(MODEL);
  if(!response.ok)throw Error("Model download failed (HTTP "+response.status+").");
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==165612636)throw Error("Unexpected model size.");
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
  if(hash!==SHA)throw Error("Model checksum mismatch.");
  self.postMessage({status:"Loading HT-Demucs on your device…"});
  const session=await ort.InferenceSession.create(new Uint8Array(bytes),{executionProviders:["wasm"],graphOptimizationLevel:"all"});
  try{
    const n=left.length, outputs=Array.from({length:8},()=>new Float32Array(n));
    const weight=new Float32Array(n), input=new Float32Array(SEG*2);
    const chunks=Math.max(1,Math.ceil((n-SEG)/STEP)+1);
    for(let i=0;i<chunks;i++){
      const start=i*STEP,end=Math.min(n,start+SEG),len=end-start;
      input.fill(0);input.set(left.subarray(start,end));input.set(right.subarray(start,end),SEG);
      self.postMessage({status:"Separating locally · chunk "+(i+1)+"/"+chunks});
      const tensor=new ort.Tensor("float32",input,[1,2,SEG]);
      const result=await session.run({mix:tensor});
      const stems=result.stems;
      if(!stems||stems.dims.join(",")!=="1,4,2,343980"||!(stems.data instanceof Float32Array))throw Error("Unexpected model output.");
      const a=stems.data;
      for(let j=0;j<len;j++){
        const rampIn=i===0?1:Math.min(1,(j+1)/OVERLAP);
        const rampOut=i===chunks-1?1:Math.min(1,(SEG-j)/OVERLAP);
        const w=Math.min(rampIn,rampOut);
        weight[start+j]+=w;
        for(let s=0;s<8;s++){
          const value=a[s*SEG+j]; if(!Number.isFinite(value))throw Error("Invalid model sample.");
          outputs[s][start+j]+=value*w;
        }
      }
      tensor.dispose();stems.dispose();
    }
    for(const channel of outputs)for(let i=0;i<n;i++)channel[i]/=Math.max(weight[i],1e-8);
    self.postMessage({status:"Complete",stems:outputs.map(v=>v.buffer)},outputs.map(v=>v.buffer));
  }finally{await session.release();}
}
self.onmessage=async e=>{
  try {await separate(new Float32Array(e.data.left),new Float32Array(e.data.right));}
  catch(e){self.postMessage({error:e instanceof Error?e.message:"Browser separation failed."});}
};
