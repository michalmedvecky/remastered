// Portable release checks: needs only this checkout, never the developer's analysis directory.
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {verifyHD} from './verify-hd-assets.mjs';
import {buildInfo} from './build-info.mjs';
const root=new URL('../',import.meta.url),hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const data=JSON.parse(await fs.readFile(new URL('assets/game-data.json',root))),meta=JSON.parse(await fs.readFile(new URL('build.json',root))),html=await fs.readFile(new URL('index.html',root),'utf8');
const info=buildInfo(process.env);
if(!/^[a-f0-9]{64}$/.test(meta.sourceSnapshot)||!html.includes('content="'+meta.sourceSnapshot+'"'))throw Error('Source snapshot missing or inconsistent');
if(meta.repository!==(info?.repository??null)||meta.commit!==(info?.commit??null)||meta.release!==!!info)throw Error('Build identity does not match requested release');
if(meta.assetCount!==61||Object.keys(data.resources).length!==61)throw Error('Unexpected original resource count');
const match=html.match(/<script>globalThis\.__EMBEDDED_ASSETS__=([\s\S]*?)<\/script>/);if(!match)throw Error('Embedded assets missing');const embedded=JSON.parse(match[1]);
for(const[name,resource]of Object.entries(data.resources)){const bytes=await fs.readFile(new URL('assets/'+name,root));if(hash(bytes)!==resource.sha256||hash(Buffer.from(embedded[name]??'','base64'))!==resource.sha256)throw Error('Resource hash mismatch '+name);}
const script=html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];if(!script||/^\s*(import|export)\s/m.test(script)||html.includes('src="src/app.mjs"')||html.includes('<!-- BUILD_INFO -->'))throw Error('Standalone bundling incomplete');
if(info&&!html.includes(info.commitUrl))throw Error('GitHub commit link missing');
await verifyHD();
console.log('Verified 845 remaster frame bindings, standalone HTML, 61 embedded asset hashes, source snapshot and '+(info?'release commit':'explicit local identity'));
