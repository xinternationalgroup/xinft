import {createHash} from 'node:crypto';
export const revisionOf = record => createHash('sha256').update(JSON.stringify([record.id,record.type,record.handle,record.updatedAt,record.capabilities?.publishable?.status,record.fields.map(f=>[f.key,f.value]).sort((a,b)=>a[0].localeCompare(b[0]))])).digest('hex');
const query = `query XIDecisionRecord($id:ID!){metaobject(id:$id){id type handle updatedAt capabilities{publishable{status}} fields{key value}}}`;
export async function recordDecision(input,graphql,audit){
 const {id,revision,decision,reason,operationId}=input??{};
 if(typeof id!=='string'||!/^gid:\/\/shopify\/Metaobject\/[0-9]+$/.test(id)||typeof revision!=='string'||!/^[a-f0-9]{64}$/.test(revision)||typeof operationId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(operationId)||!['approve','reject','request_corrections'].includes(decision)||typeof reason!=='string'||!reason.trim()||reason.trim().length>2000)return {status:422,error:'invalid_decision'};
 const {metaobject:r}=await graphql(query,{id});
 if(!r||r.id!==id||r.type!=='xi_district_business')return {status:404,error:'business_not_found'};
 if(r.capabilities?.publishable?.status!=='DRAFT'||revisionOf(r)!==revision)return {status:409,error:'record_changed'};
 const saved=await audit({p_operation:operationId,p_subject:id,p_revision:revision,p_decision:decision,p_reason:reason.trim()});
 if(saved!==operationId)throw Error('audit_unconfirmed');
 return {status:200,decision,operationId,publicationApplied:false};
}
export function decisionAudit(authorization,{apiKey=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY,fetchImpl=fetch}={}){
 if(!apiKey)throw Error('audit_not_configured');
 return async payload=>{
 const response=await fetchImpl('https://zpkevdxjctjoovznzxzr.supabase.co/rest/v1/rpc/xi_record_business_decision',{method:'POST',headers:{apikey:apiKey,Authorization:authorization,'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('audit_write_unconfirmed');
 return response.json();
 };
}
