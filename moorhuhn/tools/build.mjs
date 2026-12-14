import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {buildInfo,buildFooter} from './build-info.mjs';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const data=JSON.parse(await fs.readFile(path.join(root,'assets/game-data.json'),'utf8')),embedded={};
const hd=JSON.parse(await fs.readFile(path.join(root,'hd/manifest.json')));
const info=buildInfo(process.env),digest=createHash('sha256');
for(const name of ['index.template.html','package.json','tools/build.mjs','tools/build-info.mjs',...['model.mjs','renderer.mjs','scenes.mjs','hd.mjs','app.mjs','style.css'].map(n=>'src/'+n),'assets/game-data.json','hd/manifest.json',...Object.keys(data.resources).sort().map(n=>'assets/'+n)]){digest.update(name+'\0');digest.update(await fs.readFile(path.join(root,name)));digest.update('\0');}
const metadata={schemaVersion:1,game:'moorhuhn',version:JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8')).version,release:!!info,repository:info?.repository??null,commit:info?.commit??null,commitUrl:info?.commitUrl??null,sourceSnapshot:digest.digest('hex'),assetCount:Object.keys(data.resources).length};
for(const name of ['game-data.json',...Object.keys(data.resources)])embedded[name]=(await fs.readFile(path.join(root,'assets',name))).toString('base64');
let code='';for(const name of ['model.mjs','renderer.mjs','scenes.mjs','hd.mjs','app.mjs'])code+=(await fs.readFile(path.join(root,'src',name),'utf8')).replace(/^import .*?;\s*$/gm,'').replace(/\bexport (?=(?:class|const|function|async))/g,'')+'\n';
let html=await fs.readFile(path.join(root,'index.template.html'),'utf8');html=html.replace('<link rel="stylesheet" href="src/style.css">','<style>'+await fs.readFile(path.join(root,'src/style.css'),'utf8')+'</style>');
if(html.split('<!-- BUILD_INFO -->').length!==2)throw new Error('Expected exactly one build metadata placeholder');
html=html.replace('<!-- BUILD_INFO -->',()=>buildFooter(info));
html=html.replace('</head>',()=>'<meta name="source-snapshot" content="'+metadata.sourceSnapshot+'"></head>');
html=html.replace('<script type="module" src="src/app.mjs"></script>','<script>globalThis.__HD_MANIFEST__='+JSON.stringify(hd)+';globalThis.__REMASTER_HIT__='+JSON.stringify((await fs.readFile(path.join(root,'hd',hd.hitData.src))).toString('base64'))+'</script><script>globalThis.__EMBEDDED_ASSETS__='+JSON.stringify(embedded)+'</script><script type="module">'+code.replaceAll('</script','<\\/script')+'</script>');
await fs.writeFile(path.join(root,'index.html'),html);await fs.writeFile(path.join(root,'build.json'),JSON.stringify(metadata,null,2)+'\n');console.log('Built standalone index.html ('+(html.length/1024/1024).toFixed(1)+' MiB), build.json; '+(info?'commit '+info.commit:'local build, no assigned commit')+'. Original assets unchanged; HD PNG sidecar required.');
