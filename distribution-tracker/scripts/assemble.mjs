import fs from 'node:fs';
const lib=fs.readFileSync('worker/qrcode.js','utf8');
const raw=fs.readFileSync('worker/ui.html','utf8');
new Function(lib);
new Function(raw.split('<script>__QRLIB__</script><script>')[1].split('</script>')[0]);
const ui=raw.replace('__QRLIB__',()=>lib.replaceAll('</script','<\\/script'));
fs.writeFileSync('worker/index.js','const PAGE='+JSON.stringify(ui)+';\n'+fs.readFileSync('worker/api.js','utf8'))
