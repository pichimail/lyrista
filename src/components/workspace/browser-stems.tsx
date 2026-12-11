"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppButton } from "../kit";
import { downloadBlob, encodeWav } from "@/lib/audio";
import { saveMedia } from "@/lib/studio-media";

const names=["drums","bass","other","vocals"] as const;
type Stem={name:string;blob:Blob;duration:number};
export function BrowserStems({file}:{file:File|undefined}) {
  const router=useRouter();
  const worker=useRef<Worker|null>(null), generation=useRef(0);
  const [running,setRunning]=useState(false),[status,setStatus]=useState("Four stems · on-device WASM · first run downloads 166 MB of model weights."),[stems,setStems]=useState<Stem[]>([]);
  useEffect(()=>{generation.current++;worker.current?.terminate();worker.current=null;setStems([]);setRunning(false);setStatus("Four stems · on-device WASM · first run downloads 166 MB of model weights.");return()=>{generation.current++;worker.current?.terminate();};},[file]);
  const cancel=()=>{generation.current++;worker.current?.terminate();worker.current=null;setRunning(false);setStatus("Cancelled.");};
  const run=async()=>{
    if(!file||running)return;
    const g=++generation.current;setRunning(true);setStems([]);setStatus("Decoding audio on this device…");
    try{
      if(file.size>40*1024*1024)throw Error("Choose a file under 40 MB.");
      const context=new AudioContext();let decoded:AudioBuffer;
      try{decoded=await context.decodeAudioData(await file.arrayBuffer());}finally{await context.close();}
      if(decoded.duration>60)throw Error("Browser separation supports clips up to 60 seconds. Use the CPU worker for longer songs.");
      const offline=new OfflineAudioContext(2,Math.max(1,Math.ceil(decoded.duration*44100)),44100);
      const source=offline.createBufferSource();source.buffer=decoded;source.connect(offline.destination);source.start();
      const resampled=await offline.startRendering();
      if(g!==generation.current)return;
      const left=resampled.getChannelData(0).slice(),right=resampled.getChannelData(1).slice();
      const w=new Worker("/browser-stems-worker.mjs",{type:"module"});worker.current=w;
      w.onmessage=(e:MessageEvent<{status?:string;error?:string;stems?:ArrayBuffer[]}>)=>{
        if(g!==generation.current)return;
        if(e.data.error){w.terminate();worker.current=null;setRunning(false);setStatus(e.data.error);return;}
        if(e.data.status)setStatus(e.data.status);
        if(e.data.stems){
          try{
            const data=e.data.stems;
            if(data.length!==8)throw Error("Invalid stem output.");
            setStems(names.map((name,i)=>{
              const l=new Float32Array(data[i*2]),r=new Float32Array(data[i*2+1]);
              const audio=new AudioBuffer({numberOfChannels:2,length:l.length,sampleRate:44100});
              audio.copyToChannel(l,0);audio.copyToChannel(r,1);
              return {name,blob:encodeWav(audio),duration:audio.duration};
            }));setStatus("Four AI-separated stems ready. Audio never left this device.");
          }catch(e){setStatus(e instanceof Error?e.message:"Could not encode stems.");}
          finally{w.terminate();worker.current=null;setRunning(false);}
        }
      };
      w.onerror=()=>{w.terminate();if(g===generation.current){worker.current=null;setRunning(false);setStatus("Local ONNX inference failed. Try a shorter clip or the CPU worker.");}};
      w.postMessage({left:left.buffer,right:right.buffer},[left.buffer,right.buffer]);
    }catch(e){if(g===generation.current){setRunning(false);setStatus(e instanceof Error?e.message:"Could not decode audio.");}}
  };
  const openStudio=async()=>{
    try{
      setStatus("Saving stems to local Studio storage…");
      const tracks=await Promise.all(stems.map(async s=>{const id="local:"+crypto.randomUUID();await saveMedia(id,s.blob);return {id,name:s.name,duration:s.duration};}));
      sessionStorage.setItem("lyrista:browser-stems",JSON.stringify({name:file?.name||"Browser stems",tracks}));router.push("/studio?browserStems=1");
    }catch(e){setStatus(e instanceof Error?e.message:"Could not store stems.");}
  };
  return <div className="mt-4 border-t border-line-dark pt-3">
    <p className="mb-2 text-[12px] text-cream-100/70">Browser stems · HT-Demucs (ONNX / WASM)</p>
    <div className="flex flex-wrap gap-2">
      <AppButton tone="outline" size="sm" disabled={!file||running} onClick={()=>void run()}>Separate stems locally</AppButton>
      {running&&<AppButton tone="outline" size="sm" onClick={cancel}>Cancel separation</AppButton>}
      {stems.map(s=><AppButton key={s.name} tone="outline" size="sm" onClick={()=>downloadBlob(s.blob,s.name+".wav")}>Download {s.name}</AppButton>)}
      {!!stems.length&&<AppButton tone="outline" size="sm" onClick={()=>void openStudio()}>Open stems in Studio</AppButton>}
    </div>
    <p role="status" className="mt-2 text-[11.5px] text-cream-100/55">{status}</p>
  </div>;
}
