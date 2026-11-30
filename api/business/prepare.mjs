import { prepareBusiness } from '../../lib/business-registration.mjs';
export default async function handler(req,res) {
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'method_not_allowed'});}
 const contentType=String(req.headers['content-type']??'').split(';')[0].trim().toLowerCase();
 if(contentType!=='application/json') return res.status(415).json({error:'json_required'});
 let input=req.body;
 try {
  if(typeof input==='string') {if(Buffer.byteLength(input)>16384)return res.status(413).json({error:'body_too_large'});input=JSON.parse(input);}
  if(Buffer.byteLength(JSON.stringify(input??null))>16384)return res.status(413).json({error:'body_too_large'});
 } catch {return res.status(400).json({error:'invalid_json'});}
 const result=prepareBusiness(input);
 return res.status(result.status==='invalid'?422:200).json(result);
}
