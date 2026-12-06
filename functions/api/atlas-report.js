import {validDate,plans} from '../../assets/matrix.mjs';
import {makeReport} from '../_lib/atlas-content.mjs';
import {verifyOrder} from '../_lib/wire.mjs';

function respond(data,status=200){return Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});}
export async function onRequestPost({request,env}){
  const body=await request.json().catch(()=>null);
  if(!body || typeof body.orderId!=='string') return respond({error:'Захиалгын дугаараа оруулна уу.'},400);
  const id=body.orderId.trim().toUpperCase(),dob=body.dob,dob2=body.dob2||'';
  if(!/^CH27-(?:[A-F0-9]{8}|[A-F0-9]{32}|[A-F0-9]{8}-(?:[A-F0-9]{4}-){3}[A-F0-9]{12})$/.test(id)||!validDate(dob)||(dob2&&!validDate(dob2))){
    return respond({error:'Захиалгын дугаар болон төрсөн огноогоо шалгана уу.'},400);
  }
  if(!env.ORDERS_KV) return respond({error:'Захиалгын сан түр холбогдсонгүй.'},503);
  try{
    const raw=await env.ORDERS_KV.get('order:'+id);
    const order=raw?JSON.parse(raw):null;
    if(!order || order.orderId!==id || !Object.hasOwn(plans,order.plan) || !order.dob || order.dob!==dob ||
       (order.plan!=='single'&&order.dob2&&order.dob2!==dob2)){
      return respond({error:'Энэ дугаар, огноогоор сэргээх тайлан олдсонгүй. Хосын захиалгад анх өгсөн хоёр огноог оруулна уу.'},404);
    }
    if(order.amount!==plans[order.plan].amount) return respond({error:'Захиалгын дүнг тулгах шаардлагатай байна.'},409);
    if(order.status!=='PAID'&&!env.WIRE_SECRET_KEY) return respond({error:'Төлбөрийн төлөв түр шалгагдсангүй.'},503);
    await verifyOrder(env,order);
    if(order.status!=='PAID') return respond({paid:false,error:'Төлбөр баталгаажихыг хүлээж байна.'},409);
    const nickname = x=>typeof x==='string'?x.trim().slice(0,64):'';
    const report=makeReport({dob,dob2:order.plan==='single'?'':dob2,plan:order.plan,name:nickname(body.name)||nickname(order.name),name2:nickname(body.name2)});
    return respond({paid:true,orderId:order.orderId,paidAt:order.paidAt||null,report});
  }catch{return respond({error:'Төлөв шалгах холболт түр саатлаа. Захиалгын дугаараа хадгалаад дахин шалгаарай.'},503);}
}
