import test from 'node:test';
import assert from 'node:assert/strict';
import {revisionOf} from '../lib/business-decision.mjs';
import {executePublication} from '../lib/publication-operations.mjs';
const collection={id:'gid://shopify/Collection/506512408822',district:{value:'XI-D01'},region:{value:'Auckland'},localities:{value:'["Auckland","Manukau","Albany"]'}};
const draft={id:'gid://shopify/Metaobject/123',type:'xi_district_business',handle:'test-only',updatedAt:'2026-11-30T00:00:00Z',capabilities:{publishable:{status:'DRAFT'}},fields:Object.entries({title:'Test only',city:'Auckland',region:'Auckland',district:collection.id}).map(([key,value])=>({key,value}))};
const active={...draft,capabilities:{publishable:{status:'ACTIVE'}}};
const input={id:draft.id,revision:revisionOf(draft),approvalId:'12345678-1234-4234-8234-123456789abc',operationId:'22345678-1234-4234-8234-123456789abc'};
function fixture(opts={}){
 const calls=[];let mutations=0;
 const graphql=async(q)=>{
 if(q.includes('mutation')){mutations++;calls.push('mutation');if(opts.timeout)throw Error('timeout');return {metaobjectUpdate:{metaobject:active,userErrors:[]}};}
 if(q.includes('XIPublicationDistrict'))return {collection:opts.collection??collection};
 return {metaobject:opts.record??draft};
 };
 const latestDecision=async()=>({id:input.approvalId,revision:input.revision,action:opts.action??'xi_business_approve'});
 const operations=async(i,a)=>{calls.push(a);return {id:i.operationId,state:a==='reserve'?'reserved':a==='status'?(opts.state??'unconfirmed'):a,acquired:a==='reserve'&&!opts.duplicate};};
 return {deps:{graphql,latestDecision,operations},calls,mutations:()=>mutations};
}
test('publication reserved before mutation and outcome recorded after',async()=>{const f=fixture();const result=await executePublication(input,f.deps);assert.equal(result.state,'published');assert.deepEqual(f.calls,['reserve','mutation','published']);});
test('latest rejection prevents publication',async()=>{const f=fixture({action:'xi_business_reject'});assert.equal((await executePublication(input,f.deps)).status,409);assert.equal(f.mutations(),0);assert.deepEqual(f.calls,[]);});
test('district mismatch prevents publication',async()=>{const f=fixture({collection:{...collection,district:{value:'XI-D02'}}});assert.equal((await executePublication(input,f.deps)).status,409);assert.equal(f.mutations(),0);});
test('duplicate reservation prevents mutation',async()=>{const f=fixture({duplicate:true});assert.equal((await executePublication(input,f.deps)).status,409);assert.equal(f.mutations(),0);});
test('interrupted mutation records unconfirmed',async()=>{const f=fixture({timeout:true});const result=await executePublication(input,f.deps);assert.equal(result.state,'unconfirmed');assert.deepEqual(f.calls,['reserve','mutation','unconfirmed']);});
test('reconcile is read only even if Shopify ACTIVE',async()=>{const f=fixture({record:active});const result=await executePublication({...input,reconcile:true},f.deps);assert.equal(result.observedShopifyStatus,'ACTIVE');assert.equal(result.manualReconciliationRequired,true);assert.equal(f.mutations(),0);assert.deepEqual(f.calls,['status']);});
test('confirmed operation returned without mutation',async()=>{const f=fixture({state:'published'});assert.equal((await executePublication({...input,reconcile:true},f.deps)).state,'published');assert.equal(f.mutations(),0);});
test('changed revision rejected',async()=>{const f=fixture({record:{...draft,updatedAt:'changed'}});assert.equal((await executePublication(input,f.deps)).status,409);assert.equal(f.mutations(),0);});
test('malformed operation id rejected',async()=>{const f=fixture();assert.equal((await executePublication({...input,operationId:'bad'},f.deps)).status,422);assert.deepEqual(f.calls,[]);});
