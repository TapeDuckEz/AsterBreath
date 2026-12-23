// Original orbit-shaped app icon, generated deterministically without any external artwork.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const size=1024,dir=path.join(__dirname,'..','assets');fs.mkdirSync(dir,{recursive:true});
const table=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function chunk(type,data){const header=Buffer.alloc(8);header.writeUInt32BE(data.length);header.write(type,4);let crc=0xffffffff;
 for(const b of Buffer.concat([Buffer.from(type),data]))crc=table[(crc^b)&255]^(crc>>>8);
 const end=Buffer.alloc(4);end.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([header,data,end]);}
function make(transparent){const raw=Buffer.alloc((size*4+1)*size);for(let y=0;y<size;y++)for(let x=0;x<size;x++){
 const X=(x-size/2)/size,Y=(y-size/2)/size,d=Math.hypot(X,Y),bg=Math.exp(-d*d*13);let c=[11+13*bg,23+37*bg,37+41*bg],alpha=transparent?0:255;
 const ring=(r,w)=>Math.exp(-(((d-r)/w)**2));
 const ellipse=(angle,rx,ry)=>{const a=X*Math.cos(angle)+Y*Math.sin(angle),b=-X*Math.sin(angle)+Y*Math.cos(angle);return Math.exp(-(((Math.hypot(a/rx,b/ry)-1)/.025)**2));};
 const line=Math.max(ring(.19,.006),ring(.13,.004),ellipse(.6,.27,.11),ellipse(-.6,.27,.11),Math.exp(-d*d/.002));
 const glow=ring(.19,.035)*.30,light=Math.min(1,line+glow),accent=[82,216,200];
 if(transparent){c=accent;alpha=Math.round(light*255);}else c=c.map((v,i)=>Math.round(v+(accent[i]-v)*light));
 const off=y*(size*4+1)+1+x*4;raw[off]=c[0];raw[off+1]=c[1];raw[off+2]=c[2];raw[off+3]=alpha;
 } const h=Buffer.alloc(13);h.writeUInt32BE(size,0);h.writeUInt32BE(size,4);h[8]=8;h[9]=6;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);}
fs.writeFileSync(path.join(dir,'icon.png'),make(false));fs.writeFileSync(path.join(dir,'adaptive-icon.png'),make(true));
