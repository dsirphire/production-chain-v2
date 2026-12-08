import {copyFile, mkdir, readFile, writeFile} from 'node:fs/promises';
for(const name of ['config.js','manifest.json','icon.svg']) await copyFile(name,'dist/'+name);
await mkdir('dist/vendor',{recursive:true});
await copyFile('node_modules/html5-qrcode/html5-qrcode.min.js','dist/vendor/html5-qrcode.min.js');
await copyFile('node_modules/jsbarcode/dist/JsBarcode.all.min.js','dist/vendor/JsBarcode.all.min.js');
let html=await readFile('dist/index.html','utf8');
html=html.replace('https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js','./vendor/html5-qrcode.min.js').replace('https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js','./vendor/JsBarcode.all.min.js');
await writeFile('dist/index.html',html);
