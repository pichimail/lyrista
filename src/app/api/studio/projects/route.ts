import { storageMode, verifyStoredAsset } from "@/lib/studio-storage";
import { pool } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { assetIdSchema, projectIdSchema, projectDocument, sameOrigin } from "@/lib/studio-cloud";
import { z } from "zod";

export const dynamic="force-dynamic";
const incoming=z.object({id:projectIdSchema,revision:z.number().int().nonnegative(),document:projectDocument});
export async function GET() {
  const user=await getCurrentUser();
  if(!user)return Response.json({error:"Sign in required"},{status:401});
  const result=await pool.query("select id,name,revision,document,updated_at from studio_projects where user_id=$1 order by updated_at desc limit 50",[user.id]);
  return Response.json({projects:result.rows,blobEnabled:Boolean(process.env.BLOB_READ_WRITE_TOKEN),storage:storageMode(),userId:user.id},{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(req:Request) {
  if(!sameOrigin(req))return Response.json({error:"Invalid origin"},{status:403});
  const user=await getCurrentUser();
  if(!user)return Response.json({error:"Sign in required"},{status:401});
  const raw=await req.text();
  if(raw.length>2_000_000)return Response.json({error:"Project too large"},{status:413});
  let value;
  try{value=incoming.parse(JSON.parse(raw));}catch{return Response.json({error:"Invalid project"},{status:400});}
  // Only bundled demo media or authenticated, user-owned private assets can appear in cloud snapshots.
  const assetIds=new Set<string>();
  for(const t of value.document.tracks)for(const c of t.clips) {
    if(c.kind!=="audio")continue;
    if(!c.source)return Response.json({error:"Missing audio source"},{status:400});
    if(/^\/demo\/[a-z0-9_-]+\.(mp3|wav)$/i.test(c.source))continue;
    const m=/^\/api\/studio\/assets\/([0-9a-f-]+)$/.exec(c.source);
    if(!m||!assetIdSchema.safeParse(m[1]).success)return Response.json({error:"Upload local audio before saving"},{status:400});
    assetIds.add(m[1]);
  }
  for(const id of assetIds) {
    const {rows:[asset]}=await pool.query("select pathname,size_bytes from studio_assets where user_id=$1 and id=$2",[user.id,id]);
    if(!asset||!await verifyStoredAsset(user.id,id,asset.pathname,asset.size_bytes))return Response.json({error:"Asset unavailable or incomplete"},{status:400});
  }
  const conn=await pool.connect();
  try {
    await conn.query("BEGIN");
    await conn.query("select pg_advisory_xact_lock($1)",[user.id]);
    const {rows:[existing]}=await conn.query("select revision from studio_projects where user_id=$1 and id=$2",[user.id,value.id]);
    if((existing?.revision||0)!==value.revision){await conn.query("ROLLBACK");return Response.json({error:"Cloud project changed; reopen it before saving."},{status:409});}
    if(!existing){const {rows:[q]}=await conn.query("select count(*)::int as count from studio_projects where user_id=$1",[user.id]);if(q.count>=50){await conn.query("ROLLBACK");return Response.json({error:"Project quota exceeded"},{status:409});}}
    const revision=value.revision+1;
    await conn.query("insert into studio_projects(id,user_id,name,document,revision) values($1,$2,$3,$4,$5) on conflict(user_id,id) do update set name=excluded.name,document=excluded.document,revision=excluded.revision,updated_at=now()",[value.id,user.id,value.document.name,JSON.stringify(value.document),revision]);
    await conn.query("COMMIT");
    return Response.json({id:value.id,revision});
  }catch{await conn.query("ROLLBACK");return Response.json({error:"Could not save project"},{status:500});}finally{conn.release();}
}
