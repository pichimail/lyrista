import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { diskPath, storageMode, verifyStoredAsset } from "@/lib/studio-storage";
import { get } from "@vercel/blob";
import { pool } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { assetIdSchema } from "@/lib/studio-cloud";
export const dynamic="force-dynamic";
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}) {
  const user=await getCurrentUser();
  if(!user)return Response.json({error:"Sign in required"},{status:401});
  if(!storageMode())return Response.json({error:"Cloud media storage is not configured."},{status:503});
  const id=assetIdSchema.safeParse((await params).id);
  if(!id.success)return Response.json({error:"Not found"},{status:404});
  const {rows:[asset]}=await pool.query("select pathname,size_bytes from studio_assets where user_id=$1 and id=$2",[user.id,id.data]);
  if(!asset)return Response.json({error:"Not found"},{status:404});
  try {
    if(storageMode()==="disk"){
      if(!await verifyStoredAsset(user.id,id.data,asset.pathname,asset.size_bytes))return Response.json({error:"Not found"},{status:404});
      const stream=Readable.toWeb(createReadStream(diskPath(user.id,id.data))) as ReadableStream<Uint8Array>;
      return new Response(stream,{headers:{"Content-Type":"application/octet-stream","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
    }
    const blob=await get(asset.pathname,{access:"private"});
    if(!blob||blob.statusCode!==200)return Response.json({error:"Not found"},{status:404});
    return new Response(blob.stream,{headers:{"Content-Type":"application/octet-stream","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  }catch{return Response.json({error:"Media unavailable"},{status:503});}
}
