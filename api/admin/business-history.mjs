import {authorizeOwner} from '../../lib/owner-auth.mjs';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'method_not_allowed'});}
 const auth=await authorizeOwner(req.headers.authorization);
 if(!auth.ok)return res.status(auth.status).json({error:auth.error});
 const subject=req.query?.subject??null;
 if(subject!==null&&(typeof subject!=='string'||!/^gid:\/\/shopify\/Metaobject\/[0-9]+$/.test(subject)))return res.status(400).json({error:'invalid_subject'});
 const key=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY;
 try{
 const response=await fetch('https://zpkevdxjctjoovznzxzr.supabase.co/rest/v1/rpc/xi_business_history',{method:'POST',headers:{apikey:key,Authorization:req.headers.authorization,'Content-Type':'application/json'},body:JSON.stringify({p_subject:subject}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('history_unavailable');
 const data=await response.json();
 if(!Array.isArray(data?.decisions)||!Array.isArray(data?.operations))throw Error('invalid_history');
 return res.status(200).json(data);
 }catch{return res.status(502).json({error:'history_unavailable'});}
}
