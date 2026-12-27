const root=document.querySelector("#observation");
const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
const today=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
async function req(body){const r=await fetch("/api/observation",body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error||"관찰 요청 실패");return d;}
function btn(text,fn){const b=node("button",text);b.type="button";b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){alert(e.message);}finally{b.disabled=false;}};return b;}
function avg(ds){return ds.length?(ds.reduce((s,d)=>s+d.completed,0)/ds.length).toFixed(1):"—";}
function render(o){root.replaceChildren(node("h2","5일 관찰 · PLAN RULE"),node("p","질문: 하루 계획 최대 개수를 5개에서 3개로 줄이면 일평균 완료 개수가 증가하는가?"),node("p","단위: 개 · 한국 날짜 · 삭제 및 완료 취소 제외 · 고유 ID 집계 · 결측 제외 · 평균 소수점 첫째 자리 · 월요일 시작"));
if(!o){root.append(btn("5일 관찰 시작",async()=>render(await req({action:"start"}))));return;}
const ds=o.days||[],n=ds.length;
root.append(node("p","시작일: "+o.start_date+" | "+n+"/5일 기록 | 현재 규칙: 하루 최대 "+(o.rule_change?3:5)+"개"));
for(const d of ds)root.append(node("p",d.day+"일차 · "+d.date+" · 계획 "+d.planned+"개 / 완료 "+d.completed+"개 · 최대 "+d.limit+"개"));
if(o.rule_change)root.append(node("p","규칙 변경: "+new Date(o.rule_change.recorded_at).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"})+" · "+o.rule_change.reason));
root.append(node("p","완료 합계: "+ds.reduce((s,d)=>s+d.completed,0)+"개 · 전체 평균: "+avg(ds)+"개 · 변경 전 평균: "+avg(ds.slice(0,2))+"개 · 변경 후 평균: "+avg(ds.slice(2))+"개"));
if(n===2&&!o.rule_change){root.append(btn("계획 규칙 1회 변경 (5 → 3)",async()=>{const reason=prompt("변경 이유를 입력하세요.");if(reason?.trim())render(await req({action:"change",reason}));}));return;}
if(n<5){const expected=new Date(Date.parse(o.start_date)+n*86400000).toISOString().slice(0,10);root.append(node("p","다음 기록 날짜: "+expected+" · 실제 활동 완료 후 기록하세요."));const b=btn("오늘의 "+(n+1)+"일차 기록 확정",async()=>{if(confirm("오늘 완료한 할 일의 수를 확정할까요? 이후 수정할 수 없습니다."))render(await req({action:"day"}));});b.disabled=today()!==expected;root.append(b);}
}
export async function refreshObservation(){try{render(await req());}catch(e){root.replaceChildren(node("p","관찰 기록 조회 실패: "+e.message),btn("다시 시도",refreshObservation));throw e;}}
export const initialObservation=refreshObservation();
