const $=s=>document.querySelector(s);
let loaded=false;
async function auth(body){const r=await fetch("/api/auth",body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error||"서버 오류");return d;}
async function show(u){$("#account-name").textContent=u.username+" 님 · "+new Date(u.expires_at).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"})+"까지";$("#session-loading").hidden=true;$("#auth-panel").hidden=true;$("#private-diary").hidden=false;if(!loaded){loaded=true;await import("/app.js");await import("/observation.js");}}
async function submit(action){const f=$("#auth-form");if(!f.reportValidity())return;const buttons=f.querySelectorAll("button");buttons.forEach(b=>b.disabled=true);try{const data=Object.fromEntries(new FormData(f));const u=await auth({...data,action});f.reset();sessionStorage.removeItem("pds-diary-view-v1");await show(u);}catch(e){$("#auth-message").textContent=e.message;}finally{buttons.forEach(b=>b.disabled=false);}}
$("#auth-form").onsubmit=e=>{e.preventDefault();submit("login")};
$("#register").onclick=()=>submit("register");
$("#logout").onclick=async()=>{try{await auth({action:"logout"});sessionStorage.removeItem("pds-diary-view-v1");location.reload();}catch(e){alert(e.message);}};
$("#delete-account").onclick=async()=>{if(!confirm("계정을 삭제하면 이 계정의 계획, 실행, 회고와 세션이 모두 삭제됩니다. 복구할 수 없습니다. 먼저 전체 JSON 내보내기를 권장합니다."))return;const password=prompt("계정 삭제를 확인하려면 비밀번호를 입력하세요.");if(password===null)return;try{await auth({action:"delete",password});sessionStorage.removeItem("pds-diary-view-v1");location.reload();}catch(e){alert(e.message);}};
try{await show(await auth());}catch(e){$("#session-loading").hidden=true;$("#auth-panel").hidden=false;}
