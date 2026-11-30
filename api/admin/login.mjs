import {authorizeOwner} from '../../lib/owner-auth.mjs';
const url='https://zpkevdxjctjoovznzxzr.supabase.co/auth/v1/token?grant_type=password';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'method_not_allowed'});}
 if(String(req.headers['content-type']??'').split(';')[0].trim().toLowerCase()!=='application/json')return res.status(415).json({error:'json_required'});
 const key=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY;
 if(!key)return res.status(503).json({error:'login_not_configured'});
 let body=req.body;
 try{if(typeof body==='string'){if(Buffer.byteLength(body)>4096)return res.status(413).json({error:'body_too_large'});body=JSON.parse(body);}if(Buffer.byteLength(JSON.stringify(body??null))>4096)return res.status(413).json({error:'body_too_large'});}catch{return res.status(400).json({error:'invalid_body'});}
 if(typeof body?.email!=='string'||body.email.trim().toLowerCase()!=='xinternational.office@gmail.com'||typeof body.password!=='string'||!body.password||body.password.length>1024)return res.status(401).json({error:'invalid_credentials'});
 try{
 const response=await fetch(url,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({email:body.email.trim().toLowerCase(),password:body.password}),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(response.status===429)return res.status(429).json({error:'try_later'});
 if(!response.ok)return res.status(response.status>=500?503:401).json({error:'sign_in_failed'});
 const data=await response.json();
 if(typeof data.access_token!=='string')return res.status(503).json({error:'sign_in_failed'});
 const auth=await authorizeOwner('Bearer '+data.access_token);
 if(!auth.ok)return res.status(auth.status).json({error:auth.error});
 return res.status(200).json({accessToken:data.access_token,expiresIn:data.expires_in});
 }catch{return res.status(503).json({error:'sign_in_unavailable'});}
}
