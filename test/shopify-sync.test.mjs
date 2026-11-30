import test from 'node:test';
import assert from 'node:assert/strict';
import {syncBusinessDraft,shopifyClient} from '../lib/shopify-sync.mjs';
const input={title:'Example',industry:'Logistics',country:'NZ',region:'Bay of Plenty',city:'Tauranga',postcode:'3110'};
const key='test-request-00001';
function mock({existing=false,region='Bay of Plenty',duplicate=false,active=false}={}){
 const writes=[];
 const collection={id:'gid://shopify/Collection/1',district:{value:'XI-D04'},region:{value:region},localities:{value:'["Tauranga"]'}};
 return {writes,graphql:async(query,variables)=>{
 if(query.includes('XIExisting'))return {metaobjectByHandle:existing?{id:'existing'}:null};
 if(query.includes('XIRegistry'))return {collections:{nodes:duplicate?[collection,collection]:[collection],pageInfo:{hasNextPage:false}}};
 if(query.includes('XIDraft')){writes.push(variables.input);return {metaobjectCreate:{userErrors:[],metaobject:{id:'draft',handle:variables.input.handle,capabilities:{publishable:{status:active?'ACTIVE':'DRAFT'}}}}};}
 throw new Error('unexpected query');
 }};
}
test('writes only a draft with verified district reference',async()=>{const m=mock();const r=await syncBusinessDraft({...input,locationVerified:true,publicationStatus:'ACTIVE'},key,m.graphql);assert.equal(r.status,'draft_saved');assert.equal(m.writes[0].capabilities.publishable.status,'DRAFT');assert.equal(m.writes[0].fields.find(f=>f.key==='district').value,'gid://shopify/Collection/1');assert.equal(m.writes[0].fields.find(f=>f.key==='location_verified').value,'false');});
test('duplicate request does not write',async()=>{const m=mock({existing:true});assert.equal((await syncBusinessDraft(input,key,m.graphql)).status,'conflict');assert.equal(m.writes.length,0);});
test('region drift blocks write',async()=>{const m=mock({region:'Auckland'});assert.equal((await syncBusinessDraft(input,key,m.graphql)).status,'review');assert.equal(m.writes.length,0);});
test('duplicate district IDs block write',async()=>{const m=mock({duplicate:true});assert.equal((await syncBusinessDraft(input,key,m.graphql)).status,'review');assert.equal(m.writes.length,0);});
test('invalid idempotency key blocks write',async()=>{const m=mock();assert.equal((await syncBusinessDraft(input,'short',m.graphql)).status,'invalid');assert.equal(m.writes.length,0);});
test('invalid geography blocks write',async()=>{const m=mock();assert.equal((await syncBusinessDraft({...input,region:'Auckland'},key,m.graphql)).status,'review');assert.equal(m.writes.length,0);});
test('unexpected publication state never reports success',async()=>{const m=mock({active:true});await assert.rejects(syncBusinessDraft(input,key,m.graphql),/status_unconfirmed/);});
test('invalid Shopify domain rejected',()=>assert.throws(()=>shopifyClient({shop:'example.com',token:'test'}),/configuration_invalid/));
