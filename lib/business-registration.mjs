import { resolveDistrict } from './geography.mjs';

const clean = (v, max) => typeof v === 'string' && v.trim().length <= max ? v.trim() : '';
export function prepareBusiness(input) {
 if (!input || typeof input !== 'object' || Array.isArray(input)) return {status:'invalid', errors:['invalid_body']};
 const title=clean(input.title,150), industry=clean(input.industry,100);
 const country=clean(input.country,80), region=clean(input.region,100), city=clean(input.city,100);
 const postcode=clean(input.postcode,4), description=clean(input.description,2000);
 const website=clean(input.website,500);
 const errors=[];
 for(const [key,value] of Object.entries({title,industry,country,region,city})) if(!value) errors.push(key+'_required_or_invalid');
 if(!/^\d{4}$/.test(postcode)) errors.push('postcode_invalid');
 if(input.description!=null && typeof input.description!=='string' || typeof input.description==='string' && input.description.trim().length>2000) errors.push('description_invalid');
 if(input.website!=null && input.website!=='') {
  try { const u=new URL(website); if(u.protocol!=='https:' || u.username || u.password) throw new Error(); } catch {errors.push('website_invalid');}
 }
 if(errors.length) return {status:'invalid',errors};
 const allocation=resolveDistrict({country,region,city});
 if(allocation.status!=='candidate') return {status:'review',reason:allocation.reason};
 // Never trust client-supplied district, verification, publication or advertising status.
 // A postcode format check is not an address verification.
 return {status:'review',reason:'independent_address_verification_required',allocation,
   draft:{title,industry,description,website,city:allocation.city,region:allocation.region,postcode,
    districtId:allocation.districtId,locationVerified:false,publicationStatus:'DRAFT'}};
}
