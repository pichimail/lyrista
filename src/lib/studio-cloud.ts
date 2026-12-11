import { z } from "zod";

export const assetIdSchema = z.string().uuid();
export const projectIdSchema = z.string().uuid();
export const MAX_ASSET_BYTES = 100 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 500 * 1024 * 1024;
export const MAX_ASSETS = 100;
export const mediaPath = (userId:number, id:string) => "users/" + userId + "/studio/" + id;
export const assetRoute = (id:string) => "/api/studio/assets/" + id;
const note = z.object({ pitch:z.number().int().min(0).max(127), start:z.number().finite().min(0), end:z.number().finite().min(0), velocity:z.number().finite().min(0).max(1) }).refine(n=>n.end>n.start);
const clip = z.object({id:z.string().min(1).max(100),kind:z.enum(["audio","midi"]),name:z.string().max(300),start:z.number().finite().min(0),offset:z.number().finite().min(0),duration:z.number().finite().positive(),source:z.string().max(300).optional(),notes:z.array(note).max(20000).optional(),gain:z.number().finite().min(0).max(10),fadeIn:z.number().finite().min(0),fadeOut:z.number().finite().min(0),rate:z.number().finite().min(.1).max(8),transpose:z.number().finite().min(-48).max(48)});
const track = z.object({id:z.string().min(1).max(100),name:z.string().max(300),kind:z.enum(["audio","midi"]),color:z.string().max(50),gain:z.number().finite(),pan:z.number().finite().min(-1).max(1),mute:z.boolean(),solo:z.boolean(),fx:z.object({lpf:z.number().finite(),hpf:z.number().finite(),reverb:z.number().finite(),delay:z.number().finite(),chorus:z.number().finite(),phaser:z.number().finite(),drive:z.number().finite(),comp:z.number().finite()}),clips:z.array(clip).max(1000)});
export const projectDocument = z.object({name:z.string().min(1).max(300),bpm:z.number().min(30).max(300),snap:z.enum(["off","bar","1/4","1/8","1/16"]),loop:z.object({on:z.boolean(),start:z.number().finite().min(0),end:z.number().finite().min(0)}),tracks:z.array(track).max(100)});
export function sameOrigin(req:Request) {
  const origin=req.headers.get("origin");
  if(!origin)return false;
  const configured=process.env.NEXT_PUBLIC_SITE_URL;
  return origin === new URL(req.url).origin || Boolean(configured && origin === new URL(configured).origin);
}
