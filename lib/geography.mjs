// XI district registry v1.0. Locality matches do not establish address verification.
const rows = [
["Crown","Auckland",["Auckland","Manukau","Albany"]],
["Island Keys","Northland",["Whangārei","Kaitaia","Paihia"]],
["Rivergate","Waikato",["Hamilton","Cambridge","Taupō"]],
["Harbourview","Bay of Plenty",["Tauranga","Rotorua","Whakatāne","Te Puke","Katikati","Ōpōtiki"]],
["Eastridge","Gisborne",["Gisborne"]],
["Southbay","Hawke’s Bay",["Napier","Hastings"]],
["Northbay","Taranaki",["New Plymouth","Hāwera","Stratford"]],
["Ridgewood","Manawatū-Whanganui",["Palmerston North","Whanganui"]],
["Vista","Wellington",["Wellington","Lower Hutt","Upper Hutt","Porirua"]],
["Lakeshore","Nelson/Tasman",["Nelson","Richmond","Motueka"]],
["Riverside","Marlborough",["Blenheim","Picton"]],
["Westport","West Coast",["Westport","Greymouth","Hokitika"]],
["Midtown","Canterbury",["Christchurch","Timaru","Ashburton"]],
["Everest","Otago",["Queenstown","Dunedin","Wānaka"]],
["Ridgeline","Southland",["Invercargill","Gore","Te Anau"]]
];
export const districts = Object.freeze(rows.map(([name,region,localities],i)=>Object.freeze({id:'XI-D'+String(i+1).padStart(2,'0'),name,region,localities:Object.freeze(localities)})));
const norm = s => typeof s==='string' ? s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/g,'').replace(/[–—]/g,'-').trim().replace(/\s+/g,' ') : '';
const aliases = new Map([['nelson','nelson/tasman'],['tasman','nelson/tasman'],['manawatu-wanganui','manawatu-whanganui']]);
export function resolveDistrict({country,region,city}={}) {
 if(!['nz','new zealand','aotearoa new zealand'].includes(norm(country))) return {status:'review',reason:'country_not_supported'};
 const key=norm(region);
 const district=districts.find(d=>norm(d.region)===(aliases.get(key)??key));
 if(!district || !norm(city)) return {status:'review',reason:'region_or_city_missing_or_unknown'};
 const locality=district.localities.find(c=>norm(c)===norm(city));
 if(!locality) return {status:'review',reason:'locality_unknown_or_conflicting'};
 return {status:'candidate',districtId:district.id,district:district.name,region:district.region,city:locality};
}
