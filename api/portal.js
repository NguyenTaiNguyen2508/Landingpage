"use strict";
const {isIP}=require('node:net');
const adapter=require('../lib/node-adapter.cjs');
module.exports=async function portal(req,res){
  const {handlePortal}=await import('../lib/portal.mjs');
  const clientIP=process.env.VERCEL==='1'?String(req.headers['x-vercel-forwarded-for']||'').split(',')[0].trim():req.socket?.remoteAddress;
  return adapter.respond(await handlePortal(adapter.request(req),process.env,{clientIP:isIP(clientIP||'')?clientIP:undefined}),res);
};
