"use client";
import { useEffect, useRef, useState } from "react";
import { Midi } from "@tonejs/midi";
import { downloadBlob, type MidiNote } from "@/lib/audio";
import { AppButton } from "../kit";

/** Browser-only, monophonic MIDI extraction. The polyphonic Basic Pitch pipeline stays on CPU worker. */
export function BrowserMidi({file}:{file:File|undefined}) {
  const [state,setState]=useState<"idle"|"running"|"done"|"error">("idle");
  const [message,setMessage]=useState("");
  const notes=useRef<MidiNote[]>([]);
  const worker=useRef<Worker|null>(null);
  const generation=useRef(0);
  useEffect(()=>{generation.current++;worker.current?.terminate();worker.current=null;notes.current=[];setState("idle");setMessage("");return()=>{generation.current++;worker.current?.terminate();};},[file]);
  const run=async()=>{
    if(!file||state==="running")return;
    const token=++generation.current;setState("running");setMessage("Decoding audio locally…");
    try{
      if(file.size>50*1024*1024)throw Error("Choose an audio file under 50 MB.");
      const context=new AudioContext();let decoded:AudioBuffer;
      try{decoded=await context.decodeAudioData(await file.arrayBuffer());}finally{await context.close();}
      if(decoded.duration>120)throw Error("Choose a solo track under two minutes.");
      const rate=16000,offline=new OfflineAudioContext(1,Math.max(1,Math.ceil(decoded.duration*rate)),rate);
      const source=offline.createBufferSource();source.buffer=decoded;source.connect(offline.destination);source.start();
      const rendered=await offline.startRendering();if(token!==generation.current)return;
      const data=rendered.getChannelData(0).slice();const w=new Worker("/browser-midi-worker.js");worker.current=w;
      setMessage("Detecting monophonic notes on this device…");
      w.onmessage=(e:MessageEvent<{notes?:MidiNote[];error?:string}>)=>{w.terminate();if(token!==generation.current)return;worker.current=null;if(e.data.error){setMessage(e.data.error);setState("error");return;}notes.current=e.data.notes??[];setMessage(`${notes.current.length} notes detected`);setState("done");};
      w.onerror=()=>{w.terminate();if(token===generation.current){worker.current=null;setState("error");setMessage("Local pitch detection failed.");}};
      w.postMessage({buffer:data.buffer,rate},[data.buffer]);
    }catch(e){if(token===generation.current){setState("error");setMessage(e instanceof Error?e.message:"Audio decoding failed.");}}
  };
  const save=()=>{const midi=new Midi();const track=midi.addTrack();for(const n of notes.current)track.addNote({midi:n.pitch,time:n.start,duration:n.end-n.start,velocity:n.velocity});const bytes=midi.toArray();downloadBlob(new Blob([new Uint8Array(bytes)],{type:"audio/midi"}),`${file?.name.replace(/\.[^.]+$/,"")??"track"}.mid`);};
  return <div className="mt-4 border-t border-line-dark pt-3"><p className="mb-2 text-[12px] text-cream-100/70">Browser MIDI · solo voice or instrument (monophonic)</p><div className="flex flex-wrap gap-2"><AppButton tone="outline" size="sm" disabled={!file||state==="running"} onClick={()=>void run()}>Extract MIDI locally</AppButton>{state==="running"&&<AppButton tone="outline" size="sm" onClick={()=>{generation.current++;worker.current?.terminate();worker.current=null;setState("idle");setMessage("Cancelled");}}>Cancel</AppButton>}{state==="done"&&notes.current.length>0&&<AppButton tone="outline" size="sm" onClick={save}>Download MIDI</AppButton>}</div><p role="status" className="mt-2 text-[11.5px] text-cream-100/55">{message||"No upload, model download or API key. Full-mix/polyphonic MIDI requires Basic Pitch."}</p></div>;
}
