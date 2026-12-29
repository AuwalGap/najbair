const fs=require('fs'),path=require('path');
for(const n of ['icon','adaptive-icon','splash','favicon']){
  const src=path.join(__dirname,'..','assets-src',n+'.png.b64');
  const dst=path.join(__dirname,'..','assets',n+'.png');
  fs.mkdirSync(path.dirname(dst),{recursive:true});
  fs.writeFileSync(dst,Buffer.from(fs.readFileSync(src,'utf8').trim(),'base64'));
  console.log('generated',dst);
}
