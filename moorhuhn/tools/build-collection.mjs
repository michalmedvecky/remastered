import{execFileSync}from'node:child_process';import{readFile,writeFile,mkdir,cp,rm}from'node:fs/promises';import{fileURLToPath}from'node:url';
const root=new URL('../',import.meta.url);execFileSync(process.execPath,['tools/build.mjs'],{cwd:fileURLToPath(root),stdio:'inherit'});
let html=await readFile(new URL('index.html',root),'utf8');const marker='<div class="build-info" aria-label="Source version">Zdrojový commit zatím není přiřazen.</div>';
if(!html.includes(marker))throw Error('Collection build requires honest local source identity');
const info=`<div class="build-info"><a href="https://github.com/michalmedvecky/remastered/tree/main/moorhuhn" target="_blank" rel="noopener noreferrer">GitHub</a> · <a id="build-commit">Local preview</a></div><script type="module">if(/^https?:$/.test(location.protocol)){try{const m=await fetch('./build.json',{cache:'no-store'}).then(r=>r.json());if(m.buildSource==='ci'&&m.dirty===false&&/^[a-f0-9]{40}$/.test(m.commit)&&m.repository==='https://github.com/michalmedvecky/remastered'){const a=document.querySelector('#build-commit');a.textContent='Commit '+m.commit.slice(0,7);a.href=m.repository+'/commit/'+m.commit;a.target='_blank';a.rel='noopener noreferrer';}}catch{}}</script>`;
html=html.replace(marker,()=>info);await mkdir(new URL('dist/',root),{recursive:true});await writeFile(new URL('dist/index.html',root),html);console.log('Prepared /moorhuhn/ collection runtime; shared snapshot injects build.json');

await rm(new URL('dist/hd/',root),{recursive:true,force:true});
await cp(new URL('hd/',root),new URL('dist/hd/',root),{recursive:true});
