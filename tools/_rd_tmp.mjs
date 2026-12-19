import fs from 'node:fs';
const [,, fam, name] = process.argv;
const j = JSON.parse(fs.readFileSync(`ui/art/${fam}.json`,'utf8'));
const { inflateSync } = await import('node:zlib');
const buf = fs.readFileSync(`ui/art/${fam}.png`);
// minimal PNG decode (RGBA8, no interlace)
let p=8, W,H, idat=[];
while(p<buf.length){const len=buf.readUInt32BE(p), t=buf.toString('ascii',p+4,p+8), d=buf.subarray(p+8,p+8+len);
 if(t==='IHDR'){W=d.readUInt32BE(0);H=d.readUInt32BE(4);} if(t==='IDAT')idat.push(d); p+=12+len;}
const raw=inflateSync(Buffer.concat(idat)), bpp=4, st=W*bpp, out=Buffer.alloc(H*st);
for(let y=0;y<H;y++){const f=raw[y*(st+1)];for(let x=0;x<st;x++){const a=x>=bpp?out[y*st+x-bpp]:0,b=y?out[(y-1)*st+x]:0,c=(x>=bpp&&y)?out[(y-1)*st+x-bpp]:0;let v=raw[y*(st+1)+1+x];
 if(f===1)v+=a;else if(f===2)v+=b;else if(f===3)v+=(a+b)>>1;else if(f===4){const pp=a+b-c,pa=Math.abs(pp-a),pb=Math.abs(pp-b),pc=Math.abs(pp-c);v+=pa<=pb&&pa<=pc?a:pb<=pc?b:c;}out[y*st+x]=v&255;}}
const key={};for(const l of fs.readFileSync('ui/art/key.gpl','utf8').split('\n')){const m=l.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S)/);if(m)key[`${m[1]},${m[2]},${m[3]}`]=m[4];}
const r=j.frames[name].frame;
for(let y=r.y;y<r.y+r.h;y++){let s='';for(let x=r.x;x<r.x+r.w;x++){const i=y*st+x*4;s+=out[i+3]?(key[`${out[i]},${out[i+1]},${out[i+2]}`]??'?'):'.';}console.log(s);}
