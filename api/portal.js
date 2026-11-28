"use strict";
const {isIP} = require('node:net');
const COOKIE = '__Host-fonez_session';
const ROUTES = {
  catalog: ['GET','catalog'], account: ['GET','account'], login: ['POST','login'],
  logout: ['POST','logout'], 'request-otp': ['POST','register/request-otp'],
  register: ['POST','register/confirm'], purchase: ['POST','orders'],
  order: ['GET','orders/'], cancel: ['POST','orders/'],
};
module.exports = async function portal(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options','nosniff');
  function reply(status,body) {res.statusCode=status;res.end(JSON.stringify(body));}
  const params = new URL(req.url,'https://landing.invalid').searchParams;
  const action=params.get('action'),route=ROUTES[action];
  if (!route || req.method!==route[0]) return reply(405,{error:'Yêu cầu không hợp lệ.'});
  let origin,gateway;
  try {
    origin=new URL(process.env.FONEZ_WEBSITE_ORIGIN);
    gateway=new URL(process.env.FONEZ_GATEWAY_URL||'https://fonez.duckdns.org');
    if(origin.protocol!=='https:' || origin.href!==origin.origin+'/' || gateway.protocol!=='https:' || gateway.href!==gateway.origin+'/') throw Error();
  } catch {return reply(503,{error:'Chức năng tài khoản đang được thiết lập. Vui lòng thử lại sau.'});}
  if(!process.env.FONEZ_WEBSITE_PROXY_KEY || process.env.FONEZ_WEBSITE_PROXY_KEY.length<32) return reply(503,{error:'Chức năng tài khoản chưa sẵn sàng.'});
  if(req.method==='POST' && (req.headers.origin!==origin.origin || !String(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))) return reply(403,{error:'Vui lòng thực hiện thao tác trên website Fonez.'});
  const orderId=params.get('id')||'';
  if(['order','cancel'].includes(action) && !/^[a-f0-9-]{36}$/.test(orderId)) return reply(400,{error:'Mã đơn không hợp lệ.'});
  const token=String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
  const headers={'Accept':'application/json','Content-Type':'application/json','X-Fonez-Website-Key':process.env.FONEZ_WEBSITE_PROXY_KEY};
  if(/^[A-Za-z0-9_-]{43}$/.test(token)) headers.Authorization='Website '+token;
  // Vercel overwrites this platform header. Other hosts use the direct peer.
  const clientIP=process.env.VERCEL==='1' ? String(req.headers['x-vercel-forwarded-for']||'').split(',')[0].trim() : req.socket?.remoteAddress;
  if(isIP(clientIP||'')) headers['X-Fonez-Client-IP']=clientIP;
  let data;
  if(req.method==='POST') {
    if(!req.body || typeof req.body!=='object' || Array.isArray(req.body) || Buffer.byteLength(JSON.stringify(req.body))>8192) return reply(400,{error:'Dữ liệu không hợp lệ.'});
    data=JSON.stringify(req.body);
  }
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),20000);
  const cookie=(value,age)=>`${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
  try {
    const path=route[1]+(['order','cancel'].includes(action)?orderId+(action==='cancel'?'/cancel':''):'');
    const upstream=await fetch(gateway.origin+'/v2/website/'+path,{method:req.method,headers,body:data,redirect:'error',signal:controller.signal});
    const response=await upstream.json();
    if(!upstream.ok) {
      // A delayed denial may belong to a session already replaced by another login.
      // Only Gateway revocation/expiry determines validity; never clear a newer cookie.
      const detail=response.detail;
      return reply(upstream.status,{error:upstream.status>=500?'Gateway đang bận. Vui lòng thử lại.':typeof detail==='string'?detail:detail?.message||(typeof response.error==='string'?response.error:'Không thể thực hiện yêu cầu.'),code:detail?.error_code});
    }
    if(action==='login') {
      if(!/^[A-Za-z0-9_-]{43}$/.test(response.session_token||'')) throw Error('Invalid session');
      res.setHeader('Set-Cookie',cookie(response.session_token,604800));
      return reply(200,{success:true});
    }
    // Logout revokes the exact token sent upstream. Leave the now-invalid opaque
    // cookie to expire/overwrite, so a delayed logout cannot erase a newer login.
    return reply(200,response);
  } catch {return reply(502,{error:'Chưa kết nối được Gateway. Vui lòng thử lại, yêu cầu mua gói sẽ giữ nguyên mã.'});}
  finally {clearTimeout(timer);}
};
