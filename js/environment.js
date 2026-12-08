// بيئة المختبر منقولة من تجربة «تفاعلات الإحلال المزدوج» (المختبر العلمي التطبيقي الغامر)
// الغرفة 8.4×8 م وارتفاعها 3.2 م. المتعلم عند z≈0.1 ينظر نحو −z (السبورة).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FONT } from './textPanel.js';

const BRAND = { purple:'#7C3AED', amber:'#F59E0B', navy:'#0F172A', slate:'#4B515F', white:'#FFFFFF' };

export function buildEnvironment(scene, renderer){
const logoImg = new Image();
const ROOM = {x0:-4.2, x1:4.2, z0:-4.4, z1:3.6, h:3.2};
// باب المختبر الخلفي وممر التزلج خلفه (الممر أطول من المختبر: المسار 15 م ومساحة توقف بعده)
const DOOR = {x0:1.3, x1:3.1, h:2.3};
const CORR = {x0:-3.4, x1:24.5, z0:ROOM.z1, z1:7.8, h:3.2};
const LANE = {z:5.2, x0:1.9, half:.6};                 // خط الصفر عند x0، والعلامات كل 5 م على +x (شرقاً)
const RAMP = {x0:6.2, x1:9.2, z0:6.3, z1:7.8, h:.45};  // جزء مائل من الأرضية (مشهد الأخطاء)
const markX = (m) => LANE.x0 + m;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.15;
{ const pm=new THREE.PMREMGenerator(renderer); scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture; scene.environmentIntensity=.8; pm.dispose(); }
scene.background = new THREE.Color(0xE9ECEF);
scene.add(new THREE.HemisphereLight(0xffffff, 0xc4cad1, 1.4));
const benchLight = new THREE.DirectionalLight(0xffffff, 1.1); benchLight.position.set(0.5,4,1.5); benchLight.target.position.set(0,0.9,-0.7); scene.add(benchLight, benchLight.target);   // إضاءة مكان العمل من جهة المتعلم
const sun = new THREE.DirectionalLight(0xfff4e6, 1.55); sun.position.set(-7,4.5,.5); scene.add(sun);     // ضوء النوافذ (يسار)
const fill = new THREE.DirectionalLight(0xffffff, .55); fill.position.set(2.5,6,3); scene.add(fill);    // ضوء السقف

const std = (color, o={}) => new THREE.MeshStandardMaterial({color, roughness:.7, metalness:.05, ...o});
function box(w,h,d,mat,x,y,z,parent=scene){ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); parent.add(m); return m; }
function cyl(rt,rb,h,mat,x,y,z,parent=scene,seg=24){ const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),mat); m.position.set(x,y,z); parent.add(m); return m; }

/* خامات */
const envTex=[];
function canvasTex(w,h,draw,{repeat=null,text=false}={}){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8;
  if (repeat){ t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(...repeat); }
  const redraw=()=>{ const g=c.getContext('2d'); g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,w,h); draw(g,w,h); t.needsUpdate=true; };
  redraw(); if (text) envTex.push(redraw); return t;
}
const M = {
  /* لوحة المختبر المستقلة عن الهوية: أبيض دافئ · رمادي فاتح · أخضر Sage · رمادي فحمي */
  wall:  std(0xF3F4F1,{roughness:.92}), wall2:std(0xDCE3E0,{roughness:.92}), epoxy:std(0x80878B,{roughness:.45}), body:std(0xDCE3E0,{roughness:.55}),
  door:  std(0x87A293,{roughness:.5}), blue: std(0x87A293,{roughness:.5}), blueD:std(0x46515A,{roughness:.5}), brand:std(0x7C3AED,{roughness:.42}),   // blue = Sage (اسم قديم محفوظ)
  kick:  std(0x56656A,{roughness:.7}), metal:std(0xC5CBD2,{metalness:.85,roughness:.25}), steel:std(0x9AA2AB,{metalness:.9,roughness:.22}),
  frame: std(0x46515A,{metalness:.55,roughness:.38}), white:std(0xFAFAFA,{roughness:.5}), dark:std(0x2C3036,{roughness:.6}),
  grey:  std(0xC9CECB,{roughness:.5}), green:std(0x3E6B3A,{roughness:.8}), greenL:std(0x5B8C4A,{roughness:.8}), soil:std(0x4A3B2E,{roughness:1})
};
const S = new THREE.Group();          // العناصر الثابتة — تُدمج حسب الخامة لتقليل استدعاءات الرسم على Quest
const at = (x,y,z,ry=0,parent=S)=>{ const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry; parent.add(g); return g; };
function plane(w,h,mat,x,y,z,ry=0,parent=S){ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat); m.position.set(x,y,z); m.rotation.y=ry; parent.add(m); return m; }

/* ظل تلامس ناعم (بديل رخيص للظلال الديناميكية) */
const shadowTex = canvasTex(256,256,(g,w,h)=>{ g.filter='blur(22px)'; g.fillStyle='rgba(0,0,0,.9)'; g.fillRect(44,44,w-88,h-88); });
function contact(w,d,x,z,ry=0,op=.32){ const m=new THREE.Mesh(new THREE.PlaneGeometry(w*1.25,d*1.25), new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,opacity:op,depthWrite:false,color:0x1b2026}));
  m.rotation.set(-Math.PI/2,0,ry); m.position.set(x,.003,z); m.renderOrder=1; scene.add(m); return m; }

/* ---------- الأرضية والجدران والسقف ---------- */
{
  const floorT = canvasTex(1024,1024,(g,w,h)=>{
    g.fillStyle='#B8BEC4'; g.fillRect(0,0,w,h);
    for (let i=0;i<9000;i++){ const v=Math.random(); g.fillStyle = v<.5?`rgba(255,255,255,${.12+Math.random()*.2})`:`rgba(90,98,108,${.08+Math.random()*.15})`;
      g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2); }
    g.strokeStyle='rgba(150,158,166,.35)'; g.lineWidth=2; for (let i=0;i<=w;i+=512){ g.beginPath(); g.moveTo(i,0); g.lineTo(i,h); g.stroke(); }
  },{repeat:[4,4]});
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x1-ROOM.x0, ROOM.z1-ROOM.z0), new THREE.MeshStandardMaterial({map:floorT, roughness:.28, metalness:0}));
  fl.rotation.x=-Math.PI/2; fl.position.set(0,0,(ROOM.z0+ROOM.z1)/2); S.add(fl);
  const W=ROOM.x1-ROOM.x0, D=ROOM.z1-ROOM.z0, zc=(ROOM.z0+ROOM.z1)/2, H=ROOM.h;
  plane(W,H,M.wall,0,H/2,ROOM.z0,0);
  // الجدار الخلفي بفتحة باب عريضة تؤدي إلى ممر التزلج (DOOR)
  { const lw=DOOR.x0-ROOM.x0, rw=ROOM.x1-DOOR.x1, dw=DOOR.x1-DOOR.x0;
    plane(lw,H,M.wall2,ROOM.x0+lw/2,H/2,ROOM.z1,Math.PI); plane(rw,H,M.wall2,DOOR.x1+rw/2,H/2,ROOM.z1,Math.PI);
    plane(dw,H-DOOR.h,M.wall2,DOOR.x0+dw/2,DOOR.h+(H-DOOR.h)/2,ROOM.z1,Math.PI); }
  plane(D,H,M.wall,ROOM.x0,H/2,zc,Math.PI/2); plane(D,H,M.wall2,ROOM.x1,H/2,zc,-Math.PI/2);
  box(W,.1,.015,M.kick,0,.05,ROOM.z0+.008);
  { const lw=DOOR.x0-ROOM.x0, rw=ROOM.x1-DOOR.x1; box(lw,.1,.015,M.kick,ROOM.x0+lw/2,.05,ROOM.z1-.008); box(rw,.1,.015,M.kick,DOOR.x1+rw/2,.05,ROOM.z1-.008); }
  box(.015,.1,D,M.kick,ROOM.x0+.008,.05,zc); box(.015,.1,D,M.kick,ROOM.x1-.008,.05,zc);
  const ceilT = canvasTex(512,512,(g,w,h)=>{ g.fillStyle='#F4F4F2'; g.fillRect(0,0,w,h);
    for (let i=0;i<2500;i++){ g.fillStyle=`rgba(150,150,150,${Math.random()*.12})`; g.fillRect(Math.random()*w,Math.random()*h,2,2); }
    g.strokeStyle='#D3D5D6'; g.lineWidth=6; g.strokeRect(0,0,w,h); },{repeat:[W/.6,D/.6]});
  const ce=new THREE.Mesh(new THREE.PlaneGeometry(W,D), new THREE.MeshStandardMaterial({map:ceilT, roughness:.95})); ce.rotation.x=Math.PI/2; ce.position.set(0,H,zc); S.add(ce);
  // لوحات الإضاءة
  const lightM=new THREE.MeshBasicMaterial({color:0xFFFFFF}), lfM=std(0xDADDE0);
  for (const x of [-2.4,0,2.4]) for (const z of [-3.3,-1.5,.3,2.1]){
    const f=new THREE.Mesh(new THREE.PlaneGeometry(1.24,.64),lfM); f.rotation.x=Math.PI/2; f.position.set(x,H-.004,z); S.add(f);
    const p=new THREE.Mesh(new THREE.PlaneGeometry(1.18,.58),lightM); p.rotation.x=Math.PI/2; p.position.set(x,H-.008,z); S.add(p); }
  // فتحة التكييف
  box(.62,.03,.62,M.grey,1.2,H-.015,-.6); for (let i=0;i<4;i++) box(.5-i*.1,.012,.5-i*.1,std(0xA4ABB2),1.2,H-.035-i*.004,-.6);
  // جهاز العرض
  cyl(.015,.015,.3,M.metal,0,H-.15,-2.3); box(.34,.12,.3,M.white,0,H-.33,-2.3); cyl(.04,.04,.03,M.dark,0,H-.33,-2.46).rotation.x=Math.PI/2;
}

/* ---------- وحدة خزائن جانبية (أبيض + أزرق، سطح إيبوكسي أسود) ---------- */
function faucet(parent,x,y,z,h=.28,r=.07){
  cyl(.016,.02,.03,M.steel,x,y+.015,z,parent);
  cyl(.009,.009,h,M.steel,x,y+h/2,z,parent);
  const arc=new THREE.Mesh(new THREE.TorusGeometry(r,.009,8,20,Math.PI),M.steel); arc.rotation.y=Math.PI/2; arc.position.set(x,y+h,z+r); parent.add(arc);
  cyl(.009,.009,.05,M.steel,x,y+h-.025,z+2*r,parent);
  box(.06,.012,.012,M.steel,x+.04,y+.06,z,parent);
}
function counter(len, depth, {h=.9, sink=null, parent=S, pattern=[0,1,0]}={}){
  const g=new THREE.Group(); parent.add(g);
  const bodyH=h-.035-.1, fz=depth/2;
  box(len-.04,.1,depth-.1,M.kick,0,.05,-.05,g);
  box(len-.02,bodyH,depth-.04,M.body,0,.1+bodyH/2,-.02,g);
  const n=Math.max(1,Math.round(len/.6)), mw=(len-.02)/n;
  for (let i=0;i<n;i++){
    const x=-len/2+.01+mw*(i+.5);
    if (sink!==null && Math.abs(x-sink)<mw/2){ box(mw-.012,bodyH-.03,.018,M.door,x,.1+bodyH/2,fz-.012,g); continue; }
    if (pattern[i%pattern.length]===1){
      const dh=(bodyH-.02)/3;
      for (let k=0;k<3;k++){ const y=.11+dh*(k+.5); box(mw-.012,dh-.012,.02,M.blue,x,y,fz-.012,g); box(mw*.42,.012,.016,M.metal,x,y+dh/2-.045,fz+.006,g); }
    } else {
      box(mw-.012,bodyH-.03,.018,M.door,x,.1+bodyH/2,fz-.012,g);
      box(.012,.11,.016,M.metal,x+(i%2?-1:1)*(mw/2-.06),.1+bodyH-.11,fz+.006,g);
    }
  }
  box(len+.03,.035,depth+.03,M.epoxy,0,h-.0175,0,g);
  if (sink!==null){ box(.56,.004,.42,M.steel,sink,h+.002,.02,g); box(.48,.006,.34,std(0x1E2226,{roughness:.25}),sink,h+.004,.02,g); faucet(g,sink,h,-depth/2+.07); }
  return g;
}
function plant(x,y,z,s=1,parent=S){
  cyl(.07*s,.055*s,.13*s,M.white,x,y+.065*s,z,parent); cyl(.062*s,.062*s,.01,M.soil,x,y+.128*s,z,parent);
  for (let i=0;i<9;i++){ const a=i/9*Math.PI*2, l=new THREE.Mesh(new THREE.SphereGeometry(.035*s,10,8), i%2?M.green:M.greenL);
    l.scale.set(.55,2.2,.35); l.position.set(x+Math.cos(a)*.035*s, y+(.2+Math.random()*.05)*s, z+Math.sin(a)*.035*s);
    l.rotation.set(Math.sin(a)*.5,a,Math.cos(a)*.5); parent.add(l); }
}
function stool(x,z){
  const seat=cyl(.17,.17,.055,std(0x657A78,{roughness:.6}),x,.635,z,S); cyl(.155,.17,.02,M.blueD,x,.6,z,S);
  for (let i=0;i<4;i++){ const a=i*Math.PI/2+Math.PI/4; const leg=cyl(.011,.011,.62,M.frame,x+Math.cos(a)*.14,.3,z+Math.sin(a)*.14,S,8);
    leg.rotation.set(Math.sin(a)*.09,0,-Math.cos(a)*.09); cyl(.015,.015,.012,M.dark,x+Math.cos(a)*.165,.006,z+Math.sin(a)*.165,S,8); }
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.155,.009,6,28),M.frame); ring.rotation.x=Math.PI/2; ring.position.set(x,.26,z); S.add(ring);
  contact(.42,.42,x,z,0,.22); return seat;
}
function bottle(x,y,z,parent,{c=0xF7F7F5,cap=0x2B5C9B,r=.035,h=.14}={}){
  cyl(r,r,h,std(c,{roughness:.35}),x,y+h/2,z,parent,14);
  cyl(r*.55,r*.55,h*.18,std(cap,{roughness:.5}),x,y+h+h*.09,z,parent,10);
  cyl(r*1.01,r*1.01,h*.38,M.white,x,y+h*.45,z,parent,14);
}

/* ---------- طاولة التجارب المركزية (محور البيئة) ---------- */
const BENCH_Y = 0.9;          // ثابتان تعتمد عليهما الأنابيب والأدوات والمشاهد
const ISL = {w:3.5, d:1.35, cz:-.95};
{
  const g=at(0,0,ISL.cz), W=ISL.w, D=ISL.d, bodyH=.765;
  box(W-.16,.1,D-.2,M.kick,0,.05,0,g);
  box(W-.06,bodyH,D-.08,M.body,0,.1+bodyH/2,0,g);
  // واجهتا الطاولة: أبواب بيضاء ووحدات أدراج زرقاء
  for (const side of [1,-1]){
    const n=6, mw=(W-.08)/n;
    for (let i=0;i<n;i++){ const x=-W/2+.04+mw*(i+.5), fz=side*(D/2-.035);
      if (i===1||i===4){ const dh=(bodyH-.02)/3; for (let k=0;k<3;k++){ const y=.11+dh*(k+.5);
          box(mw-.012,dh-.012,.02,M.blue,x,y,fz,g); box(mw*.42,.012,.016,M.metal,x,y+dh/2-.045,fz+side*.012,g); } }
      else { box(mw-.012,bodyH-.03,.02,M.door,x,.1+bodyH/2,fz,g); box(.012,.11,.016,M.metal,x+(i%2?-1:1)*(mw/2-.06),.1+bodyH-.11,fz+side*.012,g); }
    }
  }
  for (const sx of [1,-1]){ const dh=(bodyH-.02)/3; for (let k=0;k<3;k++){ const y=.11+dh*(k+.5);
    box(.02,dh-.012,D-.2,M.blue,sx*(W/2-.035),y,0,g); box(.016,.012,.4,M.metal,sx*(W/2-.022),y+dh/2-.045,0,g); } }
  box(W,.04,D,M.epoxy,0,BENCH_Y-.02,0,g);
  // (أُزيل رف الكواشف الخلفي: الطالبان في مشهد الأخطاء يقفان خلف الطاولة ويمدّان أيديهما فوقها)
  // مقابس على واجهة الطاولة الأمامية (كما في المرجع)
  for (const x of [-1.62,-1.4]){ box(.1,.09,.008,M.white,x,.78,D/2-.02,g); box(.04,.03,.004,M.dark,x,.78,D/2-.014,g); }
  // مغسلة الطاولة
  box(.46,.004,.36,M.steel,1.42,BENCH_Y+.002,-.32,g); box(.4,.006,.3,std(0x1E2226,{roughness:.25}),1.42,BENCH_Y+.004,-.32,g);
  faucet(g,1.42,BENCH_Y,-.58,.34,.09);
  contact(W,D,0,ISL.cz,0,.38);
  // أدوات قياس إضافية على الطاولة
  const glass=new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.28,roughness:.08,depthWrite:false});
  // أُزيلت أدوات الزينة (مخبار وكأسان) من طرف الطاولة: لا دور لها وقد تُخلط بالأدوات التفاعلية
  const wb=at(-1.5,BENCH_Y,-1.3); cyl(.035,.04,.16,std(0xF4F6F8,{roughness:.6}),0,.08,0,wb); cyl(.012,.012,.03,M.white,0,.175,0,wb);
  const nz=cyl(.004,.004,.12,M.white,.03,.2,0,wb,6); nz.rotation.z=-1.1;
}
const stools=[[-1.3,-2.05],[-.45,-2.05],[.4,-2.05],[1.25,-2.05],[-2.2,-1.15]].map(([x,z])=>stool(x,z));

/* ---------- الجدار الأمامي: سبورة، باب، مخرج، جدول دوري، خزائن ---------- */
{
  const z0=ROOM.z0;
  const fc=counter(4.4,.62,{pattern:[0,1,0,0]}); fc.position.set(-.25,0,z0+.31); contact(4.4,.62,-.25,z0+.31,0,.3);
  // شاشة حاسب وأجهزة ونباتات على الخزائن
  const mon=at(-1.25,.9,z0+.22); box(.18,.012,.14,M.dark,0,.006,0,mon); box(.03,.2,.03,M.dark,0,.1,-.03,mon); box(.56,.34,.03,M.dark,0,.33,-.02,mon);
  plane(.53,.31,new THREE.MeshBasicMaterial({color:0x2F4F73}),0,.33,-.004,0,mon); box(.42,.015,.14,M.dark,0,.008,.14,mon);
  box(.26,.2,.28,std(0x3B4148),.75,1.0,z0+.25); box(.26,.2,.28,std(0x3B4148),1.1,1.0,z0+.25);
  plant(-2.15,.9,z0+.28,1.1); plant(1.7,.9,z0+.28,1.25);
  // السبورة البيضاء: يُعرض عليها محتوى اللقطات من جهاز العرض (ELM-006) — انظري lab.js
  box(3.16,1.58,.03,M.metal,0,2.05,z0+.015);
  box(2.0,.03,.07,M.metal,0,1.25,z0+.05); [['#1F4F8F',-.3],['#B53A2C',-.18],['#222',-.06]].forEach(([c,x])=>{ const m=cyl(.008,.008,.12,std(c),x,1.275,z0+.06,S,8); m.rotation.z=Math.PI/2; });
  // الباب واللافتة
  const dT = canvasTex(256,512,(g,w,h)=>{ g.fillStyle='#B07A47'; g.fillRect(0,0,w,h);
    for (let i=0;i<70;i++){ g.strokeStyle=`rgba(${90+Math.random()*40},${55+Math.random()*25},25,${.15+Math.random()*.2})`; g.lineWidth=1+Math.random()*2.5;
      g.beginPath(); const x=Math.random()*w; g.moveTo(x,0); g.bezierCurveTo(x+12,h*.3,x-12,h*.7,x+(Math.random()-.5)*20,h); g.stroke(); } });
  const dx=-3.45; box(1.08,2.2,.06,M.frame,dx,1.1,z0+.03); box(.96,2.1,.045,new THREE.MeshStandardMaterial({map:dT,roughness:.55}),dx,1.06,z0+.05);
  box(.12,.6,.006,std(0xCFE3F2,{roughness:.1,metalness:.2}),dx+.3,1.5,z0+.075); box(.14,.02,.05,M.steel,dx-.36,1.02,z0+.1); cyl(.02,.02,.05,M.steel,dx-.4,1.02,z0+.085).rotation.x=Math.PI/2;
  const exT = canvasTex(512,180,(g,w,h)=>{ g.fillStyle='#1E8C4A'; g.fillRect(0,0,w,h); g.fillStyle='#fff'; g.font=`800 92px ${FONT}`; g.textAlign='center'; g.textBaseline='middle'; g.direction='rtl';
    g.fillText('خُرُوج',w*.62,h/2+4); g.font=`800 90px sans-serif`; g.fillText('←',w*.2,h/2); },{text:true});
  box(.4,.14,.04,M.white,dx,2.42,z0+.025); plane(.38,.12,new THREE.MeshBasicMaterial({map:exT}),dx,2.42,z0+.046);
  // الجدول الدوري
  const SYM='H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
  const pos=Z=>{ if(Z===1)return[1,1]; if(Z===2)return[1,18];
    for (const [a,p] of [[3,2],[11,3]]){ if(Z>=a&&Z<=a+1) return [p,Z-a+1]; if(Z>=a+2&&Z<=a+7) return [p,Z-a-2+13]; }
    if(Z>=19&&Z<=36) return [4,Z-18]; if(Z>=37&&Z<=54) return [5,Z-36];
    if(Z<=56) return [6,Z-54]; if(Z<=71) return [9.4,Z-57+3]; if(Z<=86) return [6,Z-72+4];
    if(Z<=88) return [7,Z-86]; if(Z<=103) return [10.4,Z-89+3]; return [7,Z-104+4]; };
  const cat=Z=>[3,11,19,37,55,87].includes(Z)?'#F28B82':[4,12,20,38,56,88].includes(Z)?'#FBBC74':[2,10,18,36,54,86,118].includes(Z)?'#B39DDB'
    :[9,17,35,53,85,117].includes(Z)?'#80DEEA':[1,6,7,8,15,16,34].includes(Z)?'#A5D6A7':[5,14,32,33,51,52].includes(Z)?'#C5E1A5'
    :(Z>=57&&Z<=71)?'#F8BBD0':(Z>=89&&Z<=103)?'#F48FB1':[13,31,49,50,81,82,83,84,113,114,115,116].includes(Z)?'#B0BEC5':'#90CAF9';
  const ptT = canvasTex(1440,1000,(g,w,h)=>{ g.fillStyle='#FFFFFF'; g.fillRect(0,0,w,h);
    g.direction='rtl'; g.fillStyle=BRAND.navy; g.font=`800 56px ${FONT}`; g.textAlign='center'; g.textBaseline='middle'; g.fillText('الْجَدْوَلُ الدَّوْرِيُّ لِلْعَنَاصِر',w/2,58);
    const cw=(w-60)/18, ch=cw*1.02, ox=30, oy=110;
    SYM.forEach((s,i)=>{ const Z=i+1, [r,c]=pos(Z), x=ox+(c-1)*cw, y=oy+(r-1)*ch;
      g.fillStyle=cat(Z); g.fillRect(x+2,y+2,cw-4,ch-4); g.fillStyle='#1E2A38'; g.direction='ltr';
      g.font=`600 ${cw*.2}px sans-serif`; g.textAlign='left'; g.fillText(String(Z),x+7,y+cw*.18);
      g.font=`700 ${cw*.36}px sans-serif`; g.textAlign='center'; g.fillText(s,x+cw/2,y+ch*.6); }); },{text:true});
  // الجدول الدوري على الجدار الأمامي يمين السبورة: في مجال نظر المتعلم من الطاولة ومحطة السبورة، ولا تحجبه خزانة الغازات
  // السبورة البيضاء تمتد x ∈ [−1.58, 1.58]؛ الجدول الدوري بعرض 1.24 m يبدأ بعد حافتها بـ 0.3 m (x ∈ [1.88, 3.12]) على الارتفاع نفسه، وأمام الجدار مباشرة
  const ptx=2.5; box(1.24,.88,.025,M.metal,ptx,2.0,z0+.0125); plane(1.2,.84,new THREE.MeshStandardMaterial({map:ptT,roughness:.6}),ptx,2.0,z0+.027,0);
  // لوحة هوية الأمد على الجدار الأمامي (الشعار الأصلي)
  const plT = canvasTex(1600,960,(g,w,h)=>{ g.fillStyle='#FFFFFF'; g.fillRect(0,0,w,h);
    const im=logoImg; if (im && im.naturalWidth){ const lw=w*.72, lh=lw*im.naturalHeight/im.naturalWidth; g.drawImage(im,(w-lw)/2,h*.1,lw,lh); }
    g.fillStyle=BRAND.slate; g.direction='rtl'; g.textAlign='center'; g.textBaseline='middle'; g.font=`700 64px ${FONT}`; g.fillText('الْمُخْتَبَرُ الْعِلْمِيُّ التَّطْبِيقِيُّ الْغَامِر',w/2,h*.78);
    g.fillStyle=BRAND.purple; g.fillRect(0,h-34,w,34); },{text:true});
  // (أُزيلت لوحة الأمد من الجدار الأمامي: الشعار نفسه على الجدار الخلفي، ومكانها للجدول الدوري بجانب السبورة)
  // (أُزيل الخط البنفسجي من الجدار — ألوان الهوية للوحات فقط)
}

/* ---------- الجدار الأيسر: نوافذ، خزائن ومغسلة، ملصق السلامة ---------- */
{
  const x0=ROOM.x0;
  const outT = canvasTex(3072,1024,(g,w,h)=>{
    const sky=g.createLinearGradient(0,0,0,h); sky.addColorStop(0,'#7DB4E6'); sky.addColorStop(.55,'#CFE4F4'); sky.addColorStop(1,'#E8F0EA'); g.fillStyle=sky; g.fillRect(0,0,w,h);
    for (let i=0;i<14;i++){ g.fillStyle=`rgba(255,255,255,${.25+Math.random()*.3})`; g.beginPath(); g.ellipse(Math.random()*w,80+Math.random()*250,120+Math.random()*200,20+Math.random()*30,0,0,7); g.fill(); }
    for (let i=0;i<9;i++){ const bw=180+Math.random()*320, bh=230+Math.random()*260, bx=i*350+Math.random()*80, by=h*.72-bh;
      g.fillStyle=['#C9A98A','#B98D6E','#D8C4AA','#A8B3BC'][i%4]; g.fillRect(bx,by,bw,bh);
      g.fillStyle='rgba(60,80,100,.45)'; for (let yy=by+25;yy<by+bh-30;yy+=48) for (let xx=bx+20;xx<bx+bw-30;xx+=44) g.fillRect(xx,yy,24,28); }
    g.fillStyle='rgba(236,243,248,.28)'; g.fillRect(0,0,w,h*.75);                     // ضباب جوي خفيف فوق المباني
    const gauss=()=>(Math.random()+Math.random()+Math.random()-1.5)/1.5;
    const vc=document.createElement('canvas'); vc.width=w; vc.height=h; const vg=vc.getContext('2d');
    for (let tr=0;tr<16;tr++){ const cx=tr*200+Math.random()*120, cy=h*.7+Math.random()*60, rx=110+Math.random()*80, ry=120+Math.random()*70;
      vg.strokeStyle='#4E3D2C'; vg.lineWidth=14; vg.beginPath(); vg.moveTo(cx,h); vg.lineTo(cx+gauss()*10,cy); vg.stroke();
      for (let k=0;k<650;k++){ const dx=gauss()*rx, dy=gauss()*ry, t=(dy+ry)/(2*ry);
        vg.fillStyle=`hsl(${88+Math.random()*28},${30+Math.random()*18}%,${44-t*20+Math.random()*8}%)`;
        vg.beginPath(); vg.ellipse(cx+dx,cy+dy,5+Math.random()*8,4+Math.random()*6,Math.random()*3,0,7); vg.fill(); } }
    g.filter='blur(1.2px)'; g.drawImage(vc,0,0); g.filter='none';
    g.fillStyle='#7F8C74'; g.fillRect(0,h*.93,w,h*.07); g.fillStyle='rgba(255,255,255,.08)'; g.fillRect(0,0,w,h);
  });
  const lc=counter(6.6,.62,{sink:.25,pattern:[0,1,0]}); lc.position.set(x0+.31,0,-.65); lc.rotation.y=Math.PI/2; contact(.62,6.6,x0+.31,-.65,0,.3);
  box(.012,.22,6.6,M.body,x0+.006,1.01,-.65);
  [-2.7,-.9,.9].forEach((zc,i)=>{
    const W=1.4, H=1.5, yb=1.2, yc=yb+H/2, t=outT.clone(); t.needsUpdate=true; t.repeat.set(1/3,1); t.offset.set(i/3,0);
    plane(W,H,new THREE.MeshBasicMaterial({map:t}),x0+.012,yc,zc,Math.PI/2);
    box(.08,.06,W+.08,M.frame,x0+.04,yb-.01,zc); box(.08,.06,W+.08,M.frame,x0+.04,yb+H+.01,zc);
    box(.08,H,.06,M.frame,x0+.04,yc,zc-W/2); box(.08,H,.06,M.frame,x0+.04,yc,zc+W/2); box(.06,H,.04,M.frame,x0+.04,yc,zc);
    box(.06,.035,W,M.frame,x0+.04,yb+H*.72,zc); box(.16,.025,W+.12,M.white,x0+.08,yb-.04,zc);
  });
  // أدوات على الخزائن الجانبية
  const rk=at(x0+.32,.9,-2.55); box(.3,.02,.08,M.white,0,.06,0,rk); box(.3,.02,.08,M.white,0,.12,0,rk); box(.02,.13,.08,M.white,-.14,.065,0,rk); box(.02,.13,.08,M.white,.14,.065,0,rk);
  rk.rotation.y=Math.PI/2; for (let i=0;i<6;i++){ cyl(.011,.011,.15,new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.3,depthWrite:false}),-.11+i*.044,.09,0,rk,10); }
  for (let i=0;i<4;i++) cyl(.008,.008,.12,M.steel,x0+.42,.96,-3.1+i*.08,S,6);
  plant(x0+.3,.9,.4,1.15); plant(x0+.3,.9,-1.75,.9);
  const pt=at(x0+.06,1.45,0); box(.1,.32,.26,M.white,0,0,0,pt); box(.004,.08,.16,M.dark,.052,-.1,0,pt);
  // ملصق السلامة أولًا
  const sfT = canvasTex(620,850,(g,w,h)=>{
    g.fillStyle='#FFFFFF'; g.fillRect(0,0,w,h); g.fillStyle='#1F5FAD'; g.fillRect(0,0,w,120); g.fillRect(0,h-90,w,90);
    g.direction='rtl'; g.textAlign='center'; g.textBaseline='middle'; g.fillStyle='#fff'; g.font=`800 66px ${FONT}`; g.fillText('السَّلَامَةُ أَوَّلًا',w/2,62);
    g.font=`700 30px ${FONT}`; g.fillText('اسْتَخْدِمْ مُعَدَّاتِ الْوِقَايَةِ دَائِمًا',w/2,h-45);
    const icons=[['النَّظَّارَةُ الْوَاقِيَة','gog'],['الْقُفَّازَات','glv'],['مِعْطَفُ الْمُخْتَبَر','coat'],['غَسْلُ الْيَدَيْن','wash']];
    icons.forEach(([t,k],i)=>{ const cx=i%2?w*.27:w*.73, cy=i<2?265:540; g.fillStyle='#1F5FAD'; g.beginPath(); g.arc(cx,cy,92,0,7); g.fill();   /* أزرق إلزامي قياسي (ISO 7010) لا بنفسجي الهوية */
      g.strokeStyle='#fff'; g.fillStyle='#fff'; g.lineWidth=10; g.lineCap='round';
      if(k==='gog'){ g.beginPath(); g.ellipse(cx-30,cy,26,20,0,0,7); g.stroke(); g.beginPath(); g.ellipse(cx+30,cy,26,20,0,0,7); g.stroke(); g.beginPath(); g.moveTo(cx-56,cy-4); g.lineTo(cx-70,cy-10); g.moveTo(cx+56,cy-4); g.lineTo(cx+70,cy-10); g.stroke(); }
      if(k==='glv'){ g.fillRect(cx-28,cy-8,56,52); for(let f=0;f<4;f++) g.fillRect(cx-28+f*15,cy-48,11,42); g.save(); g.translate(cx+30,cy+8); g.rotate(-.7); g.fillRect(0,-6,34,12); g.restore(); }
      if(k==='coat'){ g.beginPath(); g.moveTo(cx-30,cy-50); g.lineTo(cx-58,cy-30); g.lineTo(cx-48,cy+55); g.lineTo(cx+48,cy+55); g.lineTo(cx+58,cy-30); g.lineTo(cx+30,cy-50); g.lineTo(cx,cy-10); g.closePath(); g.fill(); g.strokeStyle='#1F5FAD'; g.lineWidth=5; g.beginPath(); g.moveTo(cx,cy-10); g.lineTo(cx,cy+55); g.stroke(); }
      if(k==='wash'){ g.beginPath(); g.arc(cx,cy+18,30,0,Math.PI); g.stroke(); g.beginPath(); g.moveTo(cx-20,cy-45); g.lineTo(cx+20,cy-45); g.moveTo(cx,cy-45); g.lineTo(cx,cy-25); g.stroke(); for(let d=0;d<3;d++){ g.beginPath(); g.arc(cx-10+d*10,cy-8+d*6,4,0,7); g.fill(); } }
      g.fillStyle='#1E2A38'; g.font=`700 30px ${FONT}`; g.fillText(t,cx,cy+125); });
  },{text:true});
  box(.012,.89,.65,M.metal,x0+.006,2.05,-3.85); plane(.62,.85,new THREE.MeshStandardMaterial({map:sfT,roughness:.6}),x0+.014,2.05,-3.85,Math.PI/2);
}

/* ---------- الجدار الأيمن: خزانة الغازات، أسطوانة غاز، رف المواد الكيميائية ---------- */
const HOOD_POS = {x:ROOM.x1-.46, z:-2.45};
let HOOD_STATIC=null, HOOD_FLOW=null; const GAS_PROC={list:[],at:[0,0]}, BIN_PROC={};   // هيكل الخزانة غير مدمج ليُستبدل بنموذج GLB عند توفره
{
  const x1=ROOM.x1;
  const h=at(HOOD_POS.x,0,HOOD_POS.z,-Math.PI/2,scene); HOOD_STATIC=h;   // واجهة الخزانة تتجه نحو −x
  const W=1.5, D=.88, fz=D/2;
  box(W-.04,.1,D-.08,M.kick,0,.05,-.04,h); box(W-.02,.76,D-.04,M.body,0,.48,-.02,h);
  for (let i=0;i<2;i++){ const x=(i?1:-1)*(W/4-.005); box(W/2-.02,.72,.02,M.door,x,.48,fz-.01,h); box(.012,.12,.016,M.metal,x+(i?-1:1)*(W/4-.07),.62,fz+.006,h); }
  box(W,.05,D,M.epoxy,0,.885,0,h);
  box(.06,1.55,D,M.grey,-W/2+.03,1.685,0,h); box(.06,1.55,D,M.grey,W/2-.03,1.685,0,h); box(W,1.55,.04,M.grey,0,1.685,-D/2+.02,h);
  box(W-.12,1.4,.01,std(0xF7F8F8,{roughness:.4}),0,1.6,-D/2+.045,h);
  box(.11,1.5,.07,M.grey,-W/2+.055,1.66,fz-.02,h); box(.16,1.5,.07,M.grey,W/2-.08,1.66,fz-.02,h); box(.012,1.5,.072,M.blueD,-W/2+.11,1.66,fz-.02,h); box(.012,1.5,.072,M.blueD,W/2-.16,1.66,fz-.02,h);
  box(W,.42,.08,M.blueD,0,2.5,fz-.02,h); box(W,.42,D,M.grey,0,2.5,0,h);
  box(W-.2,.08,.06,M.blueD,0,.98,fz-.02,h);
  // لوحة التحكم ومؤشر تدفق الهواء
  box(.1,.13,.01,M.dark,W/2-.08,1.75,fz+.017,h); plane(.08,.06,new THREE.MeshBasicMaterial({color:0x6CC4F5}),W/2-.08,1.77,fz+.023,0,h);
  for (let i=0;i<3;i++) cyl(.012,.012,.01,std([0xE5B12E,0xFFFFFF,0x2E7D4F][i]),W/2-.11+i*.03,1.55,fz+.02,h,10).rotation.x=Math.PI/2;
  const flow=new THREE.Mesh(new THREE.SphereGeometry(.03,12,8),std(0xF59E0B,{emissive:0x6b4400})); flow.position.set(W/2-.08,1.05,fz+.03); h.add(flow); HOOD_FLOW=flow;
  // داخل الخزانة: حامل ومغسلة صغيرة
  cyl(.006,.006,.55,M.steel,.35,1.18,-.15,h); box(.16,.012,.12,M.dark,.35,.915,-.15,h); box(.12,.01,.01,M.steel,.3,1.35,-.15,h);
  faucet(h,-.48,.91,-.32,.22,.05);
  // لافتة الخزانة
  const hsT = canvasTex(1024,256,(g,w,hh)=>{ g.fillStyle=BRAND.purple; g.fillRect(0,0,w,hh); g.fillStyle='#fff'; g.direction='rtl'; g.textAlign='center'; g.textBaseline='middle'; g.font=`800 100px ${FONT}`; g.fillText('خِزَانَةُ شَفْطِ الْأَبْخِرَة',w/2,hh/2+6); },{text:true});
  plane(1.2,.3,new THREE.MeshBasicMaterial({map:hsT}),0,2.5,fz+.022,0,h);
  // مجرى الشفط إلى السقف
  cyl(.2,.2,ROOM.h-2.71,M.metal,0,2.71+(ROOM.h-2.71)/2,-.1,h,28);
  contact(D,W,HOOD_POS.x,HOOD_POS.z,0,.32);
  // أسطوانة الغاز وحاملها
  const gx=x1-.28, gz=-1.25; GAS_PROC.at=[gx,gz]; const nS0=S.children.length;
  cyl(.11,.11,1.25,std(0x8F979F,{metalness:.6,roughness:.35}),gx,.66,gz,S,24);
  const dome=new THREE.Mesh(new THREE.SphereGeometry(.11,20,10,0,Math.PI*2,0,Math.PI/2),std(0x8F979F,{metalness:.6,roughness:.35})); dome.position.set(gx,1.285,gz); S.add(dome);
  cyl(.03,.03,.08,M.dark,gx,1.42,gz); box(.06,.02,.02,M.steel,gx-.04,1.44,gz); GAS_PROC.list=S.children.slice(nS0); GAS_PROC.list.forEach(m=>m.userData.noMerge=true);   // الأسطوانة وقبتها وصمامها (يُستبدل بها نموذج GLB)
  for (const dz of [-.15,.15]) cyl(.008,.008,1.3,M.frame,gx-.14,.65,gz+dz,S,8);
  for (const y of [.5,1.0]){ const r=new THREE.Mesh(new THREE.TorusGeometry(.14,.008,6,24,Math.PI),M.frame); r.rotation.set(Math.PI/2,0,Math.PI/2); r.position.set(gx,y,gz); S.add(r); }
  box(.04,.42,.3,M.grey,x1-.02,1.85,-1.2); box(.01,.06,.12,M.dark,x1-.045,1.95,-1.2);
  // رف المواد الكيميائية
  const sh=at(x1-.24,0,-.05,-Math.PI/2), SW=1.3, SD=.45;
  box(SW,.9,SD,M.body,0,.45,0,sh); for (let i=0;i<2;i++){ const x=(i?1:-1)*SW/4; for (let k=0;k<3;k++){ box(SW/2-.02,.27,.02,M.blue,x,.15+k*.29,SD/2,sh); box(.2,.012,.016,M.metal,x,.24+k*.29,SD/2+.012,sh); } }
  box(.025,1.45,SD,M.grey,-SW/2+.0125,1.62,0,sh); box(.025,1.45,SD,M.grey,SW/2-.0125,1.62,0,sh); box(SW,1.45,.02,M.body,0,1.62,-SD/2+.01,sh);
  [.92,1.3,1.68,2.06,2.34].forEach(y=>box(SW,.025,SD,M.white,0,y,0,sh));
  const cols=[0xF7F7F5,0xF7F7F5,0x8A5A2B,0xF7F7F5], caps=[0x2B5C9B,0xE07B39,0xF7F7F5,0x2E7D4F];
  [.93,1.31,1.69].forEach((y,ri)=>{ for (let i=0;i<7;i++){ const k=(i+ri)%4; bottle(-SW/2+.12+i*.175,y+.013,.02+(i%2)*.06,sh,{c:cols[k],cap:caps[k],r:i%3?.035:.045,h:i%3?.14:.18}); } });
  for (let i=0;i<4;i++) box(.22,.24,.3,std([0xE9ECEF,0xA8B9B0,0xF4F6F8,0x657A78][i]),-.45+i*.3,2.19,0,sh);
  const wT = canvasTex(400,460,(g,w,hh)=>{ g.fillStyle='#F6C81E'; g.fillRect(0,0,w,hh); g.fillStyle='#1E1E1E'; g.beginPath(); g.moveTo(w/2,40); g.lineTo(w-60,290); g.lineTo(60,290); g.closePath(); g.fill();
    g.fillStyle='#F6C81E'; g.beginPath(); g.moveTo(w/2,95); g.lineTo(w-100,265); g.lineTo(100,265); g.closePath(); g.fill(); g.fillStyle='#1E1E1E'; g.font='bold 120px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('!',w/2,200);
    g.direction='rtl'; g.font=`800 52px ${FONT}`; g.fillText('مَوَادُّ كِيمْيَائِيَّة',w/2,370); g.font=`600 34px ${FONT}`; g.fillText('تَعَامَلْ بِحَذَر',w/2,425); },{text:true});
  plane(.32,.37,new THREE.MeshBasicMaterial({map:wT}),0,2.72,-SD/2+.03,0,sh);
  contact(SD,SW,x1-.24,-.05,0,.3);
  // خزائن جانبية يمنى مع ميزان
  const rc=counter(1.9,.62,{pattern:[1,0,0]}); rc.position.set(x1-.31,0,1.95); rc.rotation.y=-Math.PI/2; contact(.62,1.9,x1-.31,1.95,0,.3);
  const bal=at(x1-.32,.9,1.6,-Math.PI/2); box(.26,.06,.32,M.white,0,.03,0,bal); box(.24,.2,.22,new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.22,depthWrite:false}),0,.16,-.03,bal);
  box(.2,.03,.04,M.dark,0,.04,.15,bal); cyl(.05,.05,.006,M.steel,0,.07,-.03,bal);
  plant(x1-.3,.9,2.55,1);
}

/* ---------- الجدار الخلفي ---------- */
{
  const z1=ROOM.z1;
  // (حُذفت الساعة الورقية — لا وظيفة لها في التجربة)
  const bwT = canvasTex(1800,832,(g,w,h)=>{ const im=logoImg; if (im && im.naturalWidth) g.drawImage(im,0,0,w,h); },{text:true});
  plane(1.5,.693,new THREE.MeshBasicMaterial({map:bwT,transparent:true,depthWrite:false}),-.3,2.05,z1-.012,Math.PI);
  // (أُزيل الخط البنفسجي من الجدار الخلفي)
  const bc=counter(3.0,.62,{pattern:[0,1]}); bc.position.set(-2.4,0,z1-.31); bc.rotation.y=Math.PI; contact(3,.62,-2.4,z1-.31,0,.3);
}

/* ---------- ممر التزلج خلف المختبر (ENV-001: «ممر التزلج») ---------- */
// ممر مدرسي أملس مستوٍ، عليه مسار بعلامات 0 و5 و10 و15 م، وخزائن طلاب، ونوافذ، وجزء مائل عند باب الطوارئ.
{
  const box=(w,h,d,mat,x,y,z,parent=S)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); parent.add(m); return m; };
  const cyl=(rt,rb,h,mat,x,y,z,parent=S,seg=24)=>{ const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),mat); m.position.set(x,y,z); parent.add(m); return m; };
  const C=CORR, W=C.x1-C.x0, D=C.z1-C.z0, xc=(C.x0+C.x1)/2, zc=(C.z0+C.z1)/2, H=C.h;
  const cWall=std(0xEEF0EC,{roughness:.9}), cWall2=std(0xD9E2DD,{roughness:.9}), dado=std(0x87A293,{roughness:.6});
  // أرضية تيرازو فاتحة ملساء
  const tT = canvasTex(1024,1024,(g,w,h)=>{ g.fillStyle='#D6D8D4'; g.fillRect(0,0,w,h);
    for (let i=0;i<14000;i++){ const v=Math.random(); g.fillStyle=v<.35?`rgba(120,124,120,${.15+Math.random()*.25})`:v<.7?`rgba(255,255,255,${.2+Math.random()*.3})`:`rgba(170,150,120,${.12+Math.random()*.2})`;
      g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*3,1+Math.random()*3); }
    g.strokeStyle='rgba(150,155,150,.45)'; g.lineWidth=3; for (let i=0;i<=w;i+=512){ g.beginPath(); g.moveTo(i,0); g.lineTo(i,h); g.stroke(); g.beginPath(); g.moveTo(0,i); g.lineTo(w,i); g.stroke(); }
  },{repeat:[W/1.2,D/1.2]});
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(W,D), new THREE.MeshStandardMaterial({map:tT,roughness:.22,metalness:0})); fl.rotation.x=-Math.PI/2; fl.position.set(xc,0,zc); S.add(fl);
  // عتبة الباب
  box(DOOR.x1-DOOR.x0,.012,.14,M.steel,(DOOR.x0+DOOR.x1)/2,.006,ROOM.z1);
  // السقف وإضاءته
  const ceT = canvasTex(256,256,(g,w,h)=>{ g.fillStyle='#F2F2F0'; g.fillRect(0,0,w,h); g.strokeStyle='#D0D2D3'; g.lineWidth=4; g.strokeRect(0,0,w,h); },{repeat:[W/.6,D/.6]});
  const ce=new THREE.Mesh(new THREE.PlaneGeometry(W,D), new THREE.MeshStandardMaterial({map:ceT,roughness:.95})); ce.rotation.x=Math.PI/2; ce.position.set(xc,H,zc); S.add(ce);
  const lightM=new THREE.MeshBasicMaterial({color:0xFFFFFF}), fixM=std(0xDADDE0);
  for (let x=C.x0+1.6; x<C.x1-.5; x+=2.6){ const p=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.3),lightM); p.rotation.x=Math.PI/2; p.position.set(x,H-.006,zc); S.add(p);
    box(1.26,.02,.36,fixM,x,H-.01,zc); }
  // الجدار الجنوبي (جهة المختبر) بفتحة الباب
  { const lw=DOOR.x0-C.x0, rw=C.x1-DOOR.x1, dw=DOOR.x1-DOOR.x0;
    plane(lw,H,cWall,C.x0+lw/2,H/2,C.z0,0); plane(rw,H,cWall,DOOR.x1+rw/2,H/2,C.z0,0); plane(dw,H-DOOR.h,cWall,DOOR.x0+dw/2,DOOR.h+(H-DOOR.h)/2,C.z0,0);
    box(lw,1.0,.012,dado,C.x0+lw/2,.5,C.z0+.006); box(rw,1.0,.012,dado,DOOR.x1+rw/2,.5,C.z0+.006); }
  // إطار الباب وسماكة الجدار وضلفتاه مفتوحتان نحو الممر
  { const t=.14, fx=[DOOR.x0,DOOR.x1];
    for (const x of fx) box(.06,DOOR.h,t+.04,M.frame,x,DOOR.h/2,C.z0);
    box(DOOR.x1-DOOR.x0+.06,.06,t+.04,M.frame,(DOOR.x0+DOOR.x1)/2,DOOR.h+.03,C.z0);
    const leafM=std(0x87A293,{roughness:.5}), glassM=std(0xCFE3F2,{roughness:.1,metalness:.2}), lw=(DOOR.x1-DOOR.x0)/2-.02;
    // الضلفتان مفتوحتان بالكامل ومستندتان إلى جدار الممر فلا تحجبان المسار
    for (const [x,s] of [[DOOR.x0-.05,-1],[DOOR.x1+.05,1]]){ box(lw,DOOR.h-.06,.045,leafM,x+s*lw/2,(DOOR.h-.06)/2,C.z0+.05);
      box(.16,.6,.05,glassM,x+s*lw/2,1.5,C.z0+.06); }
    // لافتة فوق الباب من جهة الممر
    const sT=canvasTex(1024,200,(g,w,h)=>{ g.fillStyle='#46515A'; g.fillRect(0,0,w,h); g.fillStyle='#fff'; g.direction='rtl'; g.textAlign='center'; g.textBaseline='middle'; g.font=`700 96px ${FONT}`; g.fillText('مُخْتَبَرُ الْعُلُوم',w/2,h/2+6); },{text:true});
    plane(1.5,.29,new THREE.MeshBasicMaterial({map:sT}),(DOOR.x0+DOOR.x1)/2,2.62,C.z0+.01,0); }
  // الجدار الشمالي: نوافذ ومخرج طوارئ
  plane(W,H,cWall2,xc,H/2,C.z1,Math.PI); box(W,1.0,.012,dado,xc,.5,C.z1-.006);
  box(W,.1,.015,M.kick,xc,.05,C.z1-.008);
  const skyT = canvasTex(2048,512,(g,w,h)=>{ const sk=g.createLinearGradient(0,0,0,h); sk.addColorStop(0,'#7DB4E6'); sk.addColorStop(.6,'#D3E6F4'); sk.addColorStop(1,'#E9EFE6'); g.fillStyle=sk; g.fillRect(0,0,w,h);
    for (let i=0;i<8;i++){ g.fillStyle=`rgba(255,255,255,${.3+Math.random()*.3})`; g.beginPath(); g.ellipse(Math.random()*w,40+Math.random()*120,90+Math.random()*120,14+Math.random()*16,0,0,7); g.fill(); }
    for (let i=0;i<12;i++){ const bw=90+Math.random()*160, bh=120+Math.random()*150, bx=i*180+Math.random()*40; g.fillStyle=['#C9A98A','#B98D6E','#D8C4AA','#A8B3BC'][i%4]; g.fillRect(bx,h*.8-bh,bw,bh);
      g.fillStyle='rgba(60,80,100,.4)'; for (let yy=h*.8-bh+16;yy<h*.8-20;yy+=30) for (let xx=bx+10;xx<bx+bw-16;xx+=26) g.fillRect(xx,yy,14,16); }
    g.fillStyle='#86977C'; g.fillRect(0,h*.8,w,h*.2); });
  const winXs=[]; for (let x=C.x0+2.2; x<C.x1-1; x+=3.2){ if (x+.8>RAMP.x0-.3 && x-.8<RAMP.x1+1.8) continue; winXs.push(x); }
  winXs.forEach((x,i)=>{ const t=skyT.clone(); t.needsUpdate=true; t.repeat.set(.3,1); t.offset.set((i*.23)%.7,0);
    plane(1.6,1.2,new THREE.MeshBasicMaterial({map:t}),x,1.75,C.z1-.012,Math.PI);
    box(1.68,.05,.08,M.frame,x,1.13,C.z1-.04); box(1.68,.05,.08,M.frame,x,2.37,C.z1-.04); box(.05,1.25,.08,M.frame,x-.82,1.75,C.z1-.04); box(.05,1.25,.08,M.frame,x+.82,1.75,C.z1-.04); box(.04,1.2,.06,M.frame,x,1.75,C.z1-.04);
    box(1.76,.03,.16,M.white,x,1.1,C.z1-.08); });
  // نهايتا الممر
  plane(D,H,cWall,C.x0,H/2,zc,Math.PI/2); plane(D,H,cWall,C.x1,H/2,zc,-Math.PI/2);
  box(.012,1.0,D,dado,C.x0+.006,.5,zc); box(.012,1.0,D,dado,C.x1-.006,.5,zc);
  // خزائن الطلاب على الجدار الجنوبي (شرق الباب)
  { const lx0=DOOR.x1+.6, lx1=C.x1-1.2, n=Math.floor((lx1-lx0)/.42), d=.42, lockerM=[std(0x87A293,{roughness:.45,metalness:.25}),std(0x6F8C82,{roughness:.45,metalness:.25})];
    box(n*.42,.1,d-.04,M.kick,lx0+n*.21,.05,C.z0+d/2);
    for (let i=0;i<n;i++){ const x=lx0+.21+i*.42; const m=lockerM[(i>>2)%2];
      box(.4,1.78,d,m,x,.1+.89,C.z0+d/2); box(.3,.012,.004,M.dark,x,1.62,C.z0+d+.002); box(.3,.012,.004,M.dark,x,1.58,C.z0+d+.002); box(.02,.1,.02,M.metal,x+.14,1.05,C.z0+d+.01); }
    box(n*.42,.03,d+.02,std(0x4E5B60),lx0+n*.21,1.9,C.z0+d/2); contact(n*.42,d,lx0+n*.21,C.z0+d/2,0,.25); }
  // لوحة إعلانات غرب الباب وطفاية حريق
  { const nT=canvasTex(1024,600,(g,w,h)=>{ g.fillStyle='#C9A27A'; g.fillRect(0,0,w,h); const P=[['#FFFFFF',60,60,300,220],['#FFE9A8',420,80,240,200],['#DDEBFF',720,50,250,260],['#FFFFFF',120,330,330,210],['#E7F6E0',520,340,380,200]];
      for (const [c,x,y,ww,hh] of P){ g.fillStyle='rgba(0,0,0,.15)'; g.fillRect(x+6,y+6,ww,hh); g.fillStyle=c; g.fillRect(x,y,ww,hh); g.fillStyle='#B53A2C'; g.beginPath(); g.arc(x+ww/2,y+12,8,0,7); g.fill();
        g.fillStyle='rgba(40,50,60,.5)'; for (let k=0;k<5;k++) g.fillRect(x+24,y+50+k*32,ww-48-(k%2)*40,10); }
      g.direction='rtl'; g.textAlign='center'; g.fillStyle='#1E2A38'; g.font=`800 56px ${FONT}`; g.fillText('لَوْحَةُ الْإِعْلَانَات',w/2,40+6); },{text:true});
    box(1.9,1.1,.03,M.frame,-1.2,1.65,C.z0+.015); plane(1.84,1.04,new THREE.MeshStandardMaterial({map:nT,roughness:.9}),-1.2,1.65,C.z0+.032,0);
    const fe=at(.25,0,C.z0+.12); cyl(.07,.07,.5,std(0xC62828,{roughness:.35,metalness:.2}),0,1.05,0,fe,20); cyl(.03,.03,.08,M.dark,0,1.34,0,fe); box(.2,.03,.08,M.metal,0,.78,-.04,fe); }
  // مقعد خشبي عند نهاية الممر الغربية
  { const b=at(C.x0+.35,0,zc,Math.PI/2); box(1.4,.05,.38,std(0xB07A47,{roughness:.6}),0,.45,0,b); for (const sx of [-.6,.6]) box(.05,.45,.34,M.frame,sx,.225,0,b); }
  // جزء مائل من الأرضية يصعد إلى عتبة مخرج الطوارئ (مشهد «خطآن في المحطة»)
  { const R=RAMP, len=Math.hypot(R.x1-R.x0,R.h), ang=Math.atan2(R.h,R.x1-R.x0), rw=R.z1-R.z0;
    const ribT=canvasTex(256,256,(g,w,h)=>{ g.fillStyle='#7E878C'; g.fillRect(0,0,w,h); g.fillStyle='#5F676B'; for (let x=0;x<w;x+=32) g.fillRect(x,0,10,h); },{repeat:[len/.4,rw/.4]});
    const rampM=new THREE.MeshStandardMaterial({map:ribT,roughness:.85});
    const sideM=std(0x6C7479,{roughness:.8});
    const top=box(len,.03,rw,rampM,(R.x0+R.x1)/2,R.h/2,(R.z0+R.z1)/2); top.rotation.z=ang;
    const sh=new THREE.Shape(); sh.moveTo(0,0); sh.lineTo(R.x1-R.x0,0); sh.lineTo(R.x1-R.x0,R.h); sh.closePath();
    const side=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:.02,bevelEnabled:false}),sideM); side.position.set(R.x0,0,R.z0-.01); S.add(side);
    const hzT=canvasTex(512,64,(g,w,h)=>{ g.fillStyle='#F6C81E'; g.fillRect(0,0,w,h); g.fillStyle='#1E1E1E'; for (let x=-h;x<w;x+=64){ g.beginPath(); g.moveTo(x,h); g.lineTo(x+32,h); g.lineTo(x+64,0); g.lineTo(x+32,0); g.closePath(); g.fill(); } },{repeat:[len/1.2,1]});
    const hz=new THREE.Mesh(new THREE.PlaneGeometry(len,.08),new THREE.MeshStandardMaterial({map:hzT,roughness:.7})); hz.rotation.set(-Math.PI/2,0,0); hz.rotateOnWorldAxis(new THREE.Vector3(0,0,1),ang); hz.position.set((R.x0+R.x1)/2,R.h/2+.018,R.z0+.05); S.add(hz);
    // عتبة مستوية أمام باب الطوارئ
    box(1.6,R.h,rw,sideM,R.x1+.8,R.h/2,(R.z0+R.z1)/2);
    // درابزين على حافة الجزء المائل يُظهر ميله
    const railM=std(0xF2B705,{roughness:.4,metalness:.3});
    const rail=box(len,.04,.04,railM,(R.x0+R.x1)/2,R.h/2+.9,R.z0+.03); rail.rotation.z=ang;
    for (const k of [0,.5,1]){ const x=R.x0+k*(R.x1-R.x0); box(.04,.9,.04,railM,x,k*R.h+.45,R.z0+.03); }
    const ex=R.x1+.8; box(1.1,2.2,.06,M.frame,ex,R.h+1.1,C.z1-.03); box(.98,2.1,.05,std(0x56656A,{roughness:.5}),ex,R.h+1.06,C.z1-.05); box(.7,.05,.06,M.steel,ex,R.h+1.0,C.z1-.09);
    const eT=canvasTex(512,180,(g,w,h)=>{ g.fillStyle='#1E8C4A'; g.fillRect(0,0,w,h); g.fillStyle='#fff'; g.font=`800 84px ${FONT}`; g.textAlign='center'; g.textBaseline='middle'; g.direction='rtl'; g.fillText('مَخْرَجُ طَوَارِئ',w/2,h/2+4); },{text:true});
    plane(.6,.21,new THREE.MeshBasicMaterial({map:eT}),ex,R.h+2.38,C.z1-.012,Math.PI); }
  // المسار: شريط لاصق للحافتين وخطوط العلامات وأرقامها على الأرض
  { const tape=new THREE.MeshStandardMaterial({color:0x2B6CB0,roughness:.6}), L=markX(15)+3.2-(LANE.x0-.6);
    for (const dz of [-LANE.half,LANE.half]){ const t=new THREE.Mesh(new THREE.PlaneGeometry(L,.05),tape); t.rotation.x=-Math.PI/2; t.position.set(LANE.x0-.6+L/2,.002,LANE.z+dz); t.userData.noMerge=true; scene.add(t); }
    const markCol={0:0x2E9E5B,5:0xF2B705,10:0xF2B705,15:0xD64545};
    for (const m of [0,5,10,15]){
      const t=new THREE.Mesh(new THREE.PlaneGeometry(.07,LANE.half*2+.3),new THREE.MeshStandardMaterial({color:markCol[m],roughness:.6})); t.rotation.x=-Math.PI/2; t.position.set(markX(m),.003,LANE.z); t.userData.noMerge=true; scene.add(t);
      const nT=canvasTex(256,256,(g,w,h)=>{ g.clearRect(0,0,w,h); g.fillStyle='#'+markCol[m].toString(16).padStart(6,'0'); g.font=`800 150px ${FONT}`; g.textAlign='center'; g.textBaseline='middle'; g.fillText(m+'م',w/2,h/2+8); },{text:true});
      const n=new THREE.Mesh(new THREE.PlaneGeometry(.55,.55),new THREE.MeshBasicMaterial({map:nT,transparent:true,depthWrite:false,toneMapped:false}));
      n.rotation.set(-Math.PI/2,0,Math.PI/2); n.position.set(markX(m)-.35,.004,LANE.z+LANE.half+.45); n.userData.noMerge=true; scene.add(n);
    }
  }
}

/* ---------- محطة معدات الوقاية الشخصية (قرب المتعلم، يسارًا) ---------- */
const PPE_POS = {x:-1.95, z:.35, ry:1.2};
{
  const g=at(PPE_POS.x,0,PPE_POS.z,PPE_POS.ry);
  const sh=new THREE.Shape(), w=1.1, d=.62, r=.12; sh.moveTo(-w/2+r,-d/2); sh.lineTo(w/2-r,-d/2); sh.quadraticCurveTo(w/2,-d/2,w/2,-d/2+r); sh.lineTo(w/2,d/2-r); sh.quadraticCurveTo(w/2,d/2,w/2-r,d/2);
  sh.lineTo(-w/2+r,d/2); sh.quadraticCurveTo(-w/2,d/2,-w/2,d/2-r); sh.lineTo(-w/2,-d/2+r); sh.quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2);
  const top=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:.04,bevelEnabled:false,curveSegments:6}),M.epoxy); top.rotation.x=-Math.PI/2; top.position.y=.86; g.add(top);
  box(w-.12,.72,d-.12,M.body,0,.46,0,g); box(w-.16,.1,d-.16,M.kick,0,.05,0,g);
  box((w-.14)/2,.66,.02,M.blue,-(w-.14)/4,.46,d/2-.055,g); box((w-.14)/2,.66,.02,M.door,(w-.14)/4,.46,d/2-.055,g);
  box(.012,.11,.016,M.metal,-.06,.66,d/2-.04,g); box(.012,.11,.016,M.metal,.06,.66,d/2-.04,g);
  contact(1.1,.62,PPE_POS.x,PPE_POS.z,-PPE_POS.ry,.3);
}

/* ---------- دمج العناصر الثابتة حسب الخامة ---------- */
function mergeStatic(root){
  root.updateMatrixWorld(true);
  const buckets=new Map(), keep=[];
  root.traverse(o=>{ if (!o.isMesh) return; if (o.material.transparent || o.userData.noMerge){ keep.push(o); return; }
    let b=buckets.get(o.material); if (!b) buckets.set(o.material,b=[]);
    let geo=o.geometry.clone().applyMatrix4(o.matrixWorld); if (geo.index) geo=geo.toNonIndexed();
    for (const k of Object.keys(geo.attributes)) if (!['position','normal','uv'].includes(k)) geo.deleteAttribute(k);
    b.push(geo); });
  let calls=0;
  for (const [mat,geos] of buckets){ const m=new THREE.Mesh(mergeGeometries(geos,false),mat); m.matrixAutoUpdate=false; scene.add(m); calls++; geos.forEach(g=>g.dispose()); }
  keep.forEach(o=>scene.attach(o));
  console.info(`[lab] دُمِجَتِ الْعَنَاصِرُ الثَّابِتَةُ فِي ${calls} اسْتِدْعَاء رَسْم (+${keep.length} شَفَّاف)`);
}
mergeStatic(S);
logoImg.onload = () => envTex.forEach((f) => f());
logoImg.src = 'assets/amad/amad-logo.png';
document.fonts?.ready?.then(() => envTex.forEach((f) => f()));
return { ROOM, DOOR, CORR, LANE, RAMP, markX, BENCH_Y, ISL, HOOD_POS, GAS_PROC, PPE_POS, HOOD_STATIC, M, std, contact, BRAND,
  BOARD: { x: 0, y: 2.05, z: ROOM.z0 + .033, w: 3.08, h: 1.5 } };
}
