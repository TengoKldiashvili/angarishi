import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../chatgpt-auth';
import { applyAction,emptyState } from '../../../lib/accounting';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(request:Request){const user=await getChatGPTUser();if(!user)return json({error:'შესვლა აუცილებელია'},401);const db=env.DB!;const id=new URL(request.url).searchParams.get('company');
 if(id){const row=await db.prepare('SELECT * FROM companies WHERE id=? AND owner_id=?').bind(id,user.userId).first();if(!row)return json({error:'კომპანია ვერ მოიძებნა'},404);return json({company:{id:row.id,name:row.name,taxId:row.tax_id,version:row.version},state:JSON.parse(String(row.state))})}
 return json({companies:(await db.prepare('SELECT id,name,tax_id AS taxId FROM companies WHERE owner_id=? ORDER BY created_at DESC').bind(user.userId).all()).results});
}
export async function POST(request:Request){const user=await getChatGPTUser();if(!user)return json({error:'შესვლა აუცილებელია'},401);
 const origin=request.headers.get('origin');if(!origin||origin!==new URL(request.url).origin)return json({error:'მოთხოვნის წყარო არასწორია'},403);
 try{const raw=await request.text();if(raw.length>1500000)return json({error:'მოთხოვნა მეტისმეტად დიდია'},413);const body=JSON.parse(raw);const db=env.DB!;const now=new Date().toISOString();
 if(body.action==='company'){const name=String(body.name??'').trim(),taxId=String(body.taxId??'').trim();if(name.length<2||name.length>160||!/^\d{9}$/.test(taxId))return json({error:'მიუთითე სახელი და 9-ნიშნა კომპანიის საიდენტიფიკაციო კოდი'},400);const existing=await db.prepare('SELECT id FROM companies WHERE owner_id=? AND tax_id=?').bind(user.userId,taxId).first();if(existing)return json({error:'ეს კომპანია უკვე დამატებულია'},409);const id=crypto.randomUUID();await db.prepare('INSERT INTO companies (id,owner_id,name,tax_id,state,version,created_at) VALUES (?,?,?,?,?,0,?)').bind(id,user.userId,name,taxId,JSON.stringify(emptyState()),now).run();return json({id})}
 const row=await db.prepare('SELECT * FROM companies WHERE id=? AND owner_id=?').bind(body.companyId,user.userId).first();if(!row)return json({error:'კომპანია ვერ მოიძებნა'},404);if(row.version!==body.version)return json({error:'მონაცემები განახლდა. განაახლე გვერდი და სცადე ხელახლა.'},409);
 const next=applyAction(JSON.parse(String(row.state)),body.action,body,crypto.randomUUID(),now);
 const result=await db.prepare('UPDATE companies SET state=?,version=version+1 WHERE id=? AND owner_id=? AND version=?').bind(JSON.stringify(next),body.companyId,user.userId,body.version).run();if(result.meta.changes!==1)return json({error:'მონაცემები განახლდა. სცადე ხელახლა.'},409);return json({ok:true});
 }catch(error){return json({error:error instanceof Error?error.message:'მოთხოვნა ვერ შესრულდა'},400)}
}
