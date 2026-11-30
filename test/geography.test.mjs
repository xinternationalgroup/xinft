import test from 'node:test';
import assert from 'node:assert/strict';
import { districts, resolveDistrict } from '../lib/geography.mjs';
const expected = [
['XI-D01','Auckland','Auckland'],['XI-D02','Northland','Whangarei'],['XI-D03','Waikato','Hamilton'],['XI-D04','Bay of Plenty','Tauranga'],['XI-D05','Gisborne','Gisborne'],['XI-D06',"Hawke's Bay",'Napier'],['XI-D07','Taranaki','New Plymouth'],['XI-D08','Manawatu-Whanganui','Palmerston North'],['XI-D09','Wellington','Lower Hutt'],['XI-D10','Tasman','Richmond'],['XI-D11','Marlborough','Blenheim'],['XI-D12','West Coast','Greymouth'],['XI-D13','Canterbury','Christchurch'],['XI-D14','Otago','Queenstown'],['XI-D15','Southland','Invercargill']];
test('registry contains 15 distinct IDs and 44 localities',()=>{
 assert.equal(districts.length,15); assert.equal(new Set(districts.map(d=>d.id)).size,15);
 assert.equal(districts.reduce((n,d)=>n+d.localities.length,0),44);
});
for(const [id,region,city] of expected) test('approved mapping '+id,()=>{
 const result=resolveDistrict({country:'NZ',region,city});
 assert.equal(result.status,'candidate'); assert.equal(result.districtId,id);
});
for(const d of districts) for(const city of d.localities) test('locality '+city,()=>{
 assert.equal(resolveDistrict({country:'New Zealand',region:d.region,city}).districtId,d.id);
});
for(const [label,input] of [
 ['conflicting region',{country:'NZ',region:'Auckland',city:'Tauranga'}],
 ['unknown city',{country:'NZ',region:'Bay of Plenty',city:'Unknown'}],
 ['foreign country',{country:'Australia',region:'Bay of Plenty',city:'Tauranga'}],
 ['missing city',{country:'NZ',region:'Bay of Plenty'}],
 ['missing region',{country:'NZ',city:'Tauranga'}],
 ['empty input',{}]
]) test(label,()=>assert.equal(resolveDistrict(input).status,'review'));
test('normalises case and whitespace',()=>assert.equal(resolveDistrict({country:' nz ',region:' BAY OF PLENTY ',city:' tauranga '}).districtId,'XI-D04'));
test('classification never claims verified address',()=>assert.equal(resolveDistrict({country:'NZ',region:'Bay of Plenty',city:'Tauranga',verified:true}).status,'candidate'));
