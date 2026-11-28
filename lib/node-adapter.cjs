'use strict';
exports.request=function(req){
  const headers=new Headers();for(const [name,value]of Object.entries(req.headers||{}))if(value!==undefined)headers.set(name,String(value));
  const body=['GET','HEAD'].includes(req.method)?undefined:req.body===undefined?undefined:JSON.stringify(req.body);
  return new Request(new URL(req.url,'https://landing.invalid'),{method:req.method,headers,body});
};
exports.respond=async function(response,res){
  res.statusCode=response.status;for(const [name,value]of response.headers)res.setHeader(name,value);
  const body=await response.text();res.end(body||undefined);
};
