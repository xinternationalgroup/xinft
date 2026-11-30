const byId=id=>document.getElementById(id);
const form=byId('access'),input=byId('key'),status=byId('status'),queue=byId('queue'),records=byId('records'),next=byId('next'),lock=byId('lock');
let credential='',cursor=null,generation=0,controller=null;
function clear(){generation++;controller?.abort();controller=null;credential='';cursor=null;input.value='';records.replaceChildren();queue.hidden=true;next.hidden=true;lock.hidden=true;form.hidden=false;status.textContent='Console locked.';}
function render(record){const article=document.createElement('article');article.className='panel';const h=document.createElement('h3');h.textContent=record.fields?.title||'Unnamed business';article.append(h);const dl=document.createElement('dl');for(const [label,value] of [['Record ID',record.id],['Industry',record.fields?.industry],['Location',[record.fields?.city,record.fields?.region,record.fields?.postcode].filter(Boolean).join(', ')],['District reference',record.fields?.district],['Updated',record.updatedAt],['Publication','DRAFT — publication disabled'],['Review','Independent evidence required']]){const dt=document.createElement('dt');dt.textContent=label;const dd=document.createElement('dd');dd.textContent=value||'Not supplied';dl.append(dt,dd);}article.append(dl);records.append(article);}
async function load(append=false){const run=++generation;controller?.abort();controller=new AbortController();next.disabled=true;status.textContent='Loading review queue…';try{const url='/api/admin/business-review'+(append&&cursor?'?after='+encodeURIComponent(cursor):'');const response=await fetch(url,{headers:{Authorization:'Bearer '+credential},cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])});if(run!==generation)return;if(response.status===401||response.status===403){clear();status.textContent='Access denied.';return;}if(!response.ok)throw Error('unavailable');const data=await response.json();if(run!==generation)return;if(!Array.isArray(data.records))throw Error('invalid response');if(!append)records.replaceChildren();for(const record of data.records)render(record);cursor=data.nextCursor;next.hidden=!(data.hasNextPage&&cursor);queue.hidden=false;lock.hidden=false;form.hidden=true;status.textContent=records.childElementCount+' draft records loaded'+(next.hidden?'.':' — more pages available.');}catch{if(run===generation)status.textContent='Review queue unavailable. Retry or lock the console.';}finally{if(run===generation)next.disabled=false;}}
let signingIn=false;
form.addEventListener('submit',async event=>{
 event.preventDefault();if(signingIn)return;signingIn=true;
 const run=++generation;controller?.abort();controller=new AbortController();
 const password=input.value;input.value='';const submit=form.querySelector('button');submit.disabled=true;
 status.textContent='Signing in…';lock.hidden=false;
 try{
 const response=await fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:byId('email').value,password}),cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])});
 if(run!==generation)return;
 const data=await response.json();if(run!==generation)return;
 if(!response.ok||typeof data.accessToken!=='string'){clear();status.textContent=response.status===429?'Too many attempts. Try again later.':'Sign-in unsuccessful. Check credentials or configuration.';return;}
 credential=data.accessToken;load();
 }catch{if(run===generation){clear();status.textContent='Sign-in unavailable.';}}finally{signingIn=false;submit.disabled=false;}
});next.addEventListener('click',()=>load(true));lock.addEventListener('click',clear);window.addEventListener('pagehide',clear);