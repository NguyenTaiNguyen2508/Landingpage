const COOKIE='__Host-fonez_session';
const ROUTES={catalog:['GET','catalog'],account:['GET','account'],login:['POST','login'],logout:['POST','logout'],
  'request-otp':['POST','register/request-otp'],register:['POST','register/confirm'],purchase:['POST','orders'],order:['GET','orders/'],cancel:['POST','orders/']};
const json=(status,body,extra={})=>new Response(JSON.stringify(body),{status,headers:{'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff',...extra}});
async function readBody(request){
  if(Number(request.headers.get('content-length')||0)>8192)throw Error('Invalid body');
  const reader=request.body?.getReader();if(!reader)throw Error('Missing body');
  const chunks=[];let length=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>8192){await reader.cancel();throw Error('Oversized body');}chunks.push(value);}}
  finally{reader.releaseLock();}
  const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  const data=JSON.parse(new TextDecoder().decode(bytes));
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Invalid body');
  return JSON.stringify(data);
}
export async function handlePortal(request,env,{clientIP}={}){
  const params=new URL(request.url).searchParams,action=params.get('action'),route=ROUTES[action];
  if(!route||request.method!==route[0])return json(405,{error:'Yêu cầu không hợp lệ.'});
  let origin,gateway;
  let phase='fetch',upstreamStatus;
  try{
    origin=new URL(env.FONEZ_WEBSITE_ORIGIN);gateway=new URL(env.FONEZ_GATEWAY_URL||'https://fonez.duckdns.org');
    if(origin.protocol!=='https:'||origin.href!==origin.origin+'/'||gateway.protocol!=='https:'||gateway.href!==gateway.origin+'/')throw Error();
  }catch{return json(503,{error:'Chức năng tài khoản đang được thiết lập. Vui lòng thử lại sau.'});}
  if(typeof env.FONEZ_WEBSITE_PROXY_KEY!=='string'||env.FONEZ_WEBSITE_PROXY_KEY.length<32)return json(503,{error:'Chức năng tài khoản chưa sẵn sàng.'});
  if(request.method==='POST'&&(request.headers.get('origin')!==origin.origin||!String(request.headers.get('content-type')||'').toLowerCase().startsWith('application/json')))return json(403,{error:'Vui lòng thực hiện thao tác trên website Fonez.'});
  const orderID=params.get('id')||'';
  if(['order','cancel'].includes(action)&&!/^[a-f0-9-]{36}$/.test(orderID))return json(400,{error:'Mã đơn không hợp lệ.'});
  const token=String(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
  const headers={'Accept':'application/json','Content-Type':'application/json','X-Fonez-Website-Key':env.FONEZ_WEBSITE_PROXY_KEY};
  if(/^[A-Za-z0-9_-]{43}$/.test(token))headers.Authorization='Website '+token;
  // Adapters supply a platform-owned IP; Gateway performs final IP validation.
  if(typeof clientIP==='string'&&/^[0-9a-fA-F:.]{3,45}$/.test(clientIP))headers['X-Fonez-Client-IP']=clientIP;
  let body;if(request.method==='POST'){try{body=await readBody(request);}catch{return json(400,{error:'Dữ liệu không hợp lệ.'});}}
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  try{
    const path=route[1]+(['order','cancel'].includes(action)?orderID+(action==='cancel'?'/cancel':''):'');
    const upstream=await fetch(gateway.origin+'/v2/website/'+path,{method:request.method,headers,body,redirect:'manual',signal:controller.signal});
    if(upstream.status>=300&&upstream.status<400)throw Error('Unexpected upstream redirect');
    upstreamStatus=upstream.status;phase='json';const data=await upstream.json();
    if(!upstream.ok){const detail=data.detail;return json(upstream.status,{error:upstream.status>=500?'Hệ thống đang bận. Vui lòng thử lại.':typeof detail==='string'?detail:detail?.message||(typeof data.error==='string'?data.error:'Không thể thực hiện yêu cầu.'),code:detail?.error_code});}
    if(action==='login'){
      if(!/^[A-Za-z0-9_-]{43}$/.test(data.session_token||''))throw Error('Invalid session');
      return json(200,{success:true},{'Set-Cookie':`${COOKIE}=${data.session_token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800`});
    }
    // A delayed 401/logout must not clear a newer login; Gateway revokes the exact token.
    return json(200,data);
  }catch(error){console.error('fonez_portal_upstream_failed',{phase,status:upstreamStatus,type:error?.name});return json(502,{error:'Chưa kết nối được Fonez. Vui lòng thử lại, yêu cầu mua gói sẽ giữ nguyên mã.'});}
  finally{clearTimeout(timer);}
}
