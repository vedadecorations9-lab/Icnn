import {checkToken,readJson,send} from './_lib/http.js';
function date(s){
 return /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
}
export default async function orders(req,res){
 res.setHeader('Cache-Control','private, no-store');
 const fail=(code=400)=>send(res,code,{error:'Order request failed'});
 const method=req.method;
 if(!['GET','PATCH','POST'].includes(method)) return fail(405);
 if(method!=='POST'&&!checkToken(req)) return fail(401);
 let body;
 const params=new URLSearchParams();
 if(method==='GET'){
  const q=new URL(req.url,'https://local').searchParams;
  const field=q.get('field')==='event_date'?'event_date':'ordered_on';
  const day=q.get('day');
  if(day&&!date(day)) return fail();
  if(day) params.set(field,'eq.'+day);
  params.set('order',field==='event_date'?'event_date.asc,created_at.desc,id':'created_at.desc,id');
  params.set('limit','51');
  params.set('offset',String(Math.max(0,Number(q.get('offset'))|0)));
 }else{
  if(!req.headers['content-type']?.startsWith('application/json')) return fail(415);
  let b;
  try{b=await readJson(req)}catch{return fail()}
  if(!b||typeof b!=='object') return fail();
  if(method==='POST'){
   const {customer,phone,event_date,details}=b;
   if(![customer,phone,event_date,details].every(x=>typeof x==='string'&&x.trim())||
    customer.length>100||!/^\+?[0-9 ()-]{7,25}$/.test(phone)||phone.replace(/\D/g,'').length<7||!date(event_date)||details.length>3000) return fail();
   body={customer,phone,event_date,details};
  }else{
   if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(b.id)||!['paid','confirmed'].includes(b.field)||typeof b.value!=='boolean') return fail();
   params.set('id','eq.'+b.id);
   body={[b.field]:b.value};
  }
  params.set('select','id');
 }
 const key=process.env.SUPABASE_SECRET_KEY;
 const base=process.env.SUPABASE_URL;
 if(!key||!base) return fail(503);
 try{
  const r=await fetch(new URL('/rest/v1/veda_orders?'+params,base),{
   method,headers:{apikey:key,'Content-Type':'application/json',Prefer:'return=representation'},
   body:JSON.stringify(body),signal:AbortSignal.timeout(7000)});
  if(!r.ok) return fail(502);
  const rows=await r.json();
  if(method!=='GET'&&!rows.length) return fail(404);
  send(res,200,method==='GET'?rows:{id:rows[0].id});
 }catch{return fail(503)}
}
