import {preparePublication,applyPreparedPublication} from './business-publication.mjs';
import {revisionOf} from './business-decision.mjs';
const query='query XIReconcile($id:ID!){metaobject(id:$id){id type handle updatedAt capabilities{publishable{status}} fields{key value}}}';
export function operationsClient(authorization,{apiKey=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY,fetchImpl=fetch}={}){
 if(!apiKey)throw Error('audit_not_configured');
 return async (input,action,resultRevision=null)=>{
 const response=await fetchImpl('https://zpkevdxjctjoovznzxzr.supabase.co/rest/v1/rpc/xi_publication_operation',{method:'POST',headers:{apikey:apiKey,Authorization:authorization,'Content-Type':'application/json'},body:JSON.stringify({p_id:input.operationId,p_subject:input.id,p_approval:input.approvalId,p_revision:input.revision,p_action:action,p_result_revision:resultRevision}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('publication_operation_unconfirmed');
 return response.json();
 };
}
export async function executePublication(input,{graphql,latestDecision,operations}){
 if(!input||!/^gid:\/\/shopify\/Metaobject\/[0-9]+$/.test(input.id??'')||!/^[a-f0-9]{64}$/.test(input.revision??'')||![input.operationId,input.approvalId].every(v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v)))return {status:422,error:'invalid_publication_request'};
 if(input.reconcile===true){
 const op=await operations(input,'status');
 if(op.state==='published')return {status:200,state:'published',operationId:input.operationId};
 // Without an atomic Shopify revision CAS or a verified correlation marker,
 // ACTIVE alone is not proof that this operation performed the change.
 const {metaobject:r}=await graphql(query,{id:input.id});
 return {status:202,state:op.state,observedShopifyStatus:r?.id===input.id&&r.type==='xi_district_business'?r.capabilities?.publishable?.status:null,observedRevision:r?.id===input.id&&r.type==='xi_district_business'?revisionOf(r):null,operationId:input.operationId,manualReconciliationRequired:true};
 }
 const prepared=await preparePublication(input,graphql,latestDecision);
 if(prepared.status!==200)return prepared;
 const op=await operations(input,'reserve');
 if(op.id!==input.operationId||op.acquired!==true||op.state!=='reserved')return {status:409,error:'existing_operation_reconcile',operationId:input.operationId};
 try{
 const result=await applyPreparedPublication(prepared,graphql,latestDecision);
 if(result.status!==200||!result.publicationApplied)throw Error('publication_not_confirmed');
 const outcome=await operations(input,'published',result.revision);
 if(outcome.state!=='published')throw Error('audit_unconfirmed');
 return {status:200,state:'published',operationId:input.operationId};
 }catch{
 try{await operations(input,'unconfirmed');}catch{}
 return {status:202,state:'unconfirmed',operationId:input.operationId,manualReconciliationRequired:true};
 }
}
