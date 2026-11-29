'use strict';
// Local static page + synthetic API only. No real account, payment or outbound request.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),before=process.argv.includes('--before');
const output=path.join(root,'reports/evidence',process.env.FONEZ_EVIDENCE_SUBDIR||'account-balance/20261129',before?'before':'after');fs.mkdirSync(output,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');let file=path.resolve(root,'.'+u.pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 if(before){const saved=path.join(process.env.FONEZ_BASELINE||'',path.relative(root,file));if(fs.existsSync(saved))file=saved;}
 res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
const results=[],errors=[];let browser;
async function test(name,fn){await fn();results.push(name);console.log('PASS '+name);}
async function screenshot(page,name){await page.evaluate(async()=>{await document.fonts.ready;if(location.pathname.endsWith('/account.html'))document.getElementById('account').scrollIntoView({behavior:'instant',block:'start'});});await page.screenshot({path:path.join(output,name+'.png')});}
async function geometry(page){return page.evaluate(()=>{
 const visible=e=>e.getClientRects().length&&!e.closest('[hidden],dialog:not([open])');
 const boxes=[...document.querySelector('.site-header .wrap').children].filter(visible).map(e=>e.getBoundingClientRect());
 const overlaps=boxes.some((a,i)=>boxes.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2));
 return {overflow:document.documentElement.scrollWidth>innerWidth,overlaps};
});}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({executablePath:process.env.EDGE_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce',timezoneId:'America/New_York'});
 await context.addInitScript(()=>window.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.scrollBehavior='auto';}));
 let user=null,balance=65000,missing=false,fail=false,delay=0,paid=false;
 let subscriptionsMissing=false;
 const emptyState=()=>({status:'not_subscribed',expires_at:null,remaining_seconds:null,pending_activation:{orders:0,duration_days:0}});
 let subscriptions={realtime_license:{...emptyState(),status:'active',expires_at:'2026-12-29T05:30:00Z',remaining_seconds:30*86400},ai_trading:{...emptyState(),status:'expiring',expires_at:'2026-12-04T05:30:00Z',remaining_seconds:5*86400},telegram_control:{...emptyState(),pending_activation:{orders:1,duration_days:30}}};
 const owner={id:'synthetic-owner',email:'demo@example.invalid'};
 const order={id:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',order_code:12345,package_name:'Credit AI',gross_price_vnd:50000,status:'pending',purchase_type:'package',activation_status:'not_required'};
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
  if(u.pathname!='/api/portal')return route.continue();
  const action=u.searchParams.get('action');let status=200,body={success:true};
  if(action==='catalog')body={catalog:{package:{payos:{enabled:true},packages:[{id:'credits',name:'Credit AI',credit_amount:50000,gross_price_vnd:50000}]}}};
  if(action==='login')user=owner;
  if(action==='logout')user=null;
  if(action==='account'){
   status=fail?503:user?200:401;body=status===200?{user:{...user},quota:missing?undefined:{remaining_credits:balance},subscriptions:subscriptionsMissing?undefined:user.id===owner.id?subscriptions:Object.fromEntries(Object.keys(subscriptions).map(k=>[k,emptyState()])),orders:[{...order,status:paid?'fulfilled':'pending'}]}:{error:'Synthetic unavailable'};
   if(delay)await new Promise(r=>setTimeout(r,delay));
  }
  if(action==='order'){paid=true;balance=115000;body={order:{...order,status:'fulfilled'}};}
  try{await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});}catch{}
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 for(const width of [320,390,600,601,820,1200,1360,1361,1366,1440,1600,1601,1920]){
  await page.setViewportSize({width,height:width<600?844:900});await page.goto(origin+'/index.html');
  if(!before)await test('header '+width,async()=>{
   assert.deepEqual(await geometry(page),{overflow:false,overlaps:false});
   assert(await page.locator('.header-login').isVisible());
   assert.equal(await page.locator('.header-login').getAttribute('href'),'./account.html#account');
   const login=await page.locator('.header-login').boundingBox(),brand=await page.locator('.site-header .brand').boundingBox();assert(login.x>brand.x+brand.width);
  });
  if([390,1440].includes(width))await screenshot(page,'header-'+width);
 }
 await page.setViewportSize({width:1440,height:900});
 if(!before)await test('login entry uses existing form',async()=>{
  await page.locator('.header-login').click();await page.locator('#login-form').waitFor({state:'visible'});
  assert.equal(new URL(page.url()).hash,'#account');
  await page.locator('#login-form [name=email]').fill(owner.email);await page.locator('#login-form [name=password]').fill('synthetic-password');
  await page.locator('#login-form [type=submit]').click();await page.waitForFunction(()=>document.getElementById('account-balance').textContent==='65.000');
 });
 user=owner;
 for(const width of [320,390,820,1440]){
  await page.setViewportSize({width,height:width<600?844:900});await page.goto(origin+'/account.html#account');await page.locator('#signed-in').waitFor({state:'visible'});
  if(!before)await test('balance layout '+width,async()=>{
   assert.deepEqual(await geometry(page),{overflow:false,overlaps:false});assert.equal(await page.locator('#account-balance').textContent(),'65.000');
   assert.equal(await page.locator('.subscription-row').count(),3);
   const refresh=await page.locator('#reload-subscriptions').boundingBox(),heading=await page.locator('.subscriptions-heading').boundingBox();assert(Math.abs(heading.x+heading.width-refresh.x-refresh.width)<3);
   const button=await page.locator('#reload-balance').boundingBox(),panel=await page.locator('.account-balance').boundingBox();assert(Math.abs(panel.x+panel.width-button.x-button.width)<3);
  });
  if([390,1440].includes(width)){await screenshot(page,'account-'+width);if(!before){if(width<600)await page.setViewportSize({width,height:1400});await page.evaluate(()=>document.getElementById('subscriptions-section').scrollIntoView({behavior:'instant',block:'start'}));await page.locator('#subscriptions-section').screenshot({path:path.join(output,'subscriptions-'+width+'.png'),animations:'disabled'});}}
 }
 if(!before){
  const refresh=async()=>{await page.locator('#reload-balance').click();await page.waitForFunction(()=>!document.getElementById('reload-balance').disabled);};
  await test('all subscriptions show independent status and Vietnam expiry',async()=>{
   assert.equal(await page.locator('.subscription-row').count(),3);
   const rt=await page.locator('[data-product=realtime_license].subscription-row').innerText();assert(rt.includes('Còn hiệu lực'));assert(rt.includes('29/12/2026'));assert(rt.includes('12:30:00'));assert(rt.includes('30 ngày'));
   assert((await page.locator('[data-product=ai_trading].subscription-row').innerText()).includes('Sắp hết hạn'));
   const research=await page.locator('[data-product=telegram_control].subscription-row').innerText();assert(research.includes('AI Research + Telegram Control'));assert(research.includes('Chờ kích hoạt trong app'));assert(research.includes('1 đơn đã thanh toán (30 ngày)'));
  });
  await test('paid renewal does not replace current active term',async()=>{
   subscriptions.realtime_license.pending_activation={orders:2,duration_days:60};await refresh();
   const rt=await page.locator('[data-product=realtime_license].subscription-row').innerText();assert(rt.includes('Còn hiệu lực'));assert(rt.includes('29/12/2026'));assert(rt.includes('2 đơn đã thanh toán (60 ngày)'));
  });
  await test('expired revoked and invalid dates are explicit',async()=>{
   subscriptions.ai_trading={...emptyState(),status:'expired',expires_at:'2026-11-01T05:30:00Z',remaining_seconds:0};
   subscriptions.telegram_control={...emptyState(),status:'revoked',expires_at:'2026-12-29T05:30:00Z',remaining_seconds:null};await refresh();
   const tr=await page.locator('[data-product=ai_trading].subscription-row').innerText();assert(tr.includes('Đã hết hạn'));assert(tr.includes('0 ngày'));
   const research=await page.locator('[data-product=telegram_control].subscription-row').innerText();assert(research.includes('Đã thu hồi'));assert(research.includes('—'));
   subscriptions.ai_trading.expires_at='invalid';await refresh();assert(!(await page.locator('#subscription-list').innerText()).includes('Invalid Date'));
  });
  await test('missing subscriptions never imply no purchases',async()=>{
   subscriptionsMissing=true;await refresh();assert.equal(await page.locator('.subscription-row').count(),0);assert((await page.locator('#subscriptions-message').textContent()).includes('Chưa đọc được'));subscriptionsMissing=false;
   await page.locator('#reload-subscriptions').click();await page.waitForFunction(()=>document.querySelectorAll('.subscription-row').length===3);
  });
  await test('real zero is visible',async()=>{balance=0;await refresh();assert.equal(await page.locator('#account-balance').textContent(),'0');});
  await test('missing balance is not zero',async()=>{missing=true;await refresh();assert.equal(await page.locator('#account-balance').textContent(),'—');missing=false;});
  await test('failure clears stale balance then recovers',async()=>{fail=true;await refresh();assert.equal(await page.locator('#account-balance').textContent(),'—');assert.equal(await page.locator('.subscription-row').count(),0);fail=false;balance=65000;await refresh();assert.equal(await page.locator('#account-balance').textContent(),'65.000');assert.equal(await page.locator('#page-message').textContent(),'');});
  await test('payment status refresh updates balance',async()=>{await page.getByRole('button',{name:'Xem trạng thái'}).click();await page.waitForFunction(()=>document.getElementById('account-balance').textContent==='115.000');});
  await test('focus updates spent credit',async()=>{balance=101250;await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.waitForFunction(()=>document.getElementById('account-balance').textContent==='101.250');});
  await test('account switch never retains previous balance',async()=>{user={id:'other-owner',email:'other@example.invalid'};balance=0;await page.evaluate(()=>{const c=new BroadcastChannel('fonez-account');c.postMessage('changed');c.close();});await page.waitForFunction(()=>document.getElementById('account-email').textContent==='other@example.invalid');assert.equal(await page.locator('#account-balance').textContent(),'0');assert.equal(await page.locator('.subscription-status').allTextContents().then(v=>v.filter(x=>x==='Chưa có gói').length),3);});
  await test('logout discards delayed balance',async()=>{balance=44444;delay=350;await page.locator('#reload-balance').click();await page.locator('#logout').click();await page.locator('#signed-in').waitFor({state:'hidden'});await page.waitForTimeout(450);assert.equal(await page.locator('#account-balance').textContent(),'—');assert.equal(await page.locator('#account-email').textContent(),'');assert.equal(await page.locator('.subscription-row').count(),0);assert(!(await page.locator('#subscriptions-section').isVisible()));});
  assert.deepEqual(errors,[]);
 }
 fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({passed:results.length,checks:results,pageErrors:errors},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();server.close();});
