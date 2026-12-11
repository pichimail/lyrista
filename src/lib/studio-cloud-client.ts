import { upload } from "@vercel/blob/client";
import type { Project } from "@/components/studio/store";
import { readMedia } from "@/lib/studio-media";
import { assetRoute, mediaPath, MAX_ASSET_BYTES } from "@/lib/studio-cloud";
export type CloudProject={id:string;name:string;revision:number;document:Project;updated_at:string};
export async function listCloudProjects():Promise<{projects:CloudProject[];blobEnabled:boolean;storage:"blob"|"disk"|null;userId:number}> {
  const r=await fetch("/api/studio/projects",{cache:"no-store"});
  if(!r.ok)throw Error(r.status===401?"Sign in to save cloud projects.":"Cloud storage is unavailable.");
  return r.json();
}
export async function saveCloudSnapshot(project:Project, current:{id:string;revision:number}|null, onProgress:(m:string)=>void) {
  const account=await listCloudProjects();
  const snapshot=structuredClone(project);
  const uploaded=new Map<string,string>();
  const cacheKey="lyrista:cloud-assets:"+account.userId;
  let previous:Record<string,string>={};
  try {previous=JSON.parse(sessionStorage.getItem(cacheKey)||"{}");}catch{}

  for(const t of snapshot.tracks)for(const c of t.clips){
    if(c.kind!=="audio"||!c.source)continue;
    if(/^\/demo\/[a-z0-9_-]+\.(mp3|wav)$/i.test(c.source)||/^\/api\/studio\/assets\/[0-9a-f-]+$/.test(c.source))continue;
    if(!account.storage)throw Error("Cloud media storage is not configured; local projects remain available.");
    if(uploaded.has(c.source)){c.source=uploaded.get(c.source)!;continue;}
    const cached=previous[c.source];
    if(typeof cached==="string"&&/^\/api\/studio\/assets\/[0-9a-f-]+$/.test(cached)){c.source=cached;continue;}
    const source=c.source;
    let blob:Blob|undefined;
    if(source.startsWith("local:"))blob=await readMedia(source);
    else if(source.startsWith("/api/worker/")||source.startsWith("/demo/")){
      const res=await fetch(source);if(res.ok)blob=await res.blob();
    }
    if(!blob)throw Error("Audio source missing; reimport it before saving.");
    if(blob.size>MAX_ASSET_BYTES)throw Error("An audio source exceeds the 100 MB limit.");
    const id=crypto.randomUUID();
    onProgress("Uploading "+c.name+"…");
    if(account.storage==="disk"){
      const r=await fetch("/api/studio/assets/local?id="+id,{method:"POST",body:new Blob([blob],{type:"application/octet-stream"})});
      if(!r.ok)throw Error("Local media upload failed.");
    }else await upload(mediaPath(account.userId,id),new Blob([blob],{type:"application/octet-stream"}),{access:"private",handleUploadUrl:"/api/studio/assets/token",clientPayload:JSON.stringify({size:blob.size}),contentType:"application/octet-stream",multipart:blob.size>4*1024*1024});
    const route=assetRoute(id);uploaded.set(source,route);c.source=route;
    previous[source]=route;try{sessionStorage.setItem(cacheKey,JSON.stringify(previous));}catch{}
  }
  const response=await fetch("/api/studio/projects",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:current?.id||crypto.randomUUID(),revision:current?.revision||0,document:snapshot})});
  const data=await response.json();
  if(!response.ok)throw Error(data.error||"Cloud save failed.");
  return {id:data.id as string,revision:data.revision as number,snapshot};
}
