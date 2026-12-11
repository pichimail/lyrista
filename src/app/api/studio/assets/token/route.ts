import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { pool } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { assetIdSchema, MAX_ASSET_BYTES, MAX_TOTAL_BYTES, MAX_ASSETS, mediaPath, sameOrigin } from "@/lib/studio-cloud";
export const dynamic="force-dynamic";
export async function POST(req:Request) {
  if(!process.env.BLOB_READ_WRITE_TOKEN)return Response.json({error:"Cloud media storage is not configured."},{status:503});
  try {
    const body=await req.json() as HandleUploadBody;
    const result=await handleUpload({body,request:req,onBeforeGenerateToken:async(pathname,payload)=>{
      const user=await getCurrentUser();
      if(!user || !sameOrigin(req))throw Error("Unauthorized");
      const id=assetIdSchema.parse(pathname.split("/").pop());
      if(pathname!==mediaPath(user.id,id))throw Error("Invalid path");
      const size=Number(JSON.parse(payload||"{}").size);
      if(!Number.isSafeInteger(size)||size<1||size>MAX_ASSET_BYTES)throw Error("Invalid size");
      const conn=await pool.connect();
      try {
        await conn.query("BEGIN");
        await conn.query("select pg_advisory_xact_lock($1)",[user.id]);
        const {rows:[quota]}=await conn.query("select count(*)::int as count, coalesce(sum(size_bytes),0)::float8 as bytes from studio_assets where user_id=$1",[user.id]);
        if(quota.count>=MAX_ASSETS||quota.bytes+size>MAX_TOTAL_BYTES)throw Error("Cloud media quota exceeded");
        await conn.query("insert into studio_assets(id,user_id,pathname,mime,size_bytes) values($1,$2,$3,$4,$5)",[id,user.id,pathname,"application/octet-stream",size]);
        await conn.query("COMMIT");
      }catch(e){await conn.query("ROLLBACK");throw e;}finally{conn.release();}
      return {allowedContentTypes:["application/octet-stream"],maximumSizeInBytes:size,validUntil:Date.now()+10*60*1000,addRandomSuffix:false,allowOverwrite:false};
    }});
    return Response.json(result);
  } catch {return Response.json({error:"Upload not authorized or storage quota exceeded."},{status:400});}
}
