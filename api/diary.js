import {db,current,protect,bodyOf,fail,HttpError,uuid} from "../lib/auth.js";
const tables={plans:"t07_plans",history:"t07_plan_history",tasks:"t07_tasks",logs:"t07_execution_logs",reviews:"t07_reviews"};
const fields={plans:["title","start_date","end_date","priority","success_criteria","estimated_minutes"],tasks:["plan_id","title","description","due_date","priority","tag","estimated_minutes"],logs:["task_id","started_at","ended_at","blocked_reason","memo","idempotency_key"],reviews:["plan_id","period_start","period_end","summary","improvement","next_plan_id"]};
export default async function handler(req,res){try{
protect(req,res);const {user_id}=await current(req);const scope="user_id=eq."+user_id;
async function own(kind,id){if(!uuid.test(id||""))throw new HttpError(400,"잘못된 ID");const rows=await db(tables[kind]+"?"+scope+"&id=eq."+id+"&select=id");if(!rows.length)throw new HttpError(403,"접근 권한이 없습니다");}
if(req.method==="GET"){
 const q=req.query||{};if(q.id||q.kind){if(!Object.hasOwn(tables,q.kind))throw new HttpError(400,"항목 확인");await own(q.kind,q.id);return res.json(await db(tables[q.kind]+"?"+scope+"&id=eq."+q.id));}
 const entries=await Promise.all(Object.entries(tables).map(async ([k,t])=>{let a=[];for(let offset=0;;offset+=500){const page=await db(t+"?"+scope+"&select=*&order=id.asc&limit=500&offset="+offset);a.push(...page);if(page.length<500)break;}return [k,a];}));return res.json(Object.fromEntries(entries));}
if(req.method!=="POST")throw new HttpError(405,"허용되지 않은 요청");
const b=bodyOf(req),{action,kind,id}=b;
if(action==="complete"||action==="undo"){await own("tasks",id);return res.json(await db("rpc/t07_set_completion","POST",{p_user_id:user_id,p_task_id:id,p_complete:action==="complete",p_started_at:b.started_at||null,p_ended_at:b.ended_at||null,p_key:b.idempotency_key||null,p_blocked_reason:String(b.blocked_reason||"").slice(0,2000)}));}
if(!Object.hasOwn(fields,kind))throw new HttpError(400,"허용되지 않은 항목");
if(action==="delete"){if(!["tasks","plans"].includes(kind))throw new HttpError(400,"잘못된 삭제 요청");await own(kind,id);return res.json(await db(tables[kind]+"?"+scope+"&id=eq."+id,"PATCH",{deleted_at:new Date().toISOString()}));}
if(!["create","update"].includes(action)||action==="update"&&kind==="logs")throw new HttpError(400,"잘못된 요청");
if(action==="update")await own(kind,id);
const data={};for(const k of fields[kind])if(Object.hasOwn(b.data||{},k)){const v=b.data[k];if(typeof v==="string"&&v.length>4000)throw new HttpError(400,"입력 길이 초과");if(v!==null&&typeof v!=="string"&&typeof v!=="number")throw new HttpError(400,"입력 형식 확인");data[k]=v;}
if("estimated_minutes" in data&&(!Number.isInteger(data.estimated_minutes)||data.estimated_minutes<0||data.estimated_minutes>100000))throw new HttpError(400,"예상 시간 확인");
if("plan_id" in data)await own("plans",data.plan_id);if(data.next_plan_id)await own("plans",data.next_plan_id);if("task_id" in data)await own("tasks",data.task_id);
if(action==="update"&&kind!=="plans")data.updated_at=new Date().toISOString();
if(action==="create")data.user_id=user_id;
return res.json(await db(tables[kind]+(action==="update"?"?"+scope+"&id=eq."+id:""),action==="update"?"PATCH":"POST",data));
}catch(e){return fail(res,e);}}
