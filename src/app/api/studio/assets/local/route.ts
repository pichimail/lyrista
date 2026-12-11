import { createWriteStream } from "node:fs";
import { mkdir, unlink } from "node:fs/promises";
import { dirname } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { pool } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { assetIdSchema, mediaPath, sameOrigin, MAX_ASSET_BYTES, MAX_TOTAL_BYTES, MAX_ASSETS } from "@/lib/studio-cloud";
import { diskPath, storageMode } from "@/lib/studio-storage";
export const dynamic="force-dynamic";
export async function POST(req:Request) {
  if(storageMode()!=="disk")return Response.json({error:"Local storage is not configured"},{status:503});
  if(!sameOrigin(req))return Response.json({error:"Invalid origin"},{status:403});
  const user=await getCurrentUser();if(!user)return Response.json({error:"Sign in required"},{status:401});
  const id=assetIdSchema.safeParse(new URL(req.url).searchParams.get("id"));
  const size=Number(req.headers.get("content-length"));
  if(!id.success||!req.body||!Number.isSafeInteger(size)||size<1||size>MAX_ASSET_BYTES)return Response.json({error:"Invalid upload"},{status:400});
  const pathname=mediaPath(user.id,id.data), path=diskPath(user.id,id.data);
  const conn=await pool.connect();
  try{
    await conn.query("BEGIN");await conn.query("select pg_advisory_xact_lock($1)",[user.id]);
    const {rows:[q]}=await conn.query("select count(*)::int as count, coalesce(sum(size_bytes),0)::float8 as bytes from studio_assets where user_id=$1",[user.id]);
    if(q.count>=MAX_ASSETS||q.bytes+size>MAX_TOTAL_BYTES)throw Error("Quota");
    await conn.query("insert into studio_assets(id,user_id,pathname,mime,size_bytes) values($1,$2,$3,$4,$5)",[id.data,user.id,pathname,"application/octet-stream",size]);
    await conn.query("COMMIT");
  }catch{await conn.query("ROLLBACK");return Response.json({error:"Quota exceeded or asset exists"},{status:409});}finally{conn.release();}
  let opened=false;
  try{
    await mkdir(dirname(path),{recursive:true,mode:0o700});
    let received=0;
    const bound=new Transform({transform(chunk,_,cb){received+=chunk.length;if(received>size)cb(Error("Too large"));else cb(null,chunk);}});
    const out=createWriteStream(path,{flags:"wx",mode:0o600});
    out.on("open",()=>{opened=true;});
    await pipeline(Readable.fromWeb(req.body as Parameters<typeof Readable.fromWeb>[0]),bound,out);
    if(received!==size)throw Error("Incomplete upload");
    return Response.json({id:id.data});
  }catch{
    if(opened)await unlink(path).catch(()=>{});
    await pool.query("delete from studio_assets where user_id=$1 and id=$2",[user.id,id.data]);
    return Response.json({error:"Upload failed"},{status:500});
  }
}
