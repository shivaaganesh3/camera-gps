import fs from 'node:fs';
const page=fs.readFileSync(new URL('../worker/ui.html',import.meta.url),'utf8');
const api=fs.readFileSync(new URL('../worker/api.js',import.meta.url),'utf8');
fs.writeFileSync(new URL('../worker/index.js',import.meta.url),'const PAGE = '+JSON.stringify(page)+';\n'+api);
