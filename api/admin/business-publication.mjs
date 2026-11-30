import {authorizeOwner} from '../../lib/owner-auth.mjs';
import {shopifyClient} from '../../lib/shopify-sync.mjs';
import {latestDecisionClient} from '../../lib/business-publication.mjs';
import {executePublication,operationsClient} from '../../lib/publication-operations.mjs';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'method_not_allowed'});}
 const auth=await authorizeOwner(req.headers.authorization);
 if(!auth.ok)return res.status(auth.status).json({error:auth.error});
 if(String(req.headers['content-type']??'').split(';')[0].trim().toLowerCase()!=='application/json')return res.status(415).json({error:'json_required'});
 let body=req.body;
 try{if(typeof body==='string'){if(Buffer.byteLength(body)>8192)return res.status(413).json({error:'body_too_large'});body=JSON.parse(body);}if(Buffer.byteLength(JSON.stringify(body??null))>8192)return res.status(413).json({error:'body_too_large'});}catch{return res.status(400).json({error:'invalid_body'});}
 try{
 const graphql=shopifyClient({shop:process.env.SHOPIFY_SHOP_DOMAIN,token:process.env.SHOPIFY_ADMIN_ACCESS_TOKEN,version:process.env.SHOPIFY_API_VERSION||'2026-10'});
 const {status,...result}=await executePublication(body,{graphql,latestDecision:latestDecisionClient(req.headers.authorization),operations:operationsClient(req.headers.authorization)});
 return res.status(status).json(result);
 }catch{return res.status(502).json({error:'publication_unconfirmed',instruction:'Reconcile the same operation before any further write.'});}
}
