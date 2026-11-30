const byId=id=>document.getElementById(id);
const form=byId('access'),input=byId('key'),status=byId('status'),queue=byId('queue'),records=byId('records'),next=byId('next'),lock=byId('lock');
let credential='',cursor=null,generation=0,controller=null;
function clear(){historyGeneration++;byId('history').hidden=true;byId('history-records').replaceChildren();byId('history-status').textContent='';generation++;controller?.abort();controller=null;credential='';cursor=null;input.value='';records.replaceChildren();queue.hidden=true;next.hidden=true;lock.hidden=true;form.hidden=false;status.textContent='Console locked.';}
function render(record){const article=document.createElement('article');article.className='panel';const h=document.createElement('h3');h.textContent=record.fields?.title||'Unnamed business';article.append(h);const dl=document.createElement('dl');for(const [label,value] of [['Record ID',record.id],['Industry',record.fields?.industry],['Location',[record.fields?.city,record.fields?.region,record.fields?.postcode].filter(Boolean).join(', ')],['District reference',record.fields?.district],['Updated',record.updatedAt],['Publication',record.publicationStatus],['Review',record.publicationStatus==='ACTIVE'?'Published business':'Independent evidence required']]){const dt=document.createElement('dt');dt.textContent=label;const dd=document.createElement('dd');dd.textContent=value||'Not supplied';dl.append(dt,dd);}article.append(dl);if(record.publicationStatus==='DRAFT')attachDecisionControls(article,record);records.append(article);}
async function load(append=false){const run=++generation;controller?.abort();controller=new AbortController();next.disabled=true;status.textContent='Loading review queue…';try{const url='/api/admin/business-review'+(append&&cursor?'?after='+encodeURIComponent(cursor):'');const response=await fetch(url,{headers:{Authorization:'Bearer '+credential},cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])});if(run!==generation)return;if(response.status===401||response.status===403){clear();status.textContent='Access denied.';return;}if(!response.ok)throw Error('unavailable');const data=await response.json();if(run!==generation)return;if(!Array.isArray(data.records))throw Error('invalid response');if(!append)records.replaceChildren();for(const record of data.records)render(record);cursor=data.nextCursor;next.hidden=!(data.hasNextPage&&cursor);queue.hidden=false;lock.hidden=false;form.hidden=true;status.textContent=records.childElementCount+' business records loaded'+(next.hidden?'.':' — more pages available.');}catch{if(run===generation)status.textContent='Review queue unavailable. Retry or lock the console.';}finally{if(run===generation)next.disabled=false;}}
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
 credential=data.accessToken;load();loadHistory();
 }catch{if(run===generation){clear();status.textContent='Sign-in unavailable.';}}finally{signingIn=false;submit.disabled=false;}
});next.addEventListener('click',()=>load(true));lock.addEventListener('click',clear);window.addEventListener('pagehide',clear);
function attachDecisionControls(article,record){
 const controls=document.createElement('form');
 const label=document.createElement('label');label.textContent='Decision reason';
 const reason=document.createElement('textarea');reason.required=true;reason.maxLength=2000;reason.rows=3;label.append(reason);
 const feedback=document.createElement('p');feedback.setAttribute('role','status');
 const buttons=[];
 let operation=null,busy=false,finished=false;
 const actions=[['approve','Record approval'],['reject','Reject'],['request_corrections','Request corrections']];
 for(const [decision,title] of actions){
  const button=document.createElement('button');button.type='button';button.textContent=title;buttons.push({button,decision});
  button.addEventListener('click',async()=>{
   if(busy||finished||!credential)return;
   if(!operation){
    if(!reason.reportValidity()||!reason.value.trim()){feedback.textContent='Enter a decision reason.';return;}
    if(!window.confirm(title+' for '+(record.fields?.title||'this business')+'? This records the decision only; it does not publish or remove a listing.'))return;
    operation={id:record.id,revision:record.revision,decision,reason:reason.value.trim(),operationId:crypto.randomUUID()};
   }
   if(operation.decision!==decision)return;
   busy=true;reason.disabled=true;for(const b of buttons)b.button.disabled=true;
   const session=credential;
   feedback.textContent='Recording decision…';
   try{
    const response=await fetch('/api/admin/business-decision',{method:'POST',headers:{Authorization:'Bearer '+session,'Content-Type':'application/json'},body:JSON.stringify(operation),cache:'no-store',signal:AbortSignal.timeout(30000)});
    if(credential!==session||!article.isConnected)return;
    if(response.status===401||response.status===403){clear();status.textContent='Session expired or access denied. Sign in again and reconcile the decision before retrying.';return;}
    const data=await response.json();
    if(response.ok&&data.operationId===operation.operationId&&data.publicationApplied===false&&data.decision===operation.decision){
     finished=true;feedback.textContent='Decision recorded. Shopify publication unchanged. Audit reference: '+operation.operationId;if(decision==='approve')attachPublish(article,record,operation.operationId);loadHistory();return;
    }
    if(response.status===409||response.status===404||response.status===422){finished=true;feedback.textContent='Decision rejected or record changed. Reload the queue before further action. Reference: '+operation.operationId;return;}
    throw Error('unconfirmed');
   }catch{if(credential===session&&article.isConnected)feedback.textContent='Outcome unconfirmed. Retry the same operation using the enabled button. Reference: '+operation.operationId;}
   finally{busy=false;if(!finished&&article.isConnected&&credential===session){for(const b of buttons){b.button.disabled=b.decision!==operation.decision;if(b.decision===operation.decision)b.button.textContent='Retry same decision';}}}
  });
  controls.append(button);
 }
 controls.prepend(label);controls.append(feedback);controls.addEventListener('submit',e=>e.preventDefault());article.append(controls);
}

function attachPublish(article,record,approvalId){
 const button=document.createElement('button');button.type='button';button.textContent='Publish business';
 const feedback=document.createElement('p');feedback.setAttribute('role','status');
 let request=null,busy=false,reconcile=false;
 button.addEventListener('click',async()=>{
 if(busy||!credential)return;
 if(!request){if(!window.confirm('Publish '+(record.fields?.title||'this business')+' in Shopify?'))return;request={id:record.id,revision:record.revision,approvalId,operationId:crypto.randomUUID()};}
 busy=true;button.disabled=true;const session=credential;
 feedback.textContent=(reconcile?'Checking publication…':'Publishing…')+' Operation: '+request.operationId;
 try{
 const response=await fetch('/api/admin/business-publication',{method:'POST',headers:{Authorization:'Bearer '+session,'Content-Type':'application/json'},body:JSON.stringify({...request,reconcile}),cache:'no-store',signal:AbortSignal.timeout(90000)});
 if(credential!==session||!article.isConnected)return;
 const result=await response.json();
 if(response.status===200&&result.state==='published'){feedback.textContent='Shopify publication recorded. Operation: '+request.operationId;button.textContent='Published';loadHistory();return;}
 if(response.status===401||response.status===403){clear();status.textContent='Access expired. Reconcile operation '+request.operationId+' before retrying.';return;}
 if([404,422].includes(response.status)||(response.status===409&&result.error!=='existing_operation_reconcile')){feedback.textContent='Publication blocked: '+(result.error||'record changed')+'. Refresh review before further action.';return;}
 reconcile=true;button.textContent='Check publication outcome';button.disabled=false;
 feedback.textContent='Publication outcome requires reconciliation. '+(result.observedShopifyStatus?'Shopify observed: '+result.observedShopifyStatus+'. ':'')+'Operation: '+request.operationId;
 }catch{if(credential===session&&article.isConnected){reconcile=true;button.textContent='Check publication outcome';button.disabled=false;feedback.textContent='Outcome uncertain. Check the same operation: '+request.operationId;}}
 finally{busy=false;}
 });article.append(button,feedback);
}

let historyGeneration=0;
byId('refresh-history').addEventListener('click',loadHistory);
function historyLine(parent,label,value){
 const p=document.createElement('p');const strong=document.createElement('strong');strong.textContent=label+': ';p.append(strong,document.createTextNode(String(value??'Not supplied')));parent.append(p);
}
async function loadHistory(){
 if(!credential)return;
 const session=credential,run=++historyGeneration,panel=byId('history'),container=byId('history-records'),message=byId('history-status');
 panel.hidden=false;message.textContent='Loading history…';
 try{
 const response=await fetch('/api/admin/business-history',{headers:{Authorization:'Bearer '+session},cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(session!==credential||run!==historyGeneration)return;
 if(response.status===401||response.status===403){clear();status.textContent='Access denied.';return;}
 if(!response.ok)throw Error('history unavailable');
 const data=await response.json();
 if(session!==credential||run!==historyGeneration)return;
 if(!Array.isArray(data.decisions)||!Array.isArray(data.operations))throw Error('invalid history');
 container.replaceChildren();
 const operations=document.createElement('section');const oh=document.createElement('h3');oh.textContent='Publication operations';operations.append(oh);
 const sorted=[...data.operations].sort((a,b)=>Number(['reserved','unconfirmed'].includes(b.state))-Number(['reserved','unconfirmed'].includes(a.state)));
 for(const op of sorted){
 const item=document.createElement('article');item.className='panel';
 for(const [k,v] of [['Business',op.subject_id],['Operation',op.id],['Approval',op.approval_id],['State',op.state],['Last updated',op.updated_at]])historyLine(item,k,v);
 if(['reserved','unconfirmed'].includes(op.state))attachRecovery(item,op,session);
 operations.append(item);
 }
 if(!sorted.length)historyLine(operations,'Status','No publication operations recorded');
 const decisions=document.createElement('section');const dh=document.createElement('h3');dh.textContent='Administrative decisions';decisions.append(dh);
 for(const d of data.decisions){
 const item=document.createElement('article');item.className='panel';
 for(const [k,v] of [['Business',d.subject_id],['Decision',d.action],['Reason',d.reason],['Date',d.created_at],['Reference',d.id]])historyLine(item,k,v);
 decisions.append(item);
 }
 if(!data.decisions.length)historyLine(decisions,'Status','No decisions recorded');
 container.append(operations,decisions);
 message.textContent=data.decisions.length+' decisions and '+data.operations.length+' publication operations loaded.';
 }catch{if(session===credential&&run===historyGeneration)message.textContent='History unavailable. Refresh to retry.';}
}
function attachRecovery(item,op,session){
 const button=document.createElement('button');button.type='button';button.textContent='Inspect publication outcome';
 const feedback=document.createElement('p');feedback.setAttribute('role','status');
 button.addEventListener('click',async()=>{
 if(session!==credential||button.disabled)return;
 button.disabled=true;feedback.textContent='Checking Shopify without making changes…';
 try{
 const response=await fetch('/api/admin/business-publication',{method:'POST',headers:{Authorization:'Bearer '+session,'Content-Type':'application/json'},body:JSON.stringify({id:op.subject_id,operationId:op.id,approvalId:op.approval_id,revision:op.revision,reconcile:true}),cache:'no-store',signal:AbortSignal.timeout(40000)});
 if(session!==credential||!item.isConnected)return;
 if(response.status===401||response.status===403){clear();status.textContent='Access expired.';return;}
 const result=await response.json();
 if(response.status===200&&result.state==='published'){feedback.textContent='Recorded publication confirmed.';loadHistory();return;}
 if(response.status===202){feedback.textContent='Observed Shopify status: '+(result.observedShopifyStatus||'unknown')+'. Manual reconciliation remains required. No new publication attempted.';return;}
 feedback.textContent='Outcome could not be confirmed. No retry was attempted.';
 }catch{if(session===credential&&item.isConnected)feedback.textContent='Inspection unavailable. No retry was attempted.';}
 finally{if(session===credential&&item.isConnected)button.disabled=false;}
 });
 item.append(button,feedback);
}
