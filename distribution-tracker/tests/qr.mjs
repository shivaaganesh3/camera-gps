import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const qr=vm.runInNewContext(readFileSync(new URL('../worker/qrcode.js',import.meta.url),'utf8')+'\n;qrcode;', {});
for (const id of ['campus-fictional-a','campus-fictional-b']) {
  const url='https://example.invalid/intake?college='+encodeURIComponent(id);
  const a=qr(0,'M');a.addData(url);a.make();
  assert.ok(a.getModuleCount()>20);
  assert.ok(a.createDataURL(4,4).startsWith('data:image/gif;base64,'));
}
console.log('PASS two different scoped campus intake URLs produce local QR GIFs');
