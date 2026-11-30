import {districts} from '../lib/geography.mjs';
const form=document.getElementById('registration'),region=document.getElementById('region'),city=document.getElementById('city'),list=document.getElementById('localities'),button=document.getElementById('check'),status=document.getElementById('status'),result=document.getElementById('result');
for(const d of districts){const o=document.createElement('option');o.value=d.region;o.textContent=d.region;region.append(o);}
region.addEventListener('change',()=>{city.value='';list.replaceChildren();const d=districts.find(d=>d.region===region.value);for(const name of d?.localities??[]){const o=document.createElement('option');o.value=name;list.append(o);}result.hidden=true;});
form.addEventListener('input',()=>{result.hidden=true;});
let pending=false;
form.addEventListener('submit',async e=>{
 e.preventDefault();if(pending)return;pending=true;button.disabled=true;result.hidden=true;status.textContent='Checking district…';
 try{
 const payload=Object.fromEntries(new FormData(form));const snapshot=JSON.stringify(payload);
 const response=await fetch('/api/business/prepare',{method:'POST',headers:{'Content-Type':'application/json'},body:snapshot,signal:AbortSignal.timeout(15000)});
 const data=await response.json();
 if(JSON.stringify(Object.fromEntries(new FormData(form)))!==snapshot){status.textContent='Details changed. Check your district again.';return;}
 if(response.status===422){status.textContent='Check the required fields, postcode and HTTPS website address.';return;}
 if(!response.ok)throw Error('request_failed');
 const title=document.getElementById('result-title'),detail=document.getElementById('result-detail');
 if(data.allocation?.status==='candidate'){title.textContent=data.allocation.district+' District';detail.textContent=data.allocation.districtId+' · '+data.allocation.city+' · '+data.allocation.region+'. Proposed allocation only. Independent address and business verification are required. No listing has been saved or published.';}
 else{title.textContent='Location requires review';detail.textContent='Check your town or city and region. Locations outside the initial registry require manual review. No listing has been saved.';}
 status.textContent='District check complete.';result.hidden=false;result.focus();
 }catch{status.textContent='The district check is temporarily unavailable. Please try again.';}finally{pending=false;button.disabled=false;}
});
button.disabled=false;status.textContent='Ready to check your district.';
