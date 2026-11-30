import {districts} from './geography.mjs';
import {verifyAddress} from './address-verification.mjs';
export const boundaryVersion='2025-01-01';
const endpoint='https://services2.arcgis.com/vKb0s8tBIA3bdocZ/ArcGIS/rest/services/Regional_Council_2025/FeatureServer/0/query';
const map=Object.freeze({'01':'XI-D02','02':'XI-D01','03':'XI-D03','04':'XI-D04','05':'XI-D05','06':'XI-D06','07':'XI-D07','08':'XI-D08','09':'XI-D09','12':'XI-D12','13':'XI-D13','14':'XI-D14','15':'XI-D15','16':'XI-D10','17':'XI-D10','18':'XI-D11'});
export async function resolveBoundary({longitude,latitude}={}, {fetchImpl=fetch}={}){
 if(!Number.isFinite(longitude)||!Number.isFinite(latitude)||Math.abs(longitude)>180||Math.abs(latitude)>90)return {status:'review',reason:'invalid_coordinates'};
 const params=new URLSearchParams({f:'json',where:'1=1',geometry:JSON.stringify({x:longitude,y:latitude,spatialReference:{wkid:4326}}),geometryType:'esriGeometryPoint',inSR:'4326',spatialRel:'esriSpatialRelIntersects',outFields:'REGC2025_V1_00,REGC2025_V1_00_NAME',returnGeometry:'false',resultRecordCount:'2'});
 let data;
 try {
 const response=await fetchImpl(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:params.toString(),signal:AbortSignal.timeout(10000),redirect:'error'});
 if(!response.ok)throw Error('http');data=await response.json();
 }catch{return {status:'review',reason:'boundary_source_unavailable'};}
 if(data.error||!Array.isArray(data.features))return {status:'review',reason:'boundary_source_unavailable'};
 if(data.exceededTransferLimit||data.features.length!==1)return {status:'review',reason:'boundary_not_unique'};
 const a=data.features[0]?.attributes;
 const code=a?.REGC2025_V1_00;
 const id=typeof code==='string'&&Object.hasOwn(map,code)?map[code]:null;
 const district=districts.find(d=>d.id===id);
 if(!district||typeof a.REGC2025_V1_00_NAME!=='string')return {status:'review',reason:'region_not_supported'};
 return {status:'candidate',districtId:id,district:district.name,region:district.region,boundaryEvidence:{source:'Stats NZ Regional Council 2025',version:boundaryVersion,regionCode:code,regionName:a.REGC2025_V1_00_NAME,checkedAt:new Date().toISOString()}};
}
// Only use coordinates retrieved by the server from LINZ, never applicant-supplied coordinates.
export async function verifyGeographicAddress(input,{addressFetch=fetch,boundaryFetch=fetch}={}){
 const address=await verifyAddress(input,{fetchImpl:addressFetch});
 if(!address.addressEvidence)return {...address,locationVerified:false};
 const boundary=await resolveBoundary(address.addressEvidence,{fetchImpl:boundaryFetch});
 if(boundary.status!=='candidate')return {...address,status:'review',reason:boundary.reason,locationVerified:false};
 if(boundary.districtId!==address.allocation.districtId)return {...address,status:'review',reason:'regional_boundary_mismatch',boundaryEvidence:boundary.boundaryEvidence,locationVerified:false};
 return {...address,status:'review',reason:'business_occupancy_and_address_currency_review_required',boundaryEvidence:boundary.boundaryEvidence,geographicMatch:true,locationVerified:false};
}
