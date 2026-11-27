const OPT = { pixelBudget: 2.5e6, borderMargin: 0.3 };

// ---------- tiny inflate (PNG decode; no DecompressionStream in the plugin sandbox) ----------
function Tree(){this.table=new Uint16Array(16);this.trans=new Uint16Array(288);}
function Data(s,d){this.source=s;this.sourceIndex=0;this.tag=0;this.bitcount=0;this.dest=d;this.destLen=0;this.ltree=new Tree();this.dtree=new Tree();}
const sltree=new Tree(),sdtree=new Tree(),lbits=new Uint8Array(30),lbase=new Uint16Array(30),dbits=new Uint8Array(30),dbase=new Uint16Array(30);
const clcidx=new Uint8Array([16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15]),ctree=new Tree(),lens=new Uint8Array(320),offs=new Uint16Array(16);
function bbase(bits,base,delta,first){let i,s;for(i=0;i<delta;++i)bits[i]=0;for(i=0;i<30-delta;++i)bits[i+delta]=i/delta|0;for(s=first,i=0;i<30;++i){base[i]=s;s+=1<<bits[i];}}
function fixed(lt,dt){let i;for(i=0;i<7;++i)lt.table[i]=0;lt.table[7]=24;lt.table[8]=152;lt.table[9]=112;for(i=0;i<24;++i)lt.trans[i]=256+i;for(i=0;i<144;++i)lt.trans[24+i]=i;for(i=0;i<8;++i)lt.trans[168+i]=280+i;for(i=0;i<112;++i)lt.trans[176+i]=144+i;for(i=0;i<5;++i)dt.table[i]=0;dt.table[5]=32;for(i=0;i<32;++i)dt.trans[i]=i;}
function build(t,l,off,num){let i,s;for(i=0;i<16;++i)t.table[i]=0;for(i=0;i<num;++i)t.table[l[off+i]]++;t.table[0]=0;for(s=0,i=0;i<16;++i){offs[i]=s;s+=t.table[i];}for(i=0;i<num;++i)if(l[off+i])t.trans[offs[l[off+i]]++]=i;}
function gbit(d){if(!d.bitcount--){d.tag=d.source[d.sourceIndex++];d.bitcount=7;}const b=d.tag&1;d.tag>>>=1;return b;}
function rbits(d,n,base){if(!n)return base;while(d.bitcount<24){d.tag|=(d.source[d.sourceIndex++]|0)<<d.bitcount;d.bitcount+=8;}const v=d.tag&(0xffff>>>(16-n));d.tag>>>=n;d.bitcount-=n;return v+base;}
function dsym(d,t){while(d.bitcount<24){d.tag|=(d.source[d.sourceIndex++]|0)<<d.bitcount;d.bitcount+=8;}let s=0,c=0,l=0,tag=d.tag;do{c=2*c+(tag&1);tag>>>=1;++l;s+=t.table[l];c-=t.table[l];}while(c>=0);d.tag=tag;d.bitcount-=l;return t.trans[s+c];}
function dtrees(d,lt,dt){let i,num,len;const hl=rbits(d,5,257),hd=rbits(d,5,1),hc=rbits(d,4,4);for(i=0;i<19;++i)lens[i]=0;for(i=0;i<hc;++i)lens[clcidx[i]]=rbits(d,3,0);build(ctree,lens,0,19);for(num=0;num<hl+hd;){const sym=dsym(d,ctree);if(sym===16){const p=lens[num-1];for(len=rbits(d,2,3);len;--len)lens[num++]=p;}else if(sym===17){for(len=rbits(d,3,3);len;--len)lens[num++]=0;}else if(sym===18){for(len=rbits(d,7,11);len;--len)lens[num++]=0;}else lens[num++]=sym;}build(lt,lens,0,hl);build(dt,lens,hl,hd);}
function iblk(d,lt,dt){for(;;){let sym=dsym(d,lt);if(sym===256)return;if(sym<256)d.dest[d.destLen++]=sym;else{sym-=257;const len=rbits(d,lbits[sym],lbase[sym]);const ds=dsym(d,dt);const o=d.destLen-rbits(d,dbits[ds],dbase[ds]);for(let i=o;i<o+len;++i)d.dest[d.destLen++]=d.dest[i];}}}
function ublk(d){while(d.bitcount>8){d.sourceIndex--;d.bitcount-=8;}const len=256*d.source[d.sourceIndex+1]+d.source[d.sourceIndex];d.sourceIndex+=4;for(let i=len;i;--i)d.dest[d.destLen++]=d.source[d.sourceIndex++];d.bitcount=0;}
function inflate(src,dest){const d=new Data(src,dest);let fin,bt;do{fin=gbit(d);bt=rbits(d,2,0);if(bt===0)ublk(d);else if(bt===1)iblk(d,sltree,sdtree);else if(bt===2){dtrees(d,d.ltree,d.dtree);iblk(d,d.ltree,d.dtree);}else throw new Error('bad deflate block');}while(!fin);}
fixed(sltree,sdtree);bbase(lbits,lbase,4,3);bbase(dbits,dbase,2,1);lbits[28]=0;lbase[28]=258;

// ---------- color math (WCAG 2.x) ----------
const lin=v=>v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);
const Lum=c=>0.2126*lin(c.r)+0.7152*lin(c.g)+0.0722*lin(c.b);
const ratio=(a,b)=>{const x=Lum(a),y=Lum(b);return(Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);};
const blend=(t,a,b)=>({r:t.r*a+b.r*(1-a),g:t.g*a+b.g*(1-a),b:t.b*a+b.b*(1-a)});
const hex=c=>'#'+[c.r,c.g,c.b].map(v=>Math.max(0,Math.min(255,Math.round(v*255))).toString(16).padStart(2,'0')).join('').toUpperCase();
const r2=x=>Math.round(x*100)/100;
const BLACK={r:0,g:0,b:0},WHITE={r:1,g:1,b:1};


async function scanFrame(root){
  const R0=root.absoluteBoundingBox;
  const inter=(a,b)=>{if(!a)return b;if(!b)return a;const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y),x2=Math.min(a.x+a.width,b.x+b.width),y2=Math.min(a.y+a.height,b.y+b.height);return{x,y,width:Math.max(0,x2-x),height:Math.max(0,y2-y)};};
  const inside=(bb,x,y)=>bb&&x>=bb.x&&x<=bb.x+bb.width&&y>=bb.y&&y<=bb.y+bb.height;
  const order=[];
  function walk(n,op,clip){if(n.visible===false)return;const o=op*(typeof n.opacity==='number'?n.opacity:1);order.push({n,o,bb:n.absoluteBoundingBox,clip,isMask:!!n.isMask});if('children' in n){const cc=(n.clipsContent&&n.absoluteBoundingBox)?inter(clip,n.absoluteBoundingBox):clip;let mc=null;for(const c of n.children){if(c.visible!==false&&c.isMask&&c.absoluteBoundingBox){mc=c.absoluteBoundingBox;walk(c,o,cc);continue;}walk(c,o,mc?inter(cc,mc):cc);}}}
  walk(root,1,null);

  // ---------- structural background ----------
  const NONRECT=new Set(['VECTOR','ELLIPSE','POLYGON','STAR','LINE','BOOLEAN_OPERATION']);
  function gradAt(p,bb,x,y){const st=p.gradientStops;if(p.type!=='GRADIENT_LINEAR'||!p.gradientTransform||!bb.width||!bb.height)return st.map(s=>({c:s.color,a:s.color.a??1}));const u=(x-bb.x)/bb.width,v=(y-bb.y)/bb.height,T=p.gradientTransform;let t=Math.max(0,Math.min(1,T[0][0]*u+T[0][1]*v+T[0][2]));let i=0;while(i<st.length-1&&st[i+1].position<t)i++;const A=st[i],B=st[Math.min(i+1,st.length-1)];const f=B.position>A.position?Math.max(0,Math.min(1,(t-A.position)/(B.position-A.position))):0;return[{c:{r:A.color.r+(B.color.r-A.color.r)*f,g:A.color.g+(B.color.g-A.color.g)*f,b:A.color.b+(B.color.b-A.color.b)*f},a:(A.color.a??1)+((B.color.a??1)-(A.color.a??1))*f}];}
  function bgAt(idx,x,y){const stack=[];let nonRect=false;for(let j=idx-1;j>=0;j--){const it=order[j];if(it.isMask||!inside(it.bb,x,y)||(it.clip&&!inside(it.clip,x,y)))continue;const n=it.n;if(n.type==='TEXT'||!('fills' in n)||!Array.isArray(n.fills))continue;const fl=n.fills.filter(p=>p.visible!==false&&(p.opacity??1)>0);if(!fl.length)continue;if(NONRECT.has(n.type))nonRect=true;for(let k=fl.length-1;k>=0;k--){const p=fl[k],pa=(p.opacity??1)*it.o;if(p.type==='SOLID'){stack.push([{c:p.color,a:pa}]);if(pa>=0.999)return comp(stack,null,nonRect);}else if(p.type.startsWith('GRADIENT')){const cs=gradAt(p,it.bb,x,y).map(s=>({c:s.c,a:s.a*pa}));stack.push(cs);if(cs.every(s=>s.a>=0.999))return comp(stack,null,nonRect);}else return comp(stack,p.type,nonRect);}}return comp(stack,null,nonRect);}
  function comp(stack,image,nonRect){let c=image?[BLACK,WHITE]:[WHITE];for(let m=stack.length-1;m>=0;m--){const nx=[];for(const b of c)for(const s of stack[m])nx.push(blend(s.c,s.a,b));c=nx.slice(0,24);}return{cands:c,image,nonRect};}

  // per-segment rectangle for multi-line nodes with mixed colors (e.g. calendar columns)
  function segRect(n,bb,s,multiFg){if(!multiFg||n.textAutoResize!=='WIDTH_AND_HEIGHT')return bb;const lines=n.characters.split('\n');if(lines.length<2)return bb;const st=[];let p=0;for(const l of lines){st.push(p);p+=l.length+1;}const lo=i=>{let k=0;while(k+1<st.length&&st[k+1]<=i)k++;return k;};const a=lo(s.start),b=lo(Math.max(s.start,s.end-1)),h=bb.height/lines.length;return{x:bb.x,y:bb.y+a*h,width:bb.width,height:(b-a+1)*h};}

  const ICON=/icon|awesome|material|symbol|remix|xeicon|glyph/i;
  const linkId=n=>{let a=n;while(a&&String(a.id).startsWith('I'))a=a.parent;return a?a.id:n.id;};

  // ---------- pass 1: structural judgement for every text segment ----------
  // texts Figma does not render (clipped out, e.g. slider cards beyond the visible area) cannot be measured: list them instead of judging
  const stackKey=n=>{const b=n.absoluteBoundingBox;return[n.parent&&n.parent.id,n.characters,Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)].join('|');};const stacks=new Map();for(const e of order){const n=e.n;if(n.type!=='TEXT'||!n.absoluteBoundingBox||!n.characters||!n.characters.trim()||!n.absoluteRenderBounds)continue;const k=stackKey(n);if(!stacks.has(k))stacks.set(k,[]);stacks.get(k).push(n);}
  const items=[];const hidden=[];
  for(let i=0;i<order.length;i++){const{n,o,bb}=order[i];if(n.type!=='TEXT'||!bb||!n.characters||!n.characters.trim())continue;
    if(!n.absoluteRenderBounds){const ht=n.characters.replace(/\s+/g,' ').trim();if(/[\p{L}\p{N}]/u.test(ht))hidden.push({t:ht.slice(0,30),id:linkId(n),nid:n.id});continue;}
    const copies=stacks.get(stackKey(n))||[n];if(copies[copies.length-1]!==n)continue;let outer=null;for(const c of copies){const cs=(Array.isArray(c.strokes)?c.strokes:[]).filter(s=>s.visible!==false&&s.type==='SOLID');const cw=typeof c.strokeWeight==='number'?c.strokeWeight:0;if(cs.length&&cw>=1&&c.strokeAlign!=='INSIDE'&&c.absoluteRenderBounds&&(!outer||cw>outer.w))outer={c:cs[0].color,w:cw,rb:c.absoluteRenderBounds};}
    let segs;try{segs=n.getStyledTextSegments(['fills','fontSize','fontWeight','fontName']);}catch(e){continue;}
    const fgsAll=[];for(const s of segs){const f=(s.fills||[]).filter(x=>x.visible!==false&&x.type==='SOLID');if(f.length)fgsAll.push(f[0].color);}
    const multiFg=new Set(fgsAll.map(hex)).size>1;
    const strokes=(Array.isArray(n.strokes)?n.strokes:[]).filter(s=>s.visible!==false&&s.type==='SOLID');const sw=typeof n.strokeWeight==='number'?n.strokeWeight:0;
    for(const s of segs){const t=s.characters.replace(/\s+/g,' ').trim();if(!t)continue;
      const vf=(s.fills||[]).filter(p=>p.visible!==false);
      const isIcon=ICON.test(s.fontName.family)||!/[\p{L}\p{N}]/u.test(t);
      const large=s.fontSize>=24||(s.fontSize>=18.66&&s.fontWeight>=700);
      const req=isIcon||large?3:4.5;
      const it={t:t.slice(0,30),id:linkId(n),nid:n.id,req,icon:isIcon,large,size:s.fontSize,weight:s.fontWeight,why:[]};
      if(vf.length!==1||vf[0].type!=='SOLID'){it.final='check';it.why.push('글자색 단색 아님');items.push(it);continue;}
      const fg=vf[0].color,fa=(vf[0].opacity??1)*o;it.fg=hex(fg);it.fgc=fg;it.fgs=fgsAll;it.outer=outer;it.stacked=copies.length;it.glyph=n.absoluteRenderBounds;
      const rc=segRect(n,bb,s,multiFg);it.rect=rc;
      const pts=[[0.5,0.5],[0.2,0.2],[0.8,0.2],[0.2,0.8],[0.8,0.8]].map(([fx,fy])=>bgAt(i,rc.x+rc.width*fx,rc.y+rc.height*fy));
      const score=col=>pts.map(p=>{let w=99,wb;for(const b of p.cands){const r=ratio(blend(col.c,col.a,b),b);if(r<w){w=r;wb=b;}}return{w,wb};});
      let per=score({c:fg,a:fa});
      if(strokes.length&&sw>=1){const ps=score({c:strokes[0].color,a:(strokes[0].opacity??1)*o});if(Math.min(...ps.map(x=>x.w))>Math.min(...per.map(x=>x.w))){per=ps;it.why.push('외곽선 기준');}}
      const worst=per.reduce((a,b)=>b.w<a.w?b:a),best=per.reduce((a,b)=>b.w>a.w?b:a);
      it.rs=r2(worst.w);it.bg=hex(worst.wb);
      const img=pts.find(p=>p.image),nonRect=pts.some(p=>p.nonRect),uneven=worst.w<req&&best.w>=req;
      if(img)it.why.push('이미지 배경');if(nonRect)it.why.push('도형 배경');if(uneven)it.why.push('배경 불균일');
      it.sStatus=worst.w>=req?'pass':'fail';
      it.needPx=it.sStatus==='fail'||nonRect||uneven;
      if(!it.needPx)it.final='pass';
      items.push(it);}}

  // ---------- pass 2: rendered-pixel re-check (only suspect items) ----------
  const pxItems=items.filter(x=>x.needPx&&!x.final);
  let SC=0,W=0,H=0,px=null,stride=0,pxMs=0;
  if(pxItems.length){const t0=Date.now();SC=Math.min(1,Math.sqrt(OPT.pixelBudget/(R0.width*R0.height)));
    const png=await root.exportAsync({format:'PNG',constraint:{type:'SCALE',value:SC}});
    const dv=new DataView(png.buffer,png.byteOffset,png.byteLength);W=dv.getUint32(16);H=dv.getUint32(20);
    if(png[24]!==8||png[25]!==6||png[28]!==0)throw new Error('unexpected PNG format');
    let p=8;const ch=[];let tot=0;while(p<png.length){const len=dv.getUint32(p);const ty=String.fromCharCode(png[p+4],png[p+5],png[p+6],png[p+7]);if(ty==='IDAT'){ch.push(png.subarray(p+8,p+8+len));tot+=len;}if(ty==='IEND')break;p+=12+len;}
    const z=new Uint8Array(tot);let q=0;for(const c of ch){z.set(c,q);q+=c.length;}
    stride=W*4;const raw=new Uint8Array(H*(stride+1));inflate(z.subarray(2),raw);px=new Uint8Array(H*stride);
    for(let y=0;y<H;y++){const f=raw[y*(stride+1)],ri=y*(stride+1)+1,oi=y*stride;for(let x=0;x<stride;x++){const a=x>=4?px[oi+x-4]:0,b=y>0?px[oi-stride+x]:0,c=(x>=4&&y>0)?px[oi-stride+x-4]:0;let v=raw[ri+x];if(f===1)v+=a;else if(f===2)v+=b;else if(f===3)v+=(a+b)>>1;else if(f===4){const pp=a+b-c,pa=Math.abs(pp-a),pb=Math.abs(pp-b),pc=Math.abs(pp-c);v+=(pa<=pb&&pa<=pc)?a:(pb<=pc?b:c);}px[oi+x]=v&255;}}
    pxMs=Date.now()-t0;}
  // background clusters inside the text box, minus glyph pixels and anti-aliasing blends
  function ringBg(rb,col){const m=6;const x0=Math.max(0,Math.floor((rb.x-m-R0.x)*SC)),y0=Math.max(0,Math.floor((rb.y-m-R0.y)*SC)),x1=Math.min(W,Math.ceil((rb.x+rb.width+m-R0.x)*SC)),y1=Math.min(H,Math.ceil((rb.y+rb.height+m-R0.y)*SC));const ix0=Math.floor((rb.x-R0.x)*SC),iy0=Math.floor((rb.y-R0.y)*SC),ix1=Math.ceil((rb.x+rb.width-R0.x)*SC),iy1=Math.ceil((rb.y+rb.height-R0.y)*SC);const cs=[];for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){if(x>=ix0&&x<ix1&&y>=iy0&&y<iy1)continue;const i=y*stride+x*4;cs.push({r:px[i]/255,g:px[i+1]/255,b:px[i+2]/255});}if(cs.length<30)return null;cs.sort((a,b)=>ratio(col,a)-ratio(col,b));return cs[Math.floor(cs.length*0.10)];}
  function pixelBg(rc,fgs){const x0=Math.max(0,Math.floor((rc.x-R0.x)*SC)),y0=Math.max(0,Math.floor((rc.y-R0.y)*SC)),x1=Math.min(W,Math.ceil((rc.x+rc.width-R0.x)*SC)),y1=Math.min(H,Math.ceil((rc.y+rc.height-R0.y)*SC));
    const F=fgs.map(f=>[f.r*255,f.g*255,f.b*255]);const hist=new Map(),lh=new Map();let cnt=0;
    const LOGMIN=Math.log(0.05),LOGSPAN=Math.log(1.05)-Math.log(0.05);
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=y*stride+x*4,r=px[i],g=px[i+1],b=px[i+2];let near=false;for(const f of F){const a=r-f[0],bb=g-f[1],c=b-f[2];if(a*a+bb*bb+c*c<1600){near=true;break;}}if(near)continue;const k=(r>>3)<<10|(g>>3)<<5|(b>>3);const e=hist.get(k);if(e){e.n++;e.r+=r;e.g+=g;e.b+=b;}else hist.set(k,{n:1,r,g,b});
      const lk=Math.min(31,Math.floor((Math.log(Lum({r:r/255,g:g/255,b:b/255})+0.05)-LOGMIN)/LOGSPAN*32));const le=lh.get(lk);if(le){le.n++;le.r+=r;le.g+=g;le.b+=b;}else lh.set(lk,{n:1,r,g,b});cnt++;}
    if(!cnt)return{cols:[],approx:false};
    const cl=[...hist.values()].filter(e=>e.n>=Math.max(3,cnt*0.08)).map(e=>({r:e.r/e.n,g:e.g/e.n,b:e.b/e.n,n:e.n})).sort((a,b)=>b.n-a.n);
    const keep=[];for(const c of cl){let mix=false;for(const b of keep){for(const f of F){const vx=b.r-f[0],vy=b.g-f[1],vz=b.b-f[2],L2=vx*vx+vy*vy+vz*vz;if(!L2)continue;const t=((c.r-f[0])*vx+(c.g-f[1])*vy+(c.b-f[2])*vz)/L2;if(t>0.03&&t<0.97){const dx=c.r-(f[0]+vx*t),dy=c.g-(f[1]+vy*t),dz=c.b-(f[2]+vz*t);if(dx*dx+dy*dy+dz*dz<22*22){mix=true;break;}}}if(mix)break;}if(!mix)keep.push(c);}
    if(keep.length)return{cols:keep.map(c=>({r:c.r/255,g:c.g/255,b:c.b/255})),approx:false};
    // busy photo: no single color dominates. Contrast depends only on luminance, so group by luminance band (~10% ratio width)
    const bins=[...lh.values()].map(e=>({c:{r:e.r/e.n/255,g:e.g/e.n/255,b:e.b/e.n/255},n:e.n}));
    const lb=bins.filter(e=>e.n>=Math.max(3,cnt*0.10)).map(e=>e.c);
    return{cols:lb,approx:true,bins,cnt};}
  // pure background: the line-height padding strips directly above and below the glyphs (same x-range as the glyphs).
  // No glyph pixels here, so a lighter part of a photo/gradient cannot be mistaken for anti-aliasing.
  // Side padding (centered text in a wide box) is skipped: it is not behind any letter.
  // Returns the worst-10% pixel for this text color, or null when the strips are too small to trust.
  function paddingBg(rc,glyph,fgs,fgc){if(!glyph)return null;
    const y0=Math.max(0,Math.floor((rc.y-R0.y)*SC)),y1=Math.min(H,Math.ceil((rc.y+rc.height-R0.y)*SC));
    const gx0=Math.max(0,Math.floor((glyph.x-R0.x)*SC)),gx1=Math.min(W,Math.ceil((glyph.x+glyph.width-R0.x)*SC)),gy0=Math.floor((glyph.y-R0.y)*SC)-1,gy1=Math.ceil((glyph.y+glyph.height-R0.y)*SC)+1;
    const F=fgs.map(f=>[f.r*255,f.g*255,f.b*255]);const cs=[];
    for(let y=y0;y<y1;y++){if(y>=gy0&&y<gy1)continue;for(let x=gx0;x<gx1;x++){const i=y*stride+x*4,r=px[i],g=px[i+1],b=px[i+2];let near=false;for(const f of F){const a=r-f[0],bb=g-f[1],c=b-f[2];if(a*a+bb*bb+c*c<1600){near=true;break;}}if(!near)cs.push({r:r/255,g:g/255,b:b/255});}}
    if(cs.length<Math.max(30,(gx1-gx0)*(y1-y0)*0.15))return null;
    cs.sort((a,b)=>ratio(fgc,a)-ratio(fgc,b));return cs[Math.floor(cs.length*0.10)];}
  for(const it of pxItems){const res=pixelBg(it.rect,it.fgs);let bgs=res.cols;
    if(res.approx&&bgs.length)it.why.push('사진 배경 근사');
    // luminance spread over many bands: use the band at the worst 10% for this text color
    if(res.approx&&!bgs.length&&res.bins&&res.bins.length){const sb=res.bins.slice().sort((a,b)=>ratio(it.fgc,a.c)-ratio(it.fgc,b.c));let acc=0;for(const e of sb){acc+=e.n;if(acc>=res.cnt*0.10){bgs=[e.c];break;}}if(bgs.length)it.why.push('사진 배경 근사(하위 10%)');}
    const pad=it.why.includes('외곽선 기준')?null:paddingBg(it.rect,it.glyph,it.fgs,it.fgc);
    if(pad&&(!bgs.length||bgs.every(b=>ratio(it.fgc,pad)<ratio(it.fgc,b)))){bgs=bgs.concat([pad]);it.why.push('글자 여백 배경(하위 10%)');}
    if(!bgs.length){it.final=it.sStatus==='fail'&&it.why.length===0?'fail':'check';it.why.push('픽셀 측정 불가');continue;}
    let w=99,wb;for(const b of bgs){const r=ratio(it.fgc,b);if(r<w){w=r;wb=b;}}if(it.outer){const ob=ringBg(it.outer.rb,it.outer.c);if(ob){const orr=ratio(it.outer.c,ob);if(orr>w){w=orr;wb=ob;if(!it.why.includes('외곽선 기준'))it.why.push('외곽선 기준');}}}it.rp=r2(w);it.bgp=hex(wb);
    const pStatus=w>=it.req?'pass':'fail',uncertain=it.why.some(x=>x==='이미지 배경'||x==='도형 배경'||x==='배경 불균일');
    if(pStatus==='fail'&&it.sStatus==='fail')it.final='fail';
    else if(pStatus==='pass'&&it.sStatus==='pass')it.final='pass';
    else if(pStatus==='pass')it.final=uncertain?'pass':'check';
    else it.final=it.why.includes('이미지 배경')?'fail':'check';}

  // ---------- report ----------
  // effective ratio: pixel value when the pixel check decided the result, else structural
  const eff=x=>(x.rp!==undefined&&x.why.some(w=>w==='이미지 배경'||w==='도형 배경'||w==='배경 불균일'))?x.rp:Math.min(x.rs??99,x.rp??99);
  const clean=x=>{const o={t:x.t,id:x.id,nid:x.nid,req:x.req,r:r2(eff(x)),fg:x.fg,bg:x.bgp||x.bg};if(x.rp!==undefined){o.rs=x.rs;o.rp=x.rp;}if(x.why.length)o.why=x.why.join(',');if(x.stacked>1)o.stacked=x.stacked;o.size=x.size;o.weight=x.weight;return o;};
  const text=items.filter(x=>!x.icon),icons=items.filter(x=>x.icon);
  const fails=text.filter(x=>x.final==='fail').map(clean).sort((a,b)=>a.r-b.r);
  const groups={};for(const f of fails){const k=f.fg+' on '+f.bg;(groups[k]=groups[k]||[]).push(f.t);}
  return{frame:root.name,scale:r2(SC),pixelMs:pxMs,pixelChecked:pxItems.length,
    counts:{text:text.length,pass:text.filter(x=>x.final==='pass').length,fail:fails.length,check:text.filter(x=>x.final==='check').length,icons:icons.length,iconFail:icons.filter(x=>x.final==='fail').length,hidden:hidden.length},
    groups,fails:fails.slice(0,50),
    check:text.filter(x=>x.final==='check').map(clean).slice(0,30),
    iconFail:icons.filter(x=>x.final==='fail').map(clean).slice(0,15),
    border:text.filter(x=>x.final==='pass').map(clean).filter(x=>x.r<x.req+OPT.borderMargin).slice(0,15),
    hidden:hidden.slice(0,30)};
}

// ---------- fix-color suggestions (port of suggest_color.js) ----------
const TARGET_NORMAL = 4.7;
const TARGET_LARGE = 3.2;

function hexToRgb(h) {
  const s = h.replace('#', '');
  return { r: parseInt(s.slice(0, 2), 16) / 255, g: parseInt(s.slice(2, 4), 16) / 255, b: parseInt(s.slice(4, 6), 16) / 255 };
}

function rgbToHsl(c) {
  const max = Math.max(c.r, c.g, c.b);
  const min = Math.min(c.r, c.g, c.b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === c.r) h = (c.g - c.b) / d + (c.g < c.b ? 6 : 0);
  else if (max === c.g) h = (c.b - c.r) / d + 2;
  else h = (c.r - c.g) / d + 4;
  return { h: h / 6, s, l };
}

function hslToRgb(hsl) {
  const { h, s, l } = hsl;
  if (!s) return { r: l, g: l, b: l };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = t => {
    t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return { r: channel(h + 1 / 3), g: channel(h), b: channel(h - 1 / 3) };
}

function nearestPassingColor(colorHex, checks) {
  const color = hexToRgb(colorHex);
  const directions = new Set(checks.map(c => (Lum(color) <= Lum(hexToRgb(c.other)) ? -1 : 1)));
  if (directions.size !== 1) return null;
  const direction = [...directions][0];
  const hsl = rgbToHsl(color);
  for (let k = 0; k <= 1000; k++) {
    const l = hsl.l + direction * k / 1000;
    if (l < 0 || l > 1) break;
    const candidateHex = hex(hslToRgb({ h: hsl.h, s: hsl.s, l }));
    const candidate = hexToRgb(candidateHex);
    const ratios = checks.map(c => ratio(candidate, hexToRgb(c.other)));
    if (ratios.every((r, i) => r >= checks[i].target + 0.01)) {
      return { hex: candidateHex, ratio: r2(Math.min(...ratios)) };
    }
  }
  return null;
}

function buildSuggestions(fails) {
  const pairs = new Map();
  for (const f of fails) {
    const key = f.fg + ' on ' + f.bg;
    if (!pairs.has(key)) pairs.set(key, { fg: f.fg, bg: f.bg, items: [], target: TARGET_LARGE });
    const pair = pairs.get(key);
    pair.items.push(f);
    if (f.req > 3) pair.target = TARGET_NORMAL;
  }

  const pairList = [...pairs.values()].map(pair => {
    const worst = Math.min(...pair.items.map(i => i.r));
    const req = Math.max(...pair.items.map(i => i.req));
    return {
      fg: pair.fg,
      bg: pair.bg,
      worst,
      req,
      target: pair.target,
      items: pair.items,
      changeText: nearestPassingColor(pair.fg, [{ other: pair.bg, target: pair.target }]),
      changeBackground: nearestPassingColor(pair.bg, [{ other: pair.fg, target: pair.target }]),
    };
  });

  const usage = new Map();
  for (const pair of pairList) {
    for (const color of [pair.fg, pair.bg]) {
      if (!usage.has(color)) usage.set(color, []);
      usage.get(color).push(pair);
    }
  }

  const sharedColors = [];
  for (const [color, usedIn] of usage) {
    if (usedIn.length < 2) continue;
    const checks = usedIn.map(pair => ({ other: pair.fg === color ? pair.bg : pair.fg, target: pair.target }));
    const fix = nearestPassingColor(color, checks);
    if (!fix) continue;
    const itemCount = usedIn.reduce((sum, pair) => sum + pair.items.length, 0);
    const worst = Math.min(...usedIn.map(pair => pair.worst));
    sharedColors.push({ color, pairCount: usedIn.length, itemCount, worst, fix });
  }
  sharedColors.sort((a, b) => b.itemCount - a.itemCount || a.worst - b.worst);

  const groupIndex = pair => {
    const index = sharedColors.findIndex(s => s.color === pair.fg || s.color === pair.bg);
    return index === -1 ? sharedColors.length : index;
  };
  pairList.sort((a, b) => groupIndex(a) - groupIndex(b) || a.worst - b.worst);
  return { pairs: pairList, sharedColors };
}

// ---------- plugin ----------
const SCANNABLE = new Set(['FRAME', 'COMPONENT', 'INSTANCE', 'SECTION', 'GROUP', 'COMPONENT_SET']);

function selectedFrames() {
  return figma.currentPage.selection.filter(n => SCANNABLE.has(n.type) && n.absoluteBoundingBox);
}

function sendSelection() {
  const frames = selectedFrames();
  figma.ui.postMessage({
    type: 'selection',
    frames: frames.map(f => ({ id: f.id, name: f.name })),
    otherCount: figma.currentPage.selection.length - frames.length,
  });
}

async function runScan() {
  const frames = selectedFrames();
  if (!frames.length) {
    figma.ui.postMessage({ type: 'error', message: '점검할 프레임을 선택해 주세요.' });
    return;
  }
  figma.ui.postMessage({ type: 'start', total: frames.length });
  const results = [];
  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    figma.ui.postMessage({ type: 'progress', index: i, total: frames.length, name: frame.name });
    try {
      const result = await scanFrame(frame);
      result.frameId = frame.id;
      result.suggestions = buildSuggestions(result.fails);
      results.push(result);
    } catch (e) {
      results.push({ frame: frame.name, frameId: frame.id, error: String(e && e.message ? e.message : e) });
    }
  }
  figma.ui.postMessage({ type: 'done', fileKey: figma.fileKey || null, results });
}

async function focusNode(id) {
  const node = await figma.getNodeByIdAsync(id);
  if (!node || !('absoluteBoundingBox' in node)) {
    figma.ui.postMessage({ type: 'error', message: '레이어를 찾을 수 없습니다. 시안이 바뀌었으면 다시 점검해 주세요.' });
    return;
  }
  let page = node;
  while (page && page.type !== 'PAGE') page = page.parent;
  if (page && page !== figma.currentPage) await figma.setCurrentPageAsync(page);
  figma.currentPage.selection = [node];
  figma.viewport.scrollAndZoomIntoView([node]);
}

const UI_SIZE = { default: { width: 380, height: 640 }, min: { width: 300, height: 360 }, max: { width: 1200, height: 1400 } };

function clampSize(size) {
  const width = Math.round(Math.min(UI_SIZE.max.width, Math.max(UI_SIZE.min.width, Number(size.width) || UI_SIZE.default.width)));
  const height = Math.round(Math.min(UI_SIZE.max.height, Math.max(UI_SIZE.min.height, Number(size.height) || UI_SIZE.default.height)));
  return { width, height };
}

async function restoreSize() {
  try {
    const saved = await figma.clientStorage.getAsync('uiSize');
    if (saved) {
      const size = clampSize(saved);
      figma.ui.resize(size.width, size.height);
    }
  } catch (e) {
    figma.ui.resize(UI_SIZE.default.width, UI_SIZE.default.height);
  }
}

figma.showUI(__html__, { width: UI_SIZE.default.width, height: UI_SIZE.default.height, themeColors: true });
restoreSize();
figma.on('selectionchange', sendSelection);
sendSelection();

figma.ui.onmessage = async msg => {
  if (msg.type === 'scan') await runScan();
  else if (msg.type === 'focus') await focusNode(msg.id);
  else if (msg.type === 'notify') figma.notify(msg.message);
  else if (msg.type === 'resize') {
    const size = clampSize(msg);
    figma.ui.resize(size.width, size.height);
    if (msg.done) {
      try {
        await figma.clientStorage.setAsync('uiSize', size);
      } catch (e) {
        figma.notify('창 크기를 저장하지 못했습니다. 다음에 열 때는 기본 크기로 열립니다.');
      }
    }
  }
};
