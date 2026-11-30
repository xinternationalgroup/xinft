import {revisionOf} from './business-decision.mjs';
import {resolveDistrict} from './geography.mjs';
const recordQuery=`query XIPublicationRecord($id:ID!){metaobject(id:$id){id type handle updatedAt capabilities{publishable{status}} fields{key value}}}`;
const districtQuery=`query XIPublicationDistrict($id:ID!){collection(id:$id){id district:metafield(namespace:"xi_geo",key:"district_id"){value} region:metafield(namespace:"xi_geo",key:"region"){value} localities:metafield(namespace:"xi_geo",key:"localities"){value}}}`;
const updateMutation=`mutation XIPublish($id:ID!,$input:MetaobjectUpdateInput!){metaobjectUpdate(id:$id,metaobject:$input){metaobject{id type handle updatedAt capabilities{publishable{status}} fields{key value}} userErrors{field message}}}`;
export async function preparePublication(input,graphql,latestDecision){
 const {id,revision,approvalId}=input??{};
 if(typeof id!=='string'||!/^gid:\/\/shopify\/Metaobject\/[0-9]+$/.test(id)||typeof revision!=='string'||!/^[a-f0-9]{64}$/.test(revision)||typeof approvalId!=='string'||!/^[a-f0-9-]{36}$/i.test(approvalId))return {status:422,error:'invalid_publication_request'};
 const {metaobject:r}=await graphql(recordQuery,{id});
 if(!r||r.id!==id||r.type!=='xi_district_business')return {status:404,error:'business_not_found'};
 if(r.capabilities?.publishable?.status!=='DRAFT'||revisionOf(r)!==revision)return {status:409,error:'record_changed'};
 const fields=Object.fromEntries(r.fields.map(f=>[f.key,f.value]));
 const allocation=resolveDistrict({country:'NZ',region:fields.region,city:fields.city});
 if(allocation.status!=='candidate'||!/^gid:\/\/shopify\/Collection\/[0-9]+$/.test(fields.district??''))return {status:409,error:'district_not_confirmed'};
 const {collection}=await graphql(districtQuery,{id:fields.district});
 let localities;try{localities=JSON.parse(collection?.localities?.value??'null');}catch{}
 if(collection?.id!==fields.district||collection.district?.value!==allocation.districtId||collection.region?.value!==allocation.region||!Array.isArray(localities)||!localities.includes(allocation.city))return {status:409,error:'district_registry_mismatch'};
 const decision=await latestDecision(id);
 if(decision?.id!==approvalId||decision.action!=='xi_business_approve'||decision.revision!==revision)return {status:409,error:'current_approval_required'};
 return {status:200,id,revision,approvalId,districtId:allocation.districtId};
}
// Internal mutation primitive only. Do not expose until publication reservation,
// outcome audit and reconciliation are implemented. Shopify has no revision CAS.
export async function applyPreparedPublication(prepared,graphql,latestDecision){
 if(prepared?.status!==200)throw Error('publication_not_prepared');
 const refreshed=await preparePublication(prepared,graphql,latestDecision);
 if(refreshed.status!==200)return refreshed;
 const result=await graphql(updateMutation,{id:prepared.id,input:{capabilities:{publishable:{status:'ACTIVE'}}}});
 if(result.metaobjectUpdate?.userErrors?.length)throw Error('publication_write_rejected_or_unconfirmed');
 const record=result.metaobjectUpdate?.metaobject;
 if(record?.id!==prepared.id||record.capabilities?.publishable?.status!=='ACTIVE')throw Error('publication_unconfirmed');
 return {status:200,id:record.id,publicationApplied:true,revision:revisionOf(record)};
}
export function latestDecisionClient(authorization,{apiKey=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY,fetchImpl=fetch}={}){
 if(!apiKey)throw Error('audit_not_configured');
 return async id=>{
 const response=await fetchImpl('https://zpkevdxjctjoovznzxzr.supabase.co/rest/v1/rpc/xi_latest_business_decision',{method:'POST',headers:{apikey:apiKey,Authorization:authorization,'Content-Type':'application/json'},body:JSON.stringify({p_subject:id}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('latest_decision_unavailable');
 return response.json();
 };
}
