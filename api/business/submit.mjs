import { createHash, timingSafeEqual } from 'node:crypto';
import { shopifyClient,syncBusinessDraft } from '../../lib/shopify-sync.mjs';
const digest=s=>createHash('sha256').update(s).digest();
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'method_not_allowed'});}
 const key=process.env.XI_ADMIN_SUBMISSION_KEY;
 if(!key||key.length<32)return res.status(503).json({error:'submission_not_configured'});
 if(!timingSafeEqual(digest(String(req.headers.authorization??'')),digest('Bearer '+key)))return res.status(401).json({error:'unauthorized'});
 if(String(req.headers['content-type']??'').split(';')[0].trim().toLowerCase()!=='application/json')return res.status(415).json({error:'json_required'});
 let input=req.body;
 try{
 if(typeof input==='string'){if(Buffer.byteLength(input)>16384)return res.status(413).json({error:'body_too_large'});input=JSON.parse(input);}
 if(Buffer.byteLength(JSON.stringify(input??null))>16384)return res.status(413).json({error:'body_too_large'});
 }catch{return res.status(400).json({error:'invalid_json'});}
 try{
 const graphql=shopifyClient({shop:process.env.SHOPIFY_SHOP_DOMAIN,token:process.env.SHOPIFY_ADMIN_ACCESS_TOKEN,version:process.env.SHOPIFY_API_VERSION||'2026-10'});
 const result=await syncBusinessDraft(input,req.headers['idempotency-key'],graphql);
 return res.status(({draft_saved:201,conflict:409,invalid:422,review:422})[result.status]??500).json(result);
 }catch{return res.status(502).json({error:'draft_submission_unconfirmed',retry:'Use the same idempotency key'});}
}
