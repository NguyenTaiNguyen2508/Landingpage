"use strict";
const adapter=require('../lib/node-adapter.cjs');
module.exports=async function download(req,res){
  const {handleDownload}=await import('../lib/download.mjs');
  return adapter.respond(await handleDownload(adapter.request(req)),res);
};
