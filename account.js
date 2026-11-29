"use strict";
(() => {
  const $=id=>document.getElementById(id), PRODUCTS={realtime_license:'Realtime',ai_trading:'AI Trading',telegram_control:'AI Research + Telegram Control',package:'Credit AI'};
  let attemptsAvailable=true;
  try { sessionStorage.setItem('fonez-storage-check','1'); sessionStorage.removeItem('fonez-storage-check'); } catch { attemptsAvailable=false; }
  const money=n=>Number(n).toLocaleString('vi-VN')+'đ';
  let catalog={},product='realtime_license',user=null,chosen=null,generation=0,pollTimer,otpTimer,authBusy=false,purchaseBusy=false;
  let dialogVersion=0,dialogOrderId='',pollVersion=0,accountVersion=0,syncAfterAuth=false;
  const sessionRequests=new Set(),ATTEMPT_KEY='fonez-purchase-attempt';
  let sessionChannel;
  try { sessionChannel=new BroadcastChannel('fonez-account'); } catch {}
  const message=(id,text,error=false)=>{$(id).textContent=text;$(id).dataset.error=String(error);};
  function node(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;}
  function stale(){const e=Error('Phiên tài khoản đã thay đổi.');e.code='stale_request';return e;}
  function quiet(e){return e.code==='stale_request'||e.name==='AbortError';}
  function readAttempt(){try{return JSON.parse(sessionStorage.getItem(ATTEMPT_KEY));}catch{return null;}}
  function removeAttempt(id){try{if(!id||readAttempt()?.orderId===id)sessionStorage.removeItem(ATTEMPT_KEY);}catch{}}
  function closePurchase(){dialogVersion++;dialogOrderId='';$('checkout-link').hidden=true;$('checkout-link').removeAttribute('href');if($('purchase-dialog').open)$('purchase-dialog').close();}
  function invalidateRequests(){generation++;pollVersion++;accountVersion++;clearTimeout(pollTimer);for(const controller of sessionRequests)controller.abort();sessionRequests.clear();}
  function clearSession(){invalidateRequests();user=null;chosen=null;closePurchase();renderAccount();}
  function notifySession(){try{sessionChannel?.postMessage('changed');}catch{}}
  async function api(action,body,id){
    const scoped=!['catalog','request-otp'].includes(action),epoch=generation,controller=new AbortController();
    if(scoped)sessionRequests.add(controller);
    try{
      const response=await fetch('./api/portal?action='+encodeURIComponent(action)+(id?'&id='+encodeURIComponent(id):''),{method:body===undefined?'GET':'POST',credentials:'same-origin',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:controller.signal});
      let data;try{data=await response.json();}catch(e){if(e.name==='AbortError')throw e;throw Error('Chưa kết nối được Fonez. Vui lòng thử lại.');}
      if(scoped&&epoch!==generation)throw stale();
      if(!response.ok){
        const e=Error(data.error||'Chưa thực hiện được yêu cầu.');e.code=data.code;e.status=response.status;
        if(response.status===401&&action!=='login'&&action!=='logout')clearSession();
        throw e;
      }
      return data;
    }catch(e){if(e instanceof TypeError)throw Error('Chưa kết nối được Fonez. Vui lòng thử lại.');throw e;}
    finally{sessionRequests.delete(controller);}
  }
  function checkout(url){try{const u=new URL(url);return u.protocol==='https:' && ['pay.payos.vn','checkout.payos.vn'].includes(u.hostname)?u.href:null;}catch{return null;}}
  function renderBalance(quota,loading=false){
    const amount=quota?.remaining_credits,valid=typeof amount==='number'&&Number.isFinite(amount);
    $('account-balance').textContent=valid?amount.toLocaleString('vi-VN',{maximumFractionDigits:6}):'—';
    $('balance-note').textContent=loading?'Đang cập nhật số dư…':valid?'Dùng cho các yêu cầu AI Agent trên tài khoản Fonez.':'Chưa đọc được số dư. Bấm Cập nhật số dư để thử lại.';
  }
  function renderSubscriptions(subscriptions,loading=false){
    $('subscription-list').replaceChildren();
    message('subscriptions-message',loading?'Đang cập nhật gói…':!subscriptions?'Chưa đọc được thông tin gói. Bấm Cập nhật gói để thử lại.':'');
    if(!subscriptions||loading)return;
    const labels={active:'Còn hiệu lực',expiring:'Sắp hết hạn',expired:'Đã hết hạn',not_subscribed:'Chưa có gói',revoked:'Đã thu hồi',refunded:'Đã hoàn tiền',machine_mismatch:'Khác máy đang dùng',unbound:'Chưa gắn máy',account_inactive:'Tài khoản bị khóa',payment_revoked:'Thanh toán không hợp lệ',superseded:'Đã gia hạn tiếp'};
    for(const product of ['realtime_license','ai_trading','telegram_control']){
      const state=subscriptions[product]||{},pending=state.pending_activation,hasPending=Number.isInteger(pending?.orders)&&pending.orders>0;
      const row=node('article',undefined,'subscription-row');row.dataset.product=product;
      const info=node('div'),status=node('p',state.status==='not_subscribed'&&hasPending?'Chờ kích hoạt trong app':labels[state.status]||'Chưa xác định','subscription-status');
      status.dataset.status=labels[state.status]?state.status:'unknown';info.append(node('h3',PRODUCTS[product]),status);
      const expiry=typeof state.expires_at==='string'?Date.parse(state.expires_at):NaN;
      let remaining='—';const seconds=state.remaining_seconds;
      if(state.status==='expired')remaining='0 ngày';
      else if(['active','expiring'].includes(state.status)&&typeof seconds==='number'&&Number.isFinite(seconds)&&seconds>0){
        const days=Math.floor(seconds/86400),hours=Math.floor(seconds%86400/3600);
        remaining=days?`${days} ngày${hours?' '+hours+' giờ':''}`:hours?`${hours} giờ`:'Dưới 1 giờ';
      }
      const details=node('dl',undefined,'subscription-details');
      for(const [label,value] of [['Hết hạn (giờ VN)',Number.isFinite(expiry)?new Date(expiry).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour12:false}):'—'],['Còn lại',remaining]]){
        const field=node('div');field.append(node('dt',label),node('dd',value));details.append(field);
      }
      row.append(info,details);
      if(hasPending){const days=Number.isInteger(pending.duration_days)&&pending.duration_days>0?` (${pending.duration_days} ngày)`:'';row.append(node('p',`${pending.orders} đơn đã thanh toán${days}, chờ kích hoạt trong app. Đăng nhập Fonez cùng email để bắt đầu tính hạn hoặc cộng tiếp vào gói hiện tại.`,'subscription-pending'));}
      $('subscription-list').append(row);
    }
  }
  function renderAccount(){ $('auth-panel').hidden=!!user;$('signed-in').hidden=!user;$('orders-section').hidden=!user;$('subscriptions-section').hidden=!user;if(user)$('account-email').textContent=user.email;else {$('account-email').textContent='';renderBalance(null);renderSubscriptions(null);$('reload-balance').disabled=false;$('reload-subscriptions').disabled=false;$('orders').replaceChildren();clearTimeout(pollTimer);} }
  function authView(register){$('register-form').hidden=!register;$('login-form').hidden=register;$('register-tab').setAttribute('aria-pressed',String(register));$('login-tab').setAttribute('aria-pressed',String(!register));message('auth-message','');}
  $('login-tab').onclick=()=>authView(false);$('register-tab').onclick=()=>authView(true);
  async function account(){
    const version=++accountVersion;renderBalance(null,true);renderSubscriptions(null,true);$('reload-balance').disabled=true;$('reload-subscriptions').disabled=true;
    let data;
    try{data=await api('account');if(version!==accountVersion)throw stale();}
    catch(e){if(version===accountVersion){renderBalance(null);renderSubscriptions(null);}throw e;}
    finally{if(version===accountVersion){$('reload-balance').disabled=false;$('reload-subscriptions').disabled=false;}}
    if(user&&user.id!==data.user.id){invalidateRequests();chosen=null;closePurchase();message('page-message','Tài khoản đã thay đổi. Vui lòng kiểm tra trước khi chọn gói.');}
    user=data.user;renderAccount();renderBalance(data.quota);
    renderSubscriptions(data.subscriptions);
    $('account-bonus').textContent=data.referral_bonus?.pending?`Bạn có ${data.referral_bonus.days} ngày Realtime được tặng, đang chờ kích hoạt trong app.`:'';
    renderOrders(data.orders||[]);const a=readAttempt();if(a?.orderId&&(data.orders||[]).some(o=>o.id===a.orderId&&!['pending','provider_error'].includes(o.status)))removeAttempt(a.orderId);
    return data;
  }
  async function syncSession(){
    if(authBusy){syncAfterAuth=true;return;}
    try{await account();}catch(e){if(!quiet(e)&&e.status!==401)message('page-message',e.message,true);}
  }
  if(sessionChannel)sessionChannel.onmessage=()=>{if(authBusy){syncAfterAuth=true;return;}clearSession();syncSession();};
  window.addEventListener('focus',syncSession);
  function submitAuth(form,register){form.addEventListener('submit',async event=>{
    event.preventDefault();if(authBusy)return;
    const data=Object.fromEntries(new FormData(form));if(register&&data.password!==data.confirm_password){message('auth-message','Hai mật khẩu chưa trùng nhau.',true);return;}
    authBusy=true;invalidateRequests();closePurchase();form.querySelector('[type=submit]').disabled=true;message('auth-message','Đang xử lý…');
    try{
      if(register){await api('register',{email:data.email,otp:data.otp,password:data.password,referral_code:data.referral_code});message('auth-message','Đã tạo tài khoản. Đang đăng nhập…');}
      await api('login',{email:data.email,password:data.password});form.reset();await account();notifySession();message('auth-message','');message('page-message','');if(chosen)openPurchase(chosen);
    }catch(e){if(!quiet(e))message('auth-message',e.message,true);}
    finally{authBusy=false;form.querySelector('[type=submit]').disabled=false;if(syncAfterAuth){syncAfterAuth=false;syncSession();}}
  });}
  submitAuth($('login-form'),false);submitAuth($('register-form'),true);
  const ref=new URL(location.href).searchParams.get('ref');if(ref && /^[A-Za-z0-9_-]{1,40}$/.test(ref)){$('register-form').elements.referral_code.value=ref;authView(true);}
  $('send-otp').onclick=async()=>{const input=$('register-form').elements.email;if(!input.reportValidity())return;$('send-otp').disabled=true;try{const data=await api('request-otp',{email:input.value});message('otp-message','Nếu email đủ điều kiện, mã xác minh sẽ được gửi đến hộp thư.');let remaining=Math.max(1,Number(data.resend_after)||60);clearInterval(otpTimer);$('send-otp').textContent='Gửi lại sau '+remaining+'s';otpTimer=setInterval(()=>{remaining--;$('send-otp').textContent=remaining>0?'Gửi lại sau '+remaining+'s':'Gửi lại mã';if(remaining<=0){clearInterval(otpTimer);$('send-otp').disabled=false;}},1000);}catch(e){message('auth-message',e.message,true);$('send-otp').disabled=false;}};
  $('logout').onclick=async()=>{
    if(authBusy)return;authBusy=true;invalidateRequests();closePurchase();$('logout').disabled=true;
    try{
      try{await api('logout',{});}catch(e){if(e.status!==401)throw e;}
      clearSession();removeAttempt();notifySession();message('page-message','Đã đăng xuất.');
    }catch(e){if(!quiet(e))message('page-message',e.message,true);}
    finally{authBusy=false;$('logout').disabled=false;if(syncAfterAuth){syncAfterAuth=false;syncSession();}}
  };
  async function loadCatalog(){message('catalog-message','Đang tải các gói dịch vụ…');$('reload-catalog').hidden=true;try{catalog=(await api('catalog')).catalog;$('product-tabs').replaceChildren();for(const [key,name]of Object.entries(PRODUCTS)){const b=node('button',name);b.type='button';b.setAttribute('aria-pressed',String(key===product));b.onclick=()=>{product=key;renderPackages();};b.dataset.product=key;$('product-tabs').append(b);}renderPackages();}catch(e){message('catalog-message',e.message,true);$('reload-catalog').hidden=false;$('packages').replaceChildren();}}
  function renderPackages(){for(const b of $('product-tabs').children)b.setAttribute('aria-pressed',String(b.dataset.product===product));$('packages').replaceChildren();const group=catalog[product],packages=(group?.packages||[]).filter(p=>!p.is_trial&&!p.purchase_once_per_machine&&p.gross_price_vnd>0);message('catalog-message',packages.length?'':'Hiện chưa có gói đang bán cho dịch vụ này.');for(const pkg of packages){const card=node('article',undefined,'package-card');card.append(node('h3',pkg.name),node('p',money(pkg.gross_price_vnd),'package-price'),node('p',product==='package'?Number(pkg.credit_amount).toLocaleString('vi-VN')+' credit · cộng sau thanh toán':pkg.duration_days+' ngày · tính từ khi kích hoạt','account-note'));const b=node('button','Chọn gói','button secondary');b.type='button';b.disabled=group.payos?.enabled===false;b.onclick=()=>openPurchase({product,pkg});card.append(b);$('packages').append(card);}if(group?.payos?.enabled===false)message('catalog-message','Thanh toán đang tạm dừng. Bạn có thể quay lại sau.');}
  function openPurchase(selection){
    chosen={product:selection.product,pkg:{...selection.pkg}};dialogVersion++;dialogOrderId='';
    const {pkg,product:kind}=chosen;
    if(!user){message('auth-message','Vui lòng đăng nhập hoặc tạo tài khoản để mua gói.');$('account').scrollIntoView({behavior:'smooth'});return;}
    chosen.user={...user};
    $('purchase-package').textContent=PRODUCTS[kind]+' · '+pkg.name;$('purchase-price').textContent=money(pkg.gross_price_vnd);$('purchase-account').textContent='Tài khoản nhận gói: '+user.email;
    $('purchase-policy').textContent=kind==='package'?'Credit được cộng vào tài khoản sau khi thanh toán được xác nhận.':'Gói '+pkg.duration_days+' ngày được giữ cho tài khoản của bạn. Thời hạn bắt đầu khi bạn đăng nhập ứng dụng Fonez và gói được kích hoạt trên máy; nếu còn hạn, ngày mới được cộng tiếp.';
    message('purchase-message',purchaseBusy?'Đang hoàn tất yêu cầu trước. Bạn có thể tạo đơn mới sau ít giây.':'');
    $('checkout-link').hidden=true;$('checkout-link').removeAttribute('href');$('confirm-purchase').hidden=false;$('confirm-purchase').disabled=purchaseBusy;
    if(!$('purchase-dialog').open)$('purchase-dialog').showModal();
  }
  $('close-purchase').onclick=closePurchase;
  $('purchase-dialog').addEventListener('cancel',()=>{dialogVersion++;dialogOrderId='';});
  $('purchase-dialog').addEventListener('close',()=>{dialogVersion++;dialogOrderId='';});
  $('confirm-purchase').onclick=async()=>{
    if(purchaseBusy||!chosen?.user||!user)return;
    const selection=chosen,version=dialogVersion,epoch=generation;
    const current=()=>epoch===generation&&version===dialogVersion&&$('purchase-dialog').open&&user?.id===selection.user.id;
    let receivedOrder=false;
    purchaseBusy=true;$('confirm-purchase').disabled=true;
    try{
      if(!attemptsAvailable)throw Error('Trình duyệt cần cho phép lưu phiên để giữ mã đơn khi thử lại. Vui lòng bật lưu trữ cho trang này.');
      const scope=[selection.user.id,selection.product,selection.pkg.id,selection.pkg.gross_price_vnd].join('|');
      let attempt=readAttempt();if(attempt?.scope!==scope)attempt={scope,key:crypto.randomUUID()};
      sessionStorage.setItem(ATTEMPT_KEY,JSON.stringify(attempt));
      const data=await api('purchase',{product:selection.product,package_id:selection.pkg.id,expected_price_vnd:selection.pkg.gross_price_vnd,expected_user_id:selection.user.id,idempotency_key:attempt.key});
      const order=data.order;
      if(data.user?.id!==selection.user.id||order.purchase_type!==selection.product||order.gross_price_vnd!==selection.pkg.gross_price_vnd)throw Error('Thông tin đơn đã thay đổi. Vui lòng kiểm tra lại trong Đơn hàng của bạn.');
      receivedOrder=true;
      attempt.orderId=order.id;sessionStorage.setItem(ATTEMPT_KEY,JSON.stringify(attempt));
      if(!current())return;
      if(!['pending','provider_error'].includes(order.status)){removeAttempt(order.id);await account();if(current())closePurchase();message('page-message','Đơn trước đã kết thúc. Vui lòng chọn lại gói nếu muốn mua thêm.');return;}
      const url=checkout(order.checkout_url);if(!url)throw Error('Đơn đã được tạo nhưng link thanh toán chưa sẵn sàng. Hãy cập nhật lại đơn hàng.');
      // The response is tied to this confirmation, and all payment labels use its order.
      $('purchase-package').textContent=PRODUCTS[selection.product]+' · '+order.package_name;
      $('purchase-price').textContent=money(order.gross_price_vnd);$('purchase-account').textContent='Tài khoản nhận gói: '+data.user.email;
      dialogOrderId=order.id;$('checkout-link').href=url;$('checkout-link').hidden=false;$('confirm-purchase').hidden=true;message('purchase-message','Đơn đã sẵn sàng. Chọn Mở thanh toán payOS để tiếp tục.');
      await account();if(current())pollOrder(order.id);
    }catch(e){
      if(!quiet(e)&&current())message('purchase-message',e.message,true);
      if(e.code==='account_changed'&&epoch===generation){removeAttempt();closePurchase();chosen=null;message('page-message','Tài khoản đã thay đổi. Vui lòng chọn gói và xác nhận lại tài khoản nhận gói.',true);await syncSession();message('page-message','Tài khoản đã thay đổi. Vui lòng chọn gói và xác nhận lại tài khoản nhận gói.',true);}
      if(e.code==='price_changed'&&current()){removeAttempt();await loadCatalog();if(current())closePurchase();message('page-message','Giá vừa thay đổi. Vui lòng chọn lại gói và kiểm tra số tiền.',true);}
    }finally{
      purchaseBusy=false;$('confirm-purchase').disabled=false;
      if(epoch===generation&&version!==dialogVersion&&$('purchase-dialog').open)message('purchase-message',receivedOrder?'Đã lưu đơn trước trong Đơn hàng của bạn. Kiểm tra gói mới rồi chọn Tạo đơn thanh toán nếu muốn mua thêm.':'Yêu cầu trước chưa hoàn tất. Vui lòng kiểm tra Đơn hàng trước khi thử lại.');
      if(receivedOrder&&epoch===generation&&!current()){account().catch(e=>{if(!quiet(e)&&e.status!==401)message('page-message',e.message,true);});}
    }
  };
  function orderStatus(o){if(o.status==='fulfilled')return o.activation_status==='awaiting_activation'?'Đã thanh toán · chờ kích hoạt trong app':o.activation_status==='active'?'Đã kích hoạt':'Đã thanh toán';return ({pending:'Đang chờ thanh toán',provider_error:'Đang chờ kết nối thanh toán',expired:'Đơn đã hết hạn',cancelled:'Đơn đã hủy',review_mismatch:'Đang kiểm tra số tiền',review_late:'Đang đối soát thanh toán',review_policy:'Cần hỗ trợ kiểm tra',rejected:'Đơn chưa được chấp nhận'})[o.status]||'Đang kiểm tra';}
  function renderOrders(orders){$('orders').replaceChildren();if(!orders.length){$('orders').append(node('p','Bạn chưa có đơn hàng.','account-note'));return;}for(const o of orders){const row=node('article',undefined,'order-row'),info=node('div'),actions=node('div',undefined,'order-actions');info.append(node('h3',o.package_name),node('p',money(o.gross_price_vnd)+' · '+orderStatus(o)),node('small','Mã đơn: '+o.order_code));if(o.activated_at)info.append(node('small','Kích hoạt: '+new Date(o.activated_at).toLocaleString('vi-VN')));if(['pending','provider_error'].includes(o.status)){const cancel=node('button','Hủy đơn','button secondary');cancel.type='button';cancel.onclick=async()=>{cancel.disabled=true;try{await api('cancel',{},o.id);await account();}catch(e){message('page-message',e.message,true);cancel.disabled=false;}};actions.append(cancel);}const refresh=node('button','Xem trạng thái','button secondary');refresh.type='button';refresh.onclick=()=>pollOrder(o.id);actions.append(refresh);if(['pending','provider_error'].includes(o.status)){const url=checkout(o.checkout_url);if(url){const a=node('a','Thanh toán','button primary');a.href=url;a.target='_blank';a.rel='noopener';actions.append(a);}}row.append(info,actions);$('orders').append(row);}}
  async function pollOrder(id,count=0){
    clearTimeout(pollTimer);if(!user)return;const version=++pollVersion,epoch=generation;
    try{
      const data=await api('order',undefined,id),order=data.order;if(version!==pollVersion)throw stale();
      await account();if(version!==pollVersion||epoch!==generation)throw stale();
      if(['pending','provider_error'].includes(order.status)&&count<60)pollTimer=setTimeout(()=>pollOrder(id,count+1),10000);
      else if(order.status==='fulfilled'){removeAttempt(id);message('page-message',order.activation_status==='awaiting_activation'?'Đã xác nhận thanh toán. Bạn có thể đăng nhập ứng dụng Fonez để kích hoạt gói.':'Đơn hàng đã hoàn tất.');if(dialogOrderId===id)closePurchase();}
    }catch(e){if(!quiet(e))message('page-message',e.message,true);}
  }
  $('reload-account').onclick=syncSession;
  $('reload-balance').onclick=()=>{message('page-message','');syncSession();};
  $('reload-subscriptions').onclick=()=>{message('page-message','');syncSession();};
  $('reload-catalog').onclick=loadCatalog;
  loadCatalog();account().then(()=>{const id=new URL(location.href).searchParams.get('order');if(id&&/^[a-f0-9-]{36}$/.test(id))pollOrder(id);}).catch(e=>{if(user&&!quiet(e))message('page-message',e.message,true);});
})();
