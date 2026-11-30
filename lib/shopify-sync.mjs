import { prepareBusiness } from './business-registration.mjs';
import { createHash } from 'node:crypto';

export function shopifyClient({shop,token,version='2026-10',fetchImpl=fetch}) {
 if(!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop??'') || !token || !/^20\d{2}-(01|04|07|10)$/.test(version)) throw new Error('shopify_configuration_invalid');
 return async (query,variables={})=>{
  const response=await fetchImpl('https://'+shop+'/admin/api/'+version+'/graphql.json',{method:'POST',headers:{'Content-Type':'application/json','X-Shopify-Access-Token':token},body:JSON.stringify({query,variables}),signal:AbortSignal.timeout(15000),redirect:'error'});
  if(!response.ok) throw new Error('shopify_http_error');
  const json=await response.json();
  if(json.errors?.length || !json.data) throw new Error('shopify_graphql_error');
  return json.data;
 };
}
const registryQuery=`query XIRegistry($after:String){collections(first:100,after:$after){nodes{id district:metafield(namespace:"xi_geo",key:"district_id"){value} region:metafield(namespace:"xi_geo",key:"region"){value} localities:metafield(namespace:"xi_geo",key:"localities"){value}} pageInfo{hasNextPage endCursor}}}`;
const lookupQuery=`query XIExisting($handle:MetaobjectHandleInput!){metaobjectByHandle(handle:$handle){id handle}}`;
const createMutation=`mutation XIDraft($input:MetaobjectCreateInput!){metaobjectCreate(metaobject:$input){metaobject{id handle capabilities{publishable{status}}} userErrors{field message code}}}`;
export async function syncBusinessDraft(input,requestId,graphql) {
 if(typeof requestId!=='string'||!/^[-a-zA-Z0-9_]{16,100}$/.test(requestId)) return {status:'invalid',errors:['idempotency_key_invalid']};
 const prepared=prepareBusiness(input);
 if(!prepared.draft) return prepared;
 const draft=prepared.draft;
 const handle='xi-business-'+createHash('sha256').update(requestId).digest('hex').slice(0,40);
 const lookup={handle:{type:'xi_district_business',handle}};
 const existing=await graphql(lookupQuery,lookup);
 if(existing.metaobjectByHandle) return {status:'conflict',reason:'request_key_already_used',id:existing.metaobjectByHandle.id};
 let after=null, matches=[], seen=new Set();
 do {
  const {collections}=await graphql(registryQuery,{after});
  matches.push(...collections.nodes.filter(c=>c.district?.value===draft.districtId));
  if(!collections.pageInfo.hasNextPage) break;
  after=collections.pageInfo.endCursor;
  if(!after||seen.has(after)||seen.size>=100) throw new Error('registry_pagination_error');
  seen.add(after);
 } while(true);
 if(matches.length!==1||matches[0].region?.value!==draft.region) return {status:'review',reason:'shopify_registry_mismatch'};
 const collection=matches[0];
 let localities;
 try {localities=JSON.parse(collection.localities?.value??'null');} catch {return {status:'review',reason:'shopify_registry_mismatch'};}
 if(!Array.isArray(localities)||!localities.includes(draft.city)) return {status:'review',reason:'shopify_registry_mismatch'};
 const fields=Object.entries({title:draft.title,industry:draft.industry,description:draft.description,website:draft.website,city:draft.city,region:draft.region,postcode:draft.postcode,district:collection.id,location_verified:'false'}).filter(([,value])=>value!=='').map(([key,value])=>({key,value}));
 const result=await graphql(createMutation,{input:{type:'xi_district_business',handle,fields,capabilities:{publishable:{status:'DRAFT'}}}});
 if(result.metaobjectCreate.userErrors?.length) {
  const raced=await graphql(lookupQuery,lookup);
  if(raced.metaobjectByHandle)return {status:'conflict',reason:'request_key_already_used',id:raced.metaobjectByHandle.id};
  throw new Error('shopify_draft_write_rejected');
 }
 const record=result.metaobjectCreate.metaobject;
 if(!record?.id||record.capabilities?.publishable?.status!=='DRAFT') throw new Error('shopify_draft_status_unconfirmed');
 return {status:'draft_saved',id:record.id,handle:record.handle,districtId:draft.districtId,locationVerified:false};
}
