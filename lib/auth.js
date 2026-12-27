import {randomBytes,createHash,scrypt,timingSafeEqual} from "node:crypto";
import {promisify} from "node:util";
const derive=promisify(scrypt);
export const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
export async function db(path,method="GET",body){
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY,url=process.env.SUPABASE_URL;
 if(!key||!url)throw new HttpError(503,"서버 환경 설정 필요");
 const r=await fetch(url.replace(/\/$/,"")+"/rest/v1/"+path,{method,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=representation"},body:body===undefined?undefined:JSON.stringify(body)});
 if(!r.ok)throw new HttpError(r.status===409?409:400,"DB 요청 실패 ("+r.status+")");
 return r.status===204?null:r.json();
}
export function bodyOf(req){try{return typeof req.body==="string"?JSON.parse(req.body):req.body||{}}catch{throw new HttpError(400,"JSON 형식 확인");}}
export function protect(req,res){res.setHeader("Cache-Control","no-store, private");if(req.method!=="GET"&&req.method!=="HEAD"){
 const origin=req.headers.origin,host=req.headers.host;
 if(origin&&origin!=="https://"+host)throw new HttpError(403,"다른 출처의 요청은 허용하지 않습니다");
 if(req.headers["sec-fetch-site"]==="cross-site")throw new HttpError(403,"다른 출처의 요청은 허용하지 않습니다");
 if(!String(req.headers["content-type"]||"").startsWith("application/json"))throw new HttpError(415,"JSON 요청만 허용합니다");
}}
export function fail(res,e){return res.status(e.status||500).json({error:e.status?e.message:"서버 요청을 처리할 수 없습니다"});}
const digest=t=>createHash("sha256").update(t).digest("hex");
function token(req){const m=String(req.headers.cookie||"").match(/(?:^|;\s*)__Host-pds_session=([0-9a-f]{64})(?:;|$)/);return m?m[1]:null;}
export function clearCookie(res){res.setHeader("Set-Cookie","__Host-pds_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0");}
export async function current(req){const t=token(req);if(!t)throw new HttpError(401,"로그인이 필요합니다");const hash=digest(t);const rows=await db("t07_sessions?token_hash=eq."+hash+"&expires_at=gt."+encodeURIComponent(new Date().toISOString())+"&select=user_id,expires_at");if(!rows.length)throw new HttpError(401,"세션이 만료되었거나 로그아웃했습니다");return {...rows[0],hash};}
export async function revoke(req){const t=token(req);if(t)await db("t07_sessions?token_hash=eq."+digest(t),"DELETE");}
export async function issue(req,res,user_id){await revoke(req);const raw=randomBytes(32).toString("hex"),expires_at=new Date(Date.now()+86400000).toISOString();await db("t07_sessions","POST",{token_hash:digest(raw),user_id,expires_at});res.setHeader("Set-Cookie","__Host-pds_session="+raw+"; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=86400");return expires_at;}
export function credentials(b){const username=typeof b.username==="string"?b.username.trim().toLowerCase():"",password=b.password;if(!/^[a-z0-9_]{3,32}$/.test(username)||typeof password!=="string"||password.length<8||password.length>128)throw new HttpError(400,"아이디는 영문·숫자·밑줄 3~32자, 비밀번호는 8~128자입니다");return {username,password};}
export async function hashPassword(password,salt){return (await derive(password,Buffer.from(salt,"hex"),64,{N:32768,r:8,p:1,maxmem:64*1024*1024})).toString("hex");}
export async function register(b){const {username,password}=credentials(b),salt=randomBytes(16).toString("hex"),password_hash=await hashPassword(password,salt);const rows=await db("t07_users","POST",{username,salt,password_hash});return {id:rows[0].id,username};}
export async function login(b){const {username,password}=credentials(b);const rows=await db("t07_users?username=eq."+encodeURIComponent(username)+"&select=id,username,salt,password_hash");const u=rows[0];const got=await hashPassword(password,u?.salt||"00000000000000000000000000000000");if(!u||!timingSafeEqual(Buffer.from(got,"hex"),Buffer.from(u.password_hash,"hex")))throw new HttpError(401,"아이디 또는 비밀번호가 맞지 않습니다");return {id:u.id,username:u.username};}
