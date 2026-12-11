import { join } from "node:path";
import { stat } from "node:fs/promises";
import { head } from "@vercel/blob";
import { mediaPath } from "./studio-cloud";
export function storageMode(): "blob"|"disk"|null {
  return process.env.BLOB_READ_WRITE_TOKEN?"blob":process.env.LYRISTA_MEDIA_DIR&&!process.env.VERCEL?"disk":null;
}
export function diskPath(userId:number,id:string) {
  if(storageMode()!=="disk")throw Error("Disk media storage not enabled");
  return join(process.env.LYRISTA_MEDIA_DIR!,mediaPath(userId,id));
}
export async function verifyStoredAsset(userId:number,id:string,pathname:string,reservedBytes:number) {
  if(pathname!==mediaPath(userId,id))return false;
  try {
    const mode=storageMode();
    const size=mode==="blob"?(await head(pathname)).size:mode==="disk"?(await stat(diskPath(userId,id))).size:0;
    return size>0&&size<=reservedBytes;
  }catch{return false;}
}
