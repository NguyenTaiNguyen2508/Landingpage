import {handlePortal} from '../../lib/portal.mjs';
export function onRequest({request,env}){
  return handlePortal(request,env,{clientIP:request.headers.get('CF-Connecting-IP')});
}
