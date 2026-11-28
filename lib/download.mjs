const GATEWAY='https://fonez.duckdns.org';
export async function handleDownload(request){
  const headers={'Cache-Control':'no-store'};
  const reply=(status,body,extra={})=>new Response(request.method==='HEAD'||status===204?null:body,{status,headers:{...headers,...extra}});
  if(!['GET','HEAD'].includes(request.method))return reply(405,null,{Allow:'GET, HEAD'});
  const params=new URL(request.url).searchParams,metadata=params.get('metadata')==='1',edition=params.get('format')||'portable';
  if(!['portable','msi'].includes(edition))return reply(400,'Định dạng tải không hợp lệ.');
  const msi=edition==='msi',path=msi?'app-installers':'app-updates',extension=msi?'msi':'exe';
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{
    const upstream=await fetch(`${GATEWAY}/v1/${path}/stable`,{headers:{Accept:'application/json'},cache:'no-store',redirect:'manual',signal:controller.signal});
    if(msi&&upstream.status===204)return reply(metadata?204:404,metadata?null:'Chưa có bộ cài MSI được phát hành.');
    if(upstream.status!==200)throw Error('Release unavailable');
    const data=await upstream.json(),payload=msi?data:data.payload,version=msi?payload?.installer_version:payload?.version;
    if(payload?.schema!==1||payload.app!=='fonez'||payload.channel!=='stable'||payload.platform!=='windows-x86_64'||(msi&&payload.format!=='msi')||!/^[a-f0-9]{64}$/.test(payload.sha256)||payload.download_path!==`/v1/${path}/artifacts/${payload.sha256}.${extension}`||typeof version!=='string'||!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(version)||!Number.isSafeInteger(payload.size)||payload.size<=0)throw Error('Invalid release');
    const release={url:GATEWAY+payload.download_path,format:edition,version,size:payload.size};
    return metadata?reply(200,JSON.stringify(release),{'Content-Type':'application/json; charset=utf-8'}):reply(302,null,{Location:release.url});
  }catch{return reply(503,'Chưa lấy được bản tải Fonez. Vui lòng thử lại sau hoặc nhắn Zalo để được hỗ trợ.',{'Content-Type':'text/plain; charset=utf-8'});}
  finally{clearTimeout(timer);}
}
