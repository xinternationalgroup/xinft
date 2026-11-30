const OWNER_EMAIL='xinternational.office@gmail.com';
const OWNER_ID='411ea57e-ea0b-45e4-8df9-bfde8216aa4b';
const AUTH_URL='https://zpkevdxjctjoovznzxzr.supabase.co/auth/v1/user';
export async function authorizeOwner(header,{fetchImpl=fetch,apiKey=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY}={}){
 if(!apiKey)return {ok:false,status:503,error:'owner_auth_not_configured'};
 if(typeof header!=='string'||header.length>8192||!/^Bearer [A-Za-z0-9._-]+$/.test(header))return {ok:false,status:401,error:'unauthorized'};
 try{
  const response=await fetchImpl(AUTH_URL,{headers:{apikey:apiKey,Authorization:header},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(response.status===401||response.status===403)return {ok:false,status:401,error:'unauthorized'};
  if(!response.ok)return {ok:false,status:503,error:'owner_auth_unavailable'};
  const user=await response.json();
  if(user.id!==OWNER_ID||user.email?.toLowerCase()!==OWNER_EMAIL||!user.email_confirmed_at||user.is_anonymous===true)return {ok:false,status:403,error:'owner_only'};
  return {ok:true,actorId:OWNER_ID};
 }catch{return {ok:false,status:503,error:'owner_auth_unavailable'};}
}
