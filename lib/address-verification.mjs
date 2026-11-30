import {resolveDistrict} from './geography.mjs';
const endpoint='https://services.arcgis.com/xdsHIIxuCWByZiCB/ArcGIS/rest/services/LINZ_NZ_Addresses/FeatureServer/0/query';
const normal=s=>typeof s==='string'?s.normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase():'';
export async function verifyAddress(input,{fetchImpl=fetch}={}){
 if(!input||typeof input!=='object')return {status:'review',reason:'address_required'};
 const {addressId,fullAddress,country,region,city}=input;
 if(!Number.isSafeInteger(addressId)||addressId<=0||typeof fullAddress!=='string'||!fullAddress.trim()||fullAddress.length>500)return {status:'review',reason:'address_id_and_full_address_required'};
 const allocation=resolveDistrict({country,region,city});
 if(allocation.status!=='candidate')return allocation;
 const params=new URLSearchParams({f:'json',where:'address_id = '+addressId,outFields:'address_id,full_address,town_city,territorial_authority,address_lifecycle',returnGeometry:'true',outSR:'4326',resultRecordCount:'2'});
 let result;
 try {
  const response=await fetchImpl(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:params.toString(),signal:AbortSignal.timeout(10000),redirect:'error'});
  if(!response.ok)return {status:'review',reason:'address_source_unavailable'};
  result=await response.json();
 }catch{return {status:'review',reason:'address_source_unavailable'};}
 if(result.error||!Array.isArray(result.features))return {status:'review',reason:'address_source_unavailable'};
 if(result.exceededTransferLimit||result.features.length!==1)return {status:'review',reason:'address_not_unique'};
 const {attributes:a,geometry:g}=result.features[0];
 if(!a||a.address_id!==addressId||normal(a.full_address)!==normal(fullAddress)||normal(a.town_city)!==normal(city))return {status:'review',reason:'address_or_locality_mismatch'};
 if(!g||!Number.isFinite(g.x)||!Number.isFinite(g.y)||Math.abs(g.x)>180||Math.abs(g.y)>90)return {status:'review',reason:'address_coordinates_unconfirmed'};
 // LINZ address points establish address existence, not occupancy, current postcode,
 // regional boundary membership, or authority to represent a business.
 return {status:'review',reason:'regional_boundary_and_business_occupancy_review_required',
 allocation,addressEvidence:{source:'LINZ NZ Addresses',addressId,fullAddress:a.full_address,townCity:a.town_city,territorialAuthority:a.territorial_authority,lifecycle:a.address_lifecycle,longitude:g.x,latitude:g.y,checkedAt:new Date().toISOString()},locationVerified:false};
}
