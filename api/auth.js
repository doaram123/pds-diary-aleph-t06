import {bodyOf,protect,fail,current,register,login,issue,revoke,clearCookie,db,HttpError} from "../lib/auth.js";
export default async function handler(req,res){try{protect(req,res);if(req.method==="GET"){const s=await current(req);const u=await db("t07_users?id=eq."+s.user_id+"&select=id,username");if(!u.length)throw new HttpError(401,"로그인이 필요합니다");return res.json({...u[0],expires_at:s.expires_at});}
if(req.method!=="POST")throw new HttpError(405,"허용되지 않은 요청");const b=bodyOf(req);
if(b.action==="register"){const u=await register(b);return res.status(201).json({...u,expires_at:await issue(req,res,u.id)});}
if(b.action==="login"){const u=await login(b);return res.json({...u,expires_at:await issue(req,res,u.id)});}
if(b.action==="logout"){await revoke(req);clearCookie(res);return res.json({ok:true});}
if(b.action==="delete"){const s=await current(req);const u=await db("t07_users?id=eq."+s.user_id+"&select=username");const verified=await login({username:u[0]?.username,password:b.password});if(verified.id!==s.user_id)throw new HttpError(403,"권한 없음");await db("t07_users?id=eq."+s.user_id,"DELETE");clearCookie(res);return res.json({ok:true});}
throw new HttpError(400,"지원하지 않는 요청");}catch(e){return fail(res,e);}}
