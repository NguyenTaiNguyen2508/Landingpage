'use strict';
const assert=require('node:assert/strict');
const originalFetch=global.fetch;
(async()=>{
  const {onRequest:portal}=await import('../functions/api/portal.js');
  const {onRequest:download}=await import('../functions/api/download.js');
  const env={FONEZ_WEBSITE_ORIGIN:'https://fonez.pages.dev',FONEZ_GATEWAY_URL:'https://gateway.example',FONEZ_WEBSITE_PROXY_KEY:'synthetic-only-cloudflare-proxy-key-1234567890'};
  const token='s'.repeat(43),calls=[];let tests=0;
  function request(action,method='GET',body,headers={}){return new Request('https://fonez.pages.dev/api/portal?action='+action,{method,headers:{origin:'https://fonez.pages.dev','content-type':'application/json',cookie:'__Host-fonez_session='+token,'CF-Connecting-IP':'203.0.113.12','X-Forwarded-For':'192.0.2.99',...headers},body:body===undefined?undefined:JSON.stringify(body)});}
  const run=(req,bindings=env)=>portal({request:req,env:bindings});
  global.fetch=async(url,options)=>{assert.equal(options.redirect,'manual');calls.push({url,options});return {ok:true,status:200,json:async()=>({success:true,session_token:token})};};
  const login=await run(request('login','POST',{email:'synthetic@example.invalid',password:'synthetic-only'}));
  assert.equal(login.status,200);assert.equal((await login.json()).session_token,undefined);assert.match(login.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Lax/);tests++;
  assert.equal(calls[0].options.headers['X-Fonez-Client-IP'],'203.0.113.12');assert.equal(calls[0].options.headers.Authorization,'Website '+token);tests++;
  assert.equal((await run(request('login','POST',{}, {origin:'https://evil.example'}))).status,403);tests++;
  assert.equal((await run(request('login','POST',{}, {'content-type':'text/plain'}))).status,403);tests++;
  assert.equal((await run(request('activate','POST',{}))).status,405);tests++;
  assert.equal((await run(request('order&id=../../admin'))).status,400);tests++;
  assert.equal((await run(request('catalog'),{})).status,503);tests++;
  assert.equal((await run(request('purchase','POST',{data:'x'.repeat(9000)}))).status,400);tests++;
  assert.equal((await run(request('purchase','POST',[]))).status,400);tests++;
  const invalid=new Request('https://fonez.pages.dev/api/portal?action=login',{method:'POST',headers:{origin:env.FONEZ_WEBSITE_ORIGIN,'content-type':'application/json'},body:'{invalid'});
  assert.equal((await run(invalid)).status,400);tests++;
  global.fetch=async()=>({ok:false,status:409,json:async()=>({detail:{error_code:'account_changed',message:'Tài khoản đã thay đổi.'}})});
  const changed=await run(request('purchase','POST',{}));assert.equal((await changed.json()).code,'account_changed');tests++;
  global.fetch=async()=>({ok:false,status:401,json:async()=>({detail:'Expired'})});assert.equal((await run(request('account'))).headers.get('set-cookie'),null);tests++;
  global.fetch=async()=>({ok:true,status:200,json:async()=>({success:true})});assert.equal((await run(request('logout','POST',{}))).headers.get('set-cookie'),null);tests++;
  global.fetch=async()=>({ok:false,status:500,json:async()=>({detail:'synthetic-internal-secret'})});assert(!(await (await run(request('catalog'))).text()).includes('synthetic-internal-secret'));tests++;
  const sha='a'.repeat(64);
  for(const format of ['msi','portable']){
    const path=format==='msi'?'app-installers':'app-updates',payload={schema:1,app:'fonez',channel:'stable',platform:'windows-x86_64',format:'msi',version:'1.3.0',installer_version:'1.3.0',sha256:sha,size:1024,download_path:`/v1/${path}/artifacts/${sha}.${format==='msi'?'msi':'exe'}`};
    global.fetch=async(url,options)=>{assert.equal(options.redirect,'manual');return {status:200,json:async()=>format==='msi'?payload:{payload}};};
    const metadata=await download({request:new Request('https://fonez.pages.dev/api/download?metadata=1&format='+format)});assert.equal(metadata.status,200);assert.equal((await metadata.json()).format,format);tests++;
    const redirect=await download({request:new Request('https://fonez.pages.dev/api/download?format='+format)});assert.equal(redirect.status,302);assert.equal(redirect.headers.get('location'),'https://fonez.duckdns.org'+payload.download_path);tests++;
    const head=await download({request:new Request('https://fonez.pages.dev/api/download?metadata=1&format='+format,{method:'HEAD'})});assert.equal(await head.text(),'');tests++;
    payload.download_path='https://evil.example/installer.exe';assert.equal((await download({request:new Request('https://fonez.pages.dev/api/download?format='+format)})).status,503);tests++;
  }
  global.fetch=async()=>({status:204});const unavailable=await download({request:new Request('https://fonez.pages.dev/api/download?metadata=1&format=msi')});assert.equal(unavailable.status,204);assert.equal(await unavailable.text(),'');tests++;
  assert.equal((await download({request:new Request('https://fonez.pages.dev/api/download?format=zip')})).status,400);tests++;
  assert.equal((await download({request:new Request('https://fonez.pages.dev/api/download',{method:'POST'})})).status,405);tests++;
  global.fetch=async()=>({status:302});assert.equal((await run(request('catalog'))).status,502);tests++;
  assert.equal((await download({request:new Request('https://fonez.pages.dev/api/download?metadata=1')})).status,503);tests++;
  console.log(`PASS: ${tests} Cloudflare Pages checks (sessions, CSRF, route scopes, bounded JSON, late responses, errors, MSI/Portable metadata and redirects).`);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{global.fetch=originalFetch;});
