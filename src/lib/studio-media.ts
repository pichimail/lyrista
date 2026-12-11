const DB = "lyrista-studio-media-v1";
function openMedia(): Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,1);
    req.onupgradeneeded=()=>req.result.createObjectStore("audio");
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
export async function saveMedia(id:string, file:Blob) {
  const db=await openMedia();
  try { await new Promise<void>((resolve,reject)=>{
    const tx=db.transaction("audio","readwrite");
    tx.oncomplete=()=>resolve(); tx.onerror=()=>reject(tx.error); tx.onabort=()=>reject(tx.error);
    tx.objectStore("audio").put(file,id);
  }); } finally {db.close();}
}
export async function readMedia(id:string):Promise<Blob|undefined> {
  const db=await openMedia();
  try {return await new Promise((resolve,reject)=>{
    const req=db.transaction("audio","readonly").objectStore("audio").get(id);
    req.onsuccess=()=>resolve(req.result instanceof Blob?req.result:undefined); req.onerror=()=>reject(req.error);
  });} finally {db.close();}
}
