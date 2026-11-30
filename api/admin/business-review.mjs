import {createHash,timingSafeEqual} from 'node:crypto';
import {shopifyClient} from '../../lib/shopify-sync.mjs';
import {listBusinessReview} from '../../lib/business-review.mjs';
const digest=s=>createHash('sha256').update(s).digest();
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'method_not_allowed'});}
 const key=process.env.XI_ADMIN_REVIEW_KEY;
 if(!key||key.length<32||key===process.env.XI_ADMIN_SUBMISSION_KEY)return res.status(503).json({error:'review_not_configured'});
 if(!timingSafeEqual(digest(String(req.headers.authorization??'')),digest('Bearer '+key)))return res.status(401).json({error:'unauthorized'});
 const cursor=req.query?.after??null;
 if(cursor!==null&&(typeof cursor!=='string'||cursor.length>2048))return res.status(400).json({error:'invalid_cursor'});
 try{const graphql=shopifyClient({shop:process.env.SHOPIFY_SHOP_DOMAIN,token:process.env.SHOPIFY_ADMIN_ACCESS_TOKEN,version:process.env.SHOPIFY_API_VERSION||'2026-10'});return res.status(200).json(await listBusinessReview(graphql,cursor));}catch{return res.status(502).json({error:'review_queue_unavailable'});}
}
