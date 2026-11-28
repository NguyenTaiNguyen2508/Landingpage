import {handleDownload} from '../../lib/download.mjs';
export function onRequest({request}){return handleDownload(request);}
