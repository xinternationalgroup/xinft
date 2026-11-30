import {revisionOf} from './business-decision.mjs';
const query=`query XIReview($after:String){metaobjects(type:"xi_district_business",first:50,after:$after){nodes{id type handle updatedAt capabilities{publishable{status}} fields{key value}} pageInfo{hasNextPage endCursor}}}`;
const allowed=new Set(['title','industry','city','region','postcode','district','location_verified','website','description']);
export async function listBusinessReview(graphql,after=null){
 if(after!==null&&(typeof after!=='string'||after.length>2048))throw new Error('invalid_cursor');
 const {metaobjects}=await graphql(query,{after});
 if(!Array.isArray(metaobjects?.nodes)||typeof metaobjects.pageInfo?.hasNextPage!=='boolean')throw new Error('invalid_registry_response');
 const records=metaobjects.nodes.filter(n=>['DRAFT','ACTIVE'].includes(n.capabilities?.publishable?.status)).map(n=>({id:n.id,revision:revisionOf(n),handle:n.handle,updatedAt:n.updatedAt,publicationStatus:n.capabilities.publishable.status,fields:Object.fromEntries(n.fields.filter(f=>allowed.has(f.key)).map(f=>[f.key,f.value])),reviewStatus:n.capabilities.publishable.status==='ACTIVE'?'PUBLISHED':'EVIDENCE_REQUIRED',publicationAllowed:false}));
 return {records,hasNextPage:metaobjects.pageInfo.hasNextPage,nextCursor:metaobjects.pageInfo.hasNextPage?metaobjects.pageInfo.endCursor:null};
}
