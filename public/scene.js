import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const rooms=[
  ['Frontend',-8.6,-5.9,0xde7354,0xffc5a3,'screen'],
  ['Backend',8.6,-5.9,0x388785,0x93d3c2,'server'],
  ['Research',-8.6,5.9,0xcb9139,0xf9d589,'search'],
  ['General',8.6,5.9,0x7767ab,0xc3b0db,'agents']
];
const {PI,sin,cos,abs,min,max}=Math, tau=PI*2;
const clamp=(n,a,b)=>max(a,min(n,b)), mix=(a,b,t)=>a+(b-a)*t;
const V=(...args)=>new T.Vector3(...args);
const phases={
  Day:[0xfff5da,2.35,0xd5eeff,0xe3ceb0,1.95,[-16,27,8],0],
  Afternoon:[0xffe4bd,2.5,0xe5f0ff,0xf6dac5,1.82,[16,21,7],.12],
  Evening:[0xffb473,2.12,0xb0caff,0xffc69e,1.38,[20,13,-6],.68],
  Night:[0xa7c9ff,1.05,0x9ebdff,0xb8b5e6,.74,[-12,19,-16],1]
};
const slots=[[-3.65,-1.87],[0,-1.87],[3.65,-1.87],[-3.65,1.74],[0,1.74],[3.65,1.74]];
const ink=0x223040, trim=0x354353,cream=0xfff3d8, ivory=0xfbf6ea, oak=0xd5955e,teak=0x925338,brass=0xe0a84e;
const colorList=[0xde7251,0x408390,0xe4ac4a,0x627f50,0x7664a1,0x3574af,0xd98f98,0xb44b38];
function rig(parent,x=0,y=0,z=0,yaw=0) {
  const obj=new T.Group();parent.add(obj);obj.position.set(x,y,z);obj.rotation.y=yaw;return obj;
}
function studio(scene) {
  let seed=6889;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(random()*a.length)];
  const geometries={
    block:new T.BoxGeometry(),soft:new RoundedBoxGeometry(1,1,1,1,.105),
    ball:new T.IcosahedronGeometry(.5,1),stone:new T.DodecahedronGeometry(.5),
    round:new T.SphereGeometry(.5,12,9),cloth:new RoundedBoxGeometry(1,1,1,1,.26),
    tube:new T.CylinderGeometry(.5,.5,1,16), cone:new T.CylinderGeometry(.025,.5,1,8),
    pot:new T.CylinderGeometry(.5,.37,1,10), disk:new T.CylinderGeometry(.5,.5,1,40)
  };
  const solid=new T.MeshStandardMaterial({roughness:.89});
  const bright=new T.MeshBasicMaterial();
  const glass=new T.MeshStandardMaterial({transparent:true,opacity:.23,roughness:.12,depthWrite:false,side:T.DoubleSide});
  const glowDocument=document.createElement('canvas');glowDocument.width=glowDocument.height=96;
  const g=glowDocument.getContext('2d'),gradient=g.createRadialGradient(48,48,0,48,48,48);
  gradient.addColorStop(0,'#ffffff');gradient.addColorStop(.46,'#ffffff8a');gradient.addColorStop(1,'#ffffff00');
  g.fillStyle=gradient;g.fillRect(0,0,96,96);
  const fade=new T.CanvasTexture(glowDocument);
  const shade=new T.MeshBasicMaterial({map:fade,depthWrite:false,transparent:true,opacity:.42});
  const pool=new T.MeshBasicMaterial({map:fade,depthWrite:false,transparent:true,opacity:.4,blending:T.AdditiveBlending});
  geometries.plane=new T.PlaneGeometry(1,1).rotateX(-PI/2);
  const materials={solid,bright,glass,shade,pool};
  const batches=new Map(),fixed=new T.Group(),lit=[];
  let district='';
  function shape(parent,kind,x,y,z,w,h,d,c,style='solid',yaw=0,zRot=0,xRot=0) {
    const m=new T.Object3D();parent.add(m);m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(xRot,yaw,zRot,'YXZ');
    const key=kind+style+district;
    if(!batches.has(key))batches.set(key,{kind,style,items:[]});
    batches.get(key).items.push([m,c]);return m;
  }
  const box=(p,x,y,z,w,h,d,c,yaw=0)=>shape(p,'block',x,y,z,w,h,d,c,'solid',yaw);
  const soft=(p,x,y,z,w,h,d,c,yaw=0)=>shape(p,'soft',x,y,z,w,h,d,c,'solid',yaw);
  const ball=(p,x,y,z,w,h,d,c)=>shape(p,'ball',x,y,z,w,h,d,c);
  const tube=(p,x,y,z,w,h,c)=>shape(p,'tube',x,y,z,w,h,w,c);
  const glow=(p,x,y,z,w,h,d,c)=>shape(p,'block',x,y,z,w,h,d,c,'bright');
  const shadow=(p,x,z,w,d,y=.027)=>shape(p,'plane',x,y,z,w,1,d,0x3b2520,'shade');
  const light=(p,x,z,w,d,y=.04)=>shape(p,'plane',x,y,z,w,1,d,0xffb346,'pool');
  function bake(dynamic=false){
    if(!dynamic)fixed.updateMatrixWorld(true);
    const output=[];
    for(const {kind,style,items} of batches.values()) {
      const x=new T.InstancedMesh(dynamic && kind==='soft' && items.length>800 ? geometries.block : geometries[kind],materials[style],items.length);
      x.castShadow=style==='solid'&&kind!=='plane';x.receiveShadow=style==='solid';
      // Static studios have fixed bounds. The moving character buffer changes every frame.
      x.frustumCulled=!dynamic;
      if(dynamic)x.instanceMatrix.setUsage(T.DynamicDrawUsage);
      items.forEach(([obj,c],i)=>{
        x.setMatrixAt(i,obj.matrixWorld);x.setColorAt(i,new T.Color(c));
        if(dynamic){let parent=obj;while(parent.parent)parent=parent.parent;items[i].push(parent,new T.Color(c))}
      });
      scene.add(x);output.push({x,items});
    }
    batches.clear();return output;
  }
  function foliage(p,x,y,z,size) {
    const a=rig(p,x,y,z,random()*PI);a.scale.setScalar(size);
    shape(a,'pot',0,.28,0,.72,.57,.72,pick([ivory,0xca6643,0x688276,0xf6e1b5]));
    tube(a,0,.56,0,.6,.05,0x715134);
    for(let i=0;i<9;i++) {
      const b=rig(a,0,.51,0,i*2.4);
      shape(b,'stone',.21,.34+i*.022,0,.32,.85,.28,pick([0x34714a,0x688d3e,0x83ae50,0x226758]),'solid',0,-.7+i*.06);
    }
    shadow(a,0,0,1.35,1.28);
  }
  const exterior=rig(fixed,0,-4.05,0);
  function tree(x,z,s,kind){
    const p=rig(exterior,x,-.6,z,random()*tau);p.scale.setScalar(s);
    shadow(p,0,0,5.8,5.8,.012);tube(p,0,1.24,0,.43,2.6,0x754932);
    if(kind===0){
      for(let i=0;i<3;i++)shape(p,'cone',0,1.95+i*.94,0,2.95-i*.63,2.64-i*.25,2.95-i*.63,[0x2a6559,0x347954,0x539357][i]);
    }else {
      const cs=kind===1?[0xb14936,0xdd7146,0xf1994a]:kind===2?[0x436c3a,0x688f39,0x91af42]:[0x1e6555,0x358455,0x71a74e];
      for(let i=0;i<5;i++) {
        const b=i*2.4,r=i===4?0:1;
        shape(p,'stone',sin(b)*r,2.45+i*.31,cos(b)*r,2.45,2.45,2.45,cs[i<2?0:i<4?1:2],'solid',b);
      }
    }
  }
  function streetlight(x,z) {
    tube(exterior,x,.92,z,.097,3.1,ink);tube(exterior,x,-.42,z,.27,.36,trim);
    tube(exterior,x,2.54,z,.49,.12,ink);tube(exterior,x,2.18,z,.39,.13,ink);
    glow(exterior,x,2.37,z,.29,.34,.29,0xffefba);light(exterior,x,z,6,6,-.536);
  }
  // A walkable office in a landscaped business district. All coordinates use metres.
  box(exterior,0,-.92,0,1000,.64,1000,0x88a76c);
  for(let i=0;i<760;i++) {
    const x=random()*70-35,z=random()*54-27;
    if(abs(x)<16.6&&abs(z)<11.6 || abs(x)<2.5 || abs(z)<1.7)continue;
    const size=random()*.22+.045;
    shape(exterior,'stone',x,-.59,z,size,size*.42,size,pick([0x99b05c,0xb2c678,0x538346,0xe9bc5b]));
  }
  for(const z of [-17,17]) {
    box(exterior,0,-.61,z,100,.2,5,0x59666a);
    for(let x=-44;x<=44;x+=3)box(exterior,x,-.5,z,1.35,.02,.093,0xffefc0);
    for(const sign of [-1,1])box(exterior,0,-.52,z+2.43*sign,100,.17,.18,0xb3b6a5);
    for(let i=-2;i<=2;i++)box(exterior,i*.7,-.483,z,.36,.02,4.1,0xe8debb);
    for(let i=-5;i<=5;i++){
      const x=i*4.8;
      if(!i)continue;
      tree(x+random(),z-Math.sign(z)*(3.7+random()*.45),.78+random()*.44,pick([0,1,2,3,3]));
      streetlight(x+2.1,z-Math.sign(z)*4.65);
    }
  }
  for(const s of [-1,1]) {
    for(let i=-4;i<=4;i++)if(i) {
      tree(s*(19.7+random()*2.3),i*3.1,.72+random()*.5,pick([0,0,1,2,3]));
      tree(s*(21.2+random()*.65),i*3.4,1.05,pick([1,2,3]));
    }
    for(let k=-2;k<3;k++) if(k) {
      const p=rig(exterior,k*8+.6,-.48,17*s+Math.sign(k)*1.07);
      soft(p,0,.42,0,3.4,.62,1.57,pick([0xd76542,0xefbf3f,ivory,0x427792]));
      soft(p,-.12,.87,0,2,.65,1.46,0x27414d);soft(p,-.12,1.24,0,1.8,.12,1.32,cream);
      for(const j of [-1,1])for(const v of [-1,1])ball(p,j*1.06,.33,.71*v,.64,.64,.25,ink);
    }
  }
  for(let i=-19;i<20;i++)for(const s of [-1,1]) {
    box(exterior,i,-.539,11.42*s,.973,.14,1.42,pick([0xc9b497,0xd5c2a7,0xe0c7a3]));
    box(exterior,s*16.45,-.541,i,1.65,.14,.97,0xd3bfa2);
  }
  box(exterior,0,-.54,0,4.2,.15,29,0xe6d2b2);
  box(exterior,0,-.55,0,64,.14,2.95,0xe7cca0);
  for(let s of [-1,1])for(let k=0;k<3;k++) {
    box(exterior,0,-.375+k*.145,s*(11.6-k*.35),4.4,.145,.57,0xeae0c7);
  }
  for(const s of [-1,1])for(const q of [-1,1]) {
    for(let j=0;j<7;j++) {
      shape(exterior,'stone',s*17.92,-.22,q*(2.9+j*1.32),1.43,1.19,1.66,pick([0x316745,0x539553,0x75a448]));
    }
    for(let j=0;j<4;j++) {
      const p=rig(exterior,s*(5.8+j*.36),-.48,q*12.75,0);
      box(p,0,.36,0,.32,.11,.91,oak);box(p,0,.19,0,.12,.3,.5,trim);
    }
    streetlight(s*17.4,q*1.86);
  }
// Ground level. The upper storey stays open for inspection from any direction.
  const brick=0xb36c52;
  box(fixed,0,-2.59,0,31.22,4.15,21.39,brick);
  box(fixed,0,-4.39,0,31.45,.41,21.64,0x725447);
  box(fixed,0,-.51,0,31.45,.22,21.65,0x77493b);
  for(let side=0;side<4;side++) {
    const length=side%2===0?31.2:21.4;
    const facade=rig(fixed,0,0,0,side*PI/2);
    const wall=rig(facade,0,0,side%2===0?10.715:15.63);
    for(let k=0;k<length*2;k++){
      const x=(random()-.5)*(length-.76);
      box(wall,x,-.79-Math.floor(random()*14)*.23,.018,.49,.153,.058,pick([0x9f5945,0xca8266,0xbf7457]));
    }
    for(let i=-Math.floor(length/6);i<=Math.floor(length/6);i++) {
      if(!i)continue;
      const x=i*2.73;
      box(wall,x,-2.33,.032,2.32,2.18,.134,0x613728);
      box(wall,x,-2.34,.111,2.17,2.01,.068,0x293a46);
      for(let q of [-1,1]){
        box(wall,x+q*.532,-2.41,.153,.971,1.71,.035,0x547482);
        box(wall,x+q*.532,-1.78,.18,.965,.45,.04,0x7d9ba3);
        if((i+q)%3===0)glow(wall,x+q*.532,-2.18,.181,.963,.38,.04,0xffdd9d);
      }
      box(wall,x,-3.436,.131,2.43,.12,.32,0xe2be93);
    }
    box(wall,0,-2.85,.11,2.57,3.1,.16,ink);
    for(const q of [-1,1]){
      box(wall,q*.61,-2.8,.21,1.09,2.67,.07,0x618b93);
      box(wall,q*.17,-3.14,.282,.054,.61,.054,brass);
      glow(wall,q*1.5,-1.986,.22,.143,.42,.194,0xffe1a3);
    }
    box(wall,0,-1.218,.566,3.9,.157,1.41,0x314649);
    for(let i=0;i<3;i++)box(wall,0,-4.068-i*.123,.35+i*.31,3.16,.15,.51,0xc3b3a1);
  }
  const garage=rig(fixed,0,-4.58,0);
  const board=document.createElement('canvas');
  board.width=720;board.height=144;
  const sign=board.getContext('2d');
  sign.fillStyle='#fff1ce';sign.fillRect(0,0,720,144);
  sign.strokeStyle='#4b392d';sign.lineWidth=9;sign.strokeRect(5,5,710,134);
  sign.fillStyle='#253339';sign.font='bold 80px Georgia';sign.textAlign='center';sign.fillText('Agent Office',360,97);
  const lettering=new T.CanvasTexture(board);lettering.colorSpace=T.SRGBColorSpace;lettering.anisotropy=4;
  const plaque=new T.Mesh(new T.PlaneGeometry(4.86,.97),new T.MeshBasicMaterial({map:lettering}));
  plaque.position.set(0,-.68,11.296);scene.add(plaque);
  box(fixed,0,-.68,11.153,5,1.08,.24,teak);
  for(const sx of [-1,1]){
    const lot=rig(garage,0,0,sx*24.15);
    box(lot,0,.093,0,29.6,.127,7.52,0x60646a);
    for(let i=-5;i<=5;i++)box(lot,2.75*i,.167,0,.063,.02,5.93,0xf6efd5);
    for(const j of [-5,-3,-2,0,2,3]) {
      const car=rig(lot,j*2.75+1.34,.181,-.36,(j%2?0:PI)+.014);
      const paint=pick([0xebe6da,0x4b78a3,0xc04939,0xa4aba6,0x224939]);
      soft(car,0,.51,0,1.86,.7,4.23,paint);
      soft(car,0,.982,.16,1.74,.768,2.57,0x253b49);
      soft(car,0,1.387,.23,1.6,.118,2.29,paint);
      for(const s of [-1,1]){
        box(car,.87*s,1.01,.06,.089,.75,.13,paint);
        for(const k of [-1,1]){
          shape(car,'tube',s*.865,.33,k*1.398,.724,.221,.724,0x202430,'solid',0,PI*.5);
          shape(car,'tube',s*.983,.33,k*1.398,.431,.04,.431,0xb1b9bd,'solid',0,PI*.5);
          box(car,s*.621,.602,k*2.1,.41,.153,.084,k===1?0xa1352e:cream);
        }
      }
      shadow(car,0,0,3.3,6.02);
    }
  }
  // Satellite studios share a grid of avenues. Each desk has one stable seat.
  const wings=[],desks=24;
  for(let r=0;r<rooms.length;r++){
    const [section,x,z,tone,rug]=rooms[r],sx=Math.sign(x),sz=Math.sign(z);
    for(const [k,[xx,zz]] of [[12,38],[35,9],[35,35],[58,9],[58,35]].entries()){
      const ax=xx*sx,az=zz*sz;
      const title=section+' '+(k+1);
      district=title;
      const a=rig(fixed,ax,-4.63,az);
      const wing={section,ax,az,title,spots:[],tone,index:k};wings.push(wing);
      box(a,0,.24,0,20.5,.58,15.02,brick);
      box(a,0,.552,0,20.1,.094,14.83,rug);
      box(a,0,1.839,-7.24,20.39,2.57,.32,ivory);
      box(a,0,3.174,-7.24,20.5,.17,.44,tone);
      for(let i=-2;i<=2;i++){
        box(a,i*3.7,2.03,-7.04,3.29,1.6,.13,ink);
        box(a,i*3.7,2.034,-6.95,3.11,1.46,.07,0x78a4ae);
        box(a,i*3.7,2.02,-6.9,.08,1.47,.067,ink);
      }
      for(let j of [-1,1]){
        box(a,j*10.04,1.14,0,.23,1.36,14.95,cream);box(a,j*10.04,1.851,0,.29,.1,15,tone);
        box(a,j*5.78,1.1,7.32,8.75,1.24,.27,cream);
        box(a,j*5.78,1.78,7.32,8.75,.133,.32,tone);
        box(a,0,.13,j*8.183,22.66,.1,1.54,0xdcc8a0);
        box(a,j*11.259,.122,0,1.99,.108,17.85,0xdcc8a0);
        for(let n=0;n<3;n++){
          const v=rig(a,j*9.26,.6,n*5.11-5);
          tube(v,0,.446,0,.85,.89,teak);shape(v,'stone',0,1.37,0,1.22,1.57,1.22,0x497c4e);
        }
      }
      for(let n=0;n<desks;n++){
        const dx=(n%6-2.5)*2.96,dz=Math.floor(n/6)*3.35-5.54;
        wing.spots.push([dx,dz]);
        box(a,dx,1.442,dz,2.69,.173,1.11,oak);
        box(a,dx,1.548,dz,2.71,.054,1.14,cream);
        for(let sign of [-1,1])box(a,dx+1.123*sign,1.04,dz,.16,.85,.94,teak);
        box(a,dx,1.78,dz,.12,.45,.12,ink);box(a,dx,2.12,dz,1.37,.841,.161,ink);
        glow(a,dx,2.14,dz+.094,1.181,.658,.04,pick([0x517080,0x3e5d71,0x233650]));
        for(let line=0;line<4;line++) {
          const width=.23+random()*.68;
          glow(a,dx-.446+width/2,2.32-line*.117,dz+.12,width,.046,.016,pick([0xf0cd93,0x95e5df,0xa5bdf0]));
        }
        box(a,dx,2.14,dz-.096,.44,.05,.02,0x728793);
        box(a,dx,1.847,dz-.106,.19,.61,.09,0x445060);
        tube(a,dx+.997,1.692,dz,.222,.261,tone);
        tube(a,dx+.997,1.83,dz,.169,.013,0x683d25);
        box(a,dx-.989,1.728,dz+.055,.42,.07,.51,ivory,.13);
        shadow(a,dx,dz+.56,3.97,3.12,.614);light(a,dx,dz,4.24,4.11,.627);
        box(a,dx,1.602,dz+.34,.86,.06,.227,trim);box(a,dx-.989,1.639,dz,.428,.11,.519,tone);
        soft(a,dx,1.19,dz+1.106,.89,.21,.82,tone);
        soft(a,dx,1.537,dz+1.47,.89,.83,.172,tone);box(a,dx,.862,dz+1.078,.167,.526,.157,trim);
        box(a,dx,.683,dz+1.078,.832,.065,.154,trim);
        box(a,dx,.683,dz+1.078,.154,.065,.732,trim);
      }
    }
  }
  district='';
  for(let i=-6;i<=6;i++)for(let k of [-1,1]){
    tree(i*10+random()*3,k*51,1.33+random()*.7,pick([0,1,2,3]));tree(k*72,i*8.2,1.5,pick([0,2,3]));
    if(abs(i)>2)tree(i*9.6,k*23,1.2,pick([1,2,3]));
  }

  box(fixed,0,-.31,0,31.3,.63,21.6,0xa78366);
  box(fixed,0,-.105,0,31.45,.19,21.7,0xffebc6);
  for(let i=-15;i<=15;i++) for(let j=-5;j<=5;j++)box(fixed,i,0,j*1.94,.983,.025,1.93,pick([0xf4d4a3,0xe8c597,0xe9b985,0xefcda0]));
  for(const s of [-1,1]){
    box(fixed,s*2.34,.026,0,.09,.03,21.3,0xad784a);
    for(let z=-9;z<=9;z+=3) if(abs(z)>3) {
      foliage(fixed,s*1.75,.03,z,1.06);light(fixed,s*1.75,z,4,4,.055);
    }
    for(const z of [-10.57,10.57]) {
      box(fixed,s*8.94,.35,z,12.82,.67,.29,cream);
      box(fixed,s*8.94,.71,z,12.85,.09,.33,teak);
      for(let i=0;i<6;i++)box(fixed,s*(2.58+i*2.51),.365,z,.13,.75,.42,0x664834);
    }
  }
  const h=rig(fixed,0,.02,0);
  shape(h,'disk',0,.05,0,4.12,.1,4.12,0x314f53);
  shape(h,'disk',0,.11,0,3.85,.05,3.85,0xe0b672);
  shape(h,'disk',0,.16,0,3.65,.06,3.65,0x365453);
  tube(h,0,.58,0,1.84,.8,teak);tube(h,0,.96,0,2.42,.18,cream);tube(h,0,1.09,0,1.97,.09,ink);
  shape(h,'tube',0,1.15,0,1.72,.055,1.72,0x69edce,'bright');
  for(let j=0;j<14;j++){
    const a=j*tau/14;box(h,sin(a)*.93,.59,cos(a)*.93,.12,.78,.12,oak,a);
  }
  const center=new T.Mesh(new T.OctahedronGeometry(.66),new T.MeshStandardMaterial({color:0x33dabb,emissive:0x117b76,emissiveIntensity:.6,flatShading:true,metalness:.33,roughness:.33}));
  center.scale.y=1.47;center.castShadow=true;scene.add(center);
  for(const [name,x,z,tone,rug] of rooms) {
    const r=rig(fixed,x,0,z),side=Math.sign(x),rear=z<0;
    box(r,0,.032,0,12.37,.045,8.85,cream);
    box(r,0,.065,0,11.93,.038,8.46,rug);
    for(const s of [-1,1]) {
      box(r,0,.09,s*3.97,11.51,.016,.066,tone);
      box(r,s*5.75,.09,0,.066,.016,7.95,tone);
    }
    // Rear joinery, glass dividers, window mullions and notice boards.
    const wallHeight=rear?3.04:1.76;
    box(r,0,wallHeight/2,-4.28,12.61,wallHeight,.25,0xf3e5cd);
    box(r,0,wallHeight,-4.28,12.81,.13,.31,teak);
    box(r,0,.26,-4.11,12.5,.28,.13,tone);
    if(rear)for(const a of [-1,1]) {
      box(r,a*3.99,1.89,-4.128,3.96,1.95,.085,0x3e625f);
      for(let j=-1;j<=1;j++){
        box(r,a*3.99+j*1.25,1.88,-4.053,1.14,1.76,.08,0x8fbfcb);
        box(r,a*3.99+j*1.25,2.47,-4.01,1.1,.52,.06,0xc6e2d9);
      }
      box(r,a*3.99,.93,-3.94,4.18,.135,.44,oak);
    }
    for(const j of [-1,1]) {
      const s=rig(r,j*6.17,0,-.1);
      if(j===side){
        box(s,0,.58,0,.29,1.16,8.63,cream);
        shape(s,'block',0,1.96,0,.09,1.57,8.56,0x70c7d9,'glass');
        for(let i=-2;i<=2;i++)box(s,0,1.42,i*2.12,.15,2.8,.16,trim);
        box(s,0,2.81,0,.17,.12,8.67,trim);
      }else for(const a of [-1,1]){
        box(s,0,.48,a*3,.2,.94,2.5,cream);
        box(s,0,.98,a*3,.23,.12,2.54,tone);
        shape(s,'block',0,1.55,a*3,.085,1.08,2.48,0x72bdce,'glass');
        for(const q of [-1,1])box(s,0,1.09,a*3+q*1.22,.13,2.1,.13,teak);
      }
    }
    for(const s of [-1,1]) {
      box(r,s*3.93,.35,4.2,4.46,.64,.21,ivory);
      box(r,s*3.93,.68,4.2,4.49,.12,.26,tone);
      foliage(r,s*5.49,.09,3.53,.98);
    }
    if(name==='Backend') {
      for(let j=0;j<4;j++){
        const a=rig(r,-1.69+j*1.115,0,-3.56);
        box(a,0,1.38,0,1.06,2.56,.77,ink);
        for(let k=0;k<7;k++){
          box(a,0,.4+k*.313,.403,.92,.242,.052,0x485460);
          glow(a,-.31,.403+k*.313,.44,.106,.084,.03,k%3===0?0xffb458:0x48ffcb);
          box(a,.157,.405+k*.313,.44,.44,.055,.04,ink);
        }
      }
    } else if(name==='Research'){
      for(let j=0;j<4;j++){
        const a=rig(r,-4.41+2.86*j,0,-3.88);
        box(a,0,1.18,0,2.84,2.21,.45,teak);
        for(let k=0;k<3;k++){
          const y=.29+k*.65;
          box(a,0,y,0,2.85,.09,.72,oak);
          for(let n=0;n<12;n++){
            const ht=.29+random()*.28;
            box(a,-1.21+n*.217,y+.042+ht/2,.236,.18,ht,.32,pick([...colorList,cream,cream]));
          }
        }
      }
    } else {
      const panel=rig(r,0,rear?1.88:1.17,-4.07);
      box(panel,0,0,0,4.05,1.93,.15,teak);box(panel,0,0,.09,3.84,1.73,.067,ivory);
      for(let i=0;i<5;i++) {
        if(rear){
          box(panel,-1.43+i*.71,.27,.15,.59,.81,.04,colorList[i]);
          box(panel,-1.43+i*.71,-.36,.15,.52,.14,.04,0xa4a99b);
        } else {
          for(let j=0;j<3;j++) if(random()>.25) box(panel,-1.41+i*.71,j*.45-.49,.15,.49,.35,.03,pick([0xf0bd58,0xee8f6a,0x85c3ae,0x96bce3]));
        }
      }
      if(!rear)for(let s of [-1,1]) {
        box(r,s*3.81,.56,-3.62,2.63,.85,1.05,tone);
        soft(r,s*3.81,1.1,-3.98,2.65,.75,.39,rug);
        soft(r,s*3.81,.88,-3.35,2.57,.33,.76,rug);
      }
    }
    if(name!=='Research')for(const s of [-1,1])foliage(r,s*5.41,.12,-3.3,1.32);
    for(const [i,[dx,dz]] of slots.entries()){
      const desk=rig(r,dx,.09,dz);
      shadow(desk,0,.25,3.87,2.63,.015);
      box(desk,0,.897,0,2.74,.147,1.18,0xd99459);
      box(desk,0,.969,0,2.77,.07,1.185,0xffda9e);
      for(const s of [-1,1])box(desk,s*1.19,.45,0,.119,.85,1,teak);
      box(desk,0,1.033,-.17,.56,.06,.35,trim);
      box(desk,0,1.27,-.22,.119,.51,.11,trim);
      soft(desk,0,1.635,-.23,1.33,.882,.13,ink);
      box(desk,0,1.65,-.154,1.201,.711,.028,0x233345);
      if(name==='Frontend') {
        glow(desk,-.27,1.65,-.129,.55,.54,.034,0xff987e);glow(desk,.296,1.8,-.13,.4,.216,.035,0xa4f1e0);
        glow(desk,.296,1.52,-.13,.4,.18,.035,0xffebc8);
      } else {
        for(let n=0;n<5;n++){
          const length=.2+random()*.71;
          glow(desk,-.48+length*.5,1.891-n*.117,-.135,length,.043,.02,[0x75eeec,0x92b5fa,0xf5b981,0xb2c8ec][n%4]);
        }
      }
      box(desk,0,1.034,.31,.91,.064,.314,0x364454);
      for(let n=0;n<3;n++)box(desk,0,1.079,.22+n*.087,.76,.012,.024,0xa8b1af);
      if(i%2)foliage(desk,.99,1.017,-.23,.37);
      else {tube(desk,1.035,1.163,-.16,.235,.31,tone);tube(desk,1.035,1.32,-.16,.198,.012,0x70442c)}
      for(let k=0;k<2;k++)box(desk,-.989,1.05+k*.087,.097,.502,.083,.46,k?ivory:tone,.13);
      // Upholstered task chairs face the desks.
      const seat=rig(desk,0,0,1.046);
      tube(seat,0,.3,0,.123,.55,ink);
      box(seat,0,.12,0,.863,.07,.14,ink);box(seat,0,.12,0,.14,.07,.79,ink);
      soft(seat,0,.59,0,.94,.185,.855,tone);soft(seat,0,.968,.39,.93,.83,.171,tone);
      light(desk,0,.05,3.91,3.32,.024);
    }
    const lamp=new T.PointLight(0xffcd8c,0,14,1.8);
    lamp.position.set(x,5.8,z+.1);scene.add(lamp);lit.push(lamp);
  }
  const staticInstances=bake();

  let people=[],dynamic=[];
  function buildStaff(roster) {
    dynamic.forEach(({x})=>{scene.remove(x);x.dispose()}); people=[];
    for(const room of rooms) {
      const [section,x,z,tone]=room;
      const family=a=>a.parentName||a.name;
      const team=roster.filter(a=>a.section===section).sort((a,b)=>Number(!!b.custom)-Number(!!a.custom)||Number(!!a.persona)-Number(!!b.persona)||Number(!!a.imported)-Number(!!b.imported)||family(a).localeCompare(family(b))||Number(!!a.parent)-Number(!!b.parent));
      const studios=wings.filter(r=>r.section===section);
      for(const [n,a] of team.entries()) {
        const wing=n<6?null:studios[Math.floor((n-6)/desks)%studios.length],seat=(n-6)%desks;
        const [dx,dz]=wing?wing.spots[seat]:slots[n],i=people.length;
        const skin=[0xe6ac7a,0x995739,0xe8b388,0xb17452,0xf8c098,0x7a452f][(i*7+1)%6];
        const hair=[0x342323,0x71311e,0x2b2222,0xd3924a,0x1e1d26][i%5];
        const clothes=[tone,0x386781,0xd16744,0x6757a0,0x2c8576,0xb38343][(n+i)%6];
        const person=new T.Group(),torso=rig(person),head=rig(torso,0,1.437,0);
        shadow(person,0,0,1.37,1.04,.025);
        shape(torso,'cloth',0,.957,0,.65,.697,.431,clothes);
        shape(torso,'cloth',0,.699,0,.636,.124,.44,ink);
        for(const j of [-1,1])shape(torso,'cloth',j*.097,1.22,.205,.178,.122,.047,ivory,'solid',0,j*.46);
        if(i%2)shape(torso,'cloth',0,.984,.233,.086,.384,.044,ink);
        box(torso,0,1.213,.192,.183,.09,.076,cream);
        box(torso,.19,1.043,.216,.122,.156,.033,a.provider==='claude'?0xff9966:0x5cf0c3);
        tube(torso,0,1.3,0,.246,.23,skin);
        shape(head,'cloth',0,.089,0,.721,.69,.634,skin);
        const kind=i%5;
        shape(head,'round',0,.336,-.07,.817,.507,.776,hair);
        shape(head,'cloth',0,.148,-.249,.74,kind===2?.88:.518,.301,hair);
        if(kind===1) ball(head,0,.551,-.227,.452,.46,.412,hair);
        if(kind===3)for(let j=0;j<5;j++)ball(head,sin(j*1.25)*.244,.437,cos(j*1.25)*.237,.445,.385,.426,hair);
        else shape(head,'round',-.142,.331,.218,.546,.167,.257,hair,'solid',.19,.28);
        if(kind===4){soft(head,0,.53,-.046,.799,.219,.691,tone);box(head,0,.449,.269,.787,.065,.432,tone)}
        for(const s of [-1,1]){
          shape(head,'round',s*.32,.187,-.097,.15,.344,.474,hair);
          shape(head,'round',s*.151,.097,.329,.065,.094,.044,0x34231f);
          shape(head,'round',s*.148,.203,.315,.127,.031,.04,hair);
          if(i%3===0){
            for(const v of [-1,1]){
              box(head,s*.154,.095+v*.081,.342,.245,.021,.027,ink);
              box(head,s*.154+v*.114,.095,.342,.021,.174,.027,ink);
            }
            box(head,0,.128,.345,.084,.018,.02,ink);
          }
          ball(head,s*.366,.08,.023,.12,.154,.15,skin);
        }
        shape(head,'round',0,.025,.327,.072,.09,.071,skin);
        shape(head,'round',0,-.08,.322,.122,.025,.022,0x8f483c);
        const limbs=[-1,1].map(s=>{
          const arm=rig(torso,s*.375,1.152,0);
          shape(arm,'cloth',0,-.176,0,.198,.474,.254,clothes);
          const fore=rig(arm,0,-.38,0);shape(fore,'cloth',0,-.119,0,.153,.255,.165,skin);
          shape(fore,'round',0,-.264,.03,.173,.21,.18,skin);
          const hip=rig(torso,s*.176,.667,0);
          soft(hip,0,-.165,0,.239,.36,.26,ink);
          const shin=rig(hip,0,-.334,0);
          soft(shin,0,-.162,0,.221,.325,.246,trim);soft(shin,0,-.304,.054,.25,.16,.376,ivory);
          return {arm,fore,hip,shin,s};
        });
        const s=Math.sign(x),front=z>0;
        const home=[(wing?.ax??x)+dx,(wing?.az??z)+dz+1.03],lane=home[1]+.62;
        // The aisles connect to the centre aisle through two partition openings.
        const exitX=x-4.97*s,route=wing?[home,[home[0]-.85,lane],[wing.ax-8.65,lane],[wing.ax-8.65,wing.az+6.42]]:[home,[home[0]-.88*s,lane],[exitX,lane],[exitX,z-.02], [s*3.22,z-.02],[s*3.22,front?1:-1],[s*1.78,front?1.23:-1.23]];
        const lengths=[0];
        for(let j=1;j<route.length;j++)lengths.push(lengths[j-1]+Math.hypot(route[j][0]-route[j-1][0],route[j][1]-route[j-1][1]));
        people.push({a,wing,home,person,torso,limbs,head,route,lengths,n,i,dist:0,yaw:PI,phase:0});
        person.updateMatrixWorld(true);
      }
    }
    dynamic=bake(true);
  }
  function animate(t,dt,active,reduced,camera,radius,watch,tracking){
    center.position.set(0,2.28+.111*sin(t*1.982),0);center.rotation.y=t*.76;
    for(const actor of people) {
      const {person,torso,head,limbs,i,n,a,route,lengths}=actor,total=lengths.at(-1);
      actor.near=abs(actor.home[0]-camera.x)<radius+9 && abs(actor.home[1]-camera.z)<radius+9;
      person.visible=actor.near;
      if(!actor.near)continue;
      const time=(t+((i*13+2)%47))%47;
      const walk=time<14&&n%3!==1;
      const greet=watch===a.id;
      const travel=tracking?.id===a.id?(t-tracking.start)%18:0;
      const goal=greet?1.11:active===a.id?0:travel?min(total-.15,1.85*min(travel,18-travel)):walk?min(total-.15,1.75*(7-abs(time-7))):0;
      const prev=actor.dist;
      actor.dist=reduced?(greet?1.11:0):clamp(goal,prev-dt*(greet?6:2.33),prev+dt*(greet?6:2.33));
      const dist=actor.dist,j=max(1,lengths.findIndex(l=>l>=dist)),p=route[j-1],q=route[j],f=clamp((dist-lengths[j-1])/(lengths[j]-lengths[j-1]),0,1);
      const motion=abs(dist-prev)>.001, sit=clamp(1-dist*1.9,0,1);
      const dir=dist<prev?-1:1;
      let target=motion?Math.atan2((q[0]-p[0])*dir,(q[1]-p[1])*dir):PI;
      if(dist<.05)target=PI;
      if(greet&&!motion)target=camera.yaw-.17;
      actor.yaw+=Math.atan2(sin(target-actor.yaw),cos(target-actor.yaw))*min(1,dt*10);
      actor.phase+=abs(dist-prev)*5.6;
      const stride=motion?sin(actor.phase):0;
      person.position.set(mix(p[0],q[0],f),actor.wing?-3.995:.104,mix(p[1],q[1],f));
      person.rotation.y=actor.yaw;
      torso.position.y=.033*abs(stride)+.014*sin(t*2+i)+.035*sit;
      torso.rotation.x=sit*.094;
      head.rotation.y=.19*sin(i*3+t*.83);head.rotation.x=.08+.046*sin(i+t*1.93);
      for(const {arm,fore,hip,shin,s} of limbs) {
        hip.rotation.x=-sit*1.45+stride*.56*s;
        shin.rotation.x=sit*1.45+max(0,-stride*s)*.58;
        arm.rotation.x=-sit*.74-stride*.58*s;
        arm.rotation.z=greet&&!motion&&s>0?.78+.1*sin(t*3):0;
        fore.rotation.x=-.122-sit*(.886+(active===a.id?.132:.033)*sin(s*1.4+t*9));
      }
      person.updateMatrixWorld(true);
    }
    for(const {x,items} of dynamic){
      let n=0;
      for(const [obj,,parent,c] of items)if(parent.visible){
        x.setMatrixAt(n,obj.matrixWorld);x.setColorAt(n++,c);
      }
      x.count=n;x.instanceColor.needsUpdate=true;x.instanceMatrix.needsUpdate=true;
    }
  }
  return {buildStaff,animate,wings,get people(){return people},lit,pool,destroy(){
    for(const {x} of [...dynamic,...staticInstances])x.dispose();
    for(const geo of Object.values(geometries))geo.dispose();
    for(const material of Object.values(materials))material.dispose();
    center.geometry.dispose();center.material.dispose();fade.dispose();plaque.geometry.dispose();plaque.material.dispose();lettering.dispose();
  }};
}
const currentPhase=(date)=>date.getHours()<6?'Night':date.getHours()<12?'Day':date.getHours()<17?'Afternoon':date.getHours()<20?'Evening':'Night';
export function createMarket(container,onPick) {
  let w=1,h=1,world,renderer,requestId=0,last=0,t=0,live={},lastKey='',hidden=false,drag=null,selected='',lost=false,follow=false,disposed=false;
  const root=document.createElement('div');root.className='office-world';container.replaceChildren(root);
  const canvas=document.createElement('canvas');canvas.tabIndex=0;canvas.setAttribute('aria-label','3D office. WASD to move, Q or E to turn, plus and minus to zoom. Escape to reset.');
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,240);
  const sun=new T.DirectionalLight(),sky=new T.HemisphereLight();scene.add(sun,sky);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.028;sun.shadow.bias=-.00032;
  Object.assign(sun.shadow.camera,{left:-31,right:31,top:30,bottom:-29,near:.3,far:83});
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const ctrl=new AbortController(),opt={signal:ctrl.signal};
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true});
  if(gl){
    renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true});
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
    root.append(canvas);world=studio(scene);
  }
  const poster=document.createElement('img');poster.alt='Office floor plan';poster.src='./scene-poster.webp';poster.className='office-poster';root.prepend(poster);
  root.classList.toggle('still',!gl);container.closest('#stage')?.classList.toggle('unavailable',!gl);
  let hoveredAgent=null;const districtButtons=(world?.wings||[]).map(wing=>{const b=document.createElement('button');b.type='button';b.hidden=true;b.className='department wing';b.textContent=wing.title;b.addEventListener('click',()=>openWing(wing),opt);root.append(b);return b});
  const buttons=rooms.map(([name,x,z,c,rug,icon],index)=>{
    const b=document.createElement('button');b.type='button';b.className='department';b.dataset.room=name;
    b.style.setProperty('--room','#'+c.toString(16).padStart(6,'0'));
    b.innerHTML='<span class="room-mark"><svg class="ic" aria-hidden="true"><use href="#i-'+icon+'"/></svg></span>'+name+'<small></small>';
    b.addEventListener('click',()=>selectRoom(name),opt);root.append(b);
    return b;
  });
  const tip=document.createElement('div');tip.className='person-tip';tip.hidden=true;root.append(tip);
  const bubble=document.createElement('button');bubble.className='work-note';bubble.hidden=true;root.append(bubble);
  bubble.addEventListener('click',()=>live.taskId&&onPick('task',live.taskId),opt);
  let tracking=null;
  const release=()=>{tracking=null;hoveredAgent=null;tip.hidden=true};
  const home={x:0,z:0,yaw:.586,zoom:1,pitch:.693};
  const pose={...home},goal={...home};
  const keys=new Set();
  function request(){
    if(!requestId&&world&&!hidden&&!disposed&&!lost&&!document.hidden)requestId=requestAnimationFrame(frame);
  }
  function setPhase(value) {
    const key=phases[value]?value:currentPhase(new Date());
    const [sc,intensity,top,ground,ambient,pos,dark]=phases[key];
    sun.color.setHex(sc);sun.intensity=intensity;sun.position.set(...pos);
    sky.color.setHex(top);sky.groundColor.setHex(ground);sky.intensity=ambient;
    if(world) {
      for(const l of world.lit)l.intensity=dark*75;
      world.pool.opacity=dark*.6;
    }
    root.dataset.light=key;request();
  }
  const scaleUnit=()=>min(w/43,h/30.6);
  function resize(){
    if(!root.clientWidth||!root.clientHeight)return;
    w=root.clientWidth;h=root.clientHeight;
    if(renderer){
      renderer.setPixelRatio(min(1.75,max(1,devicePixelRatio),Math.sqrt(2500000/w/h)));
      renderer.setSize(w,h,false);
    }
    if(w<640 && !selected && !drag && goal.zoom===1)goal.zoom=1.065;
    if(!renderer||lost)posterLabels();
    request();
  }
  function posterLabels(){
    buttons.forEach((b,i)=>{b.style.left=[41,73,27,61][i]+'%';b.style.top=[23,37,46,62][i]+'%';b.hidden=false});
  }
  function project(x,y,z) {
    const p=V(x,y,z).project(cam);return {x:(p.x+1)*w/2,y:(1-p.y)*h/2};
  }
  function place(el,p) {
    el.style.transform='translate3d('+Math.round(p.x)+'px,'+Math.round(p.y)+'px,0) translate(-50%,-50%)';
  }
  function focus(room) {
    release();
    const r=rooms.find(s=>s[0]===room);if(!r)return;
    selected=room;
    Object.assign(goal,{x:r[1],z:r[2],zoom:clamp(min(w/16.6,h/12.7)/scaleUnit(),1.34,3),pitch:.746,yaw:r[1]<0?-.36:.36});
    request();
  }
  function openWing(a){release();selected=a.title;Object.assign(goal,{x:a.ax,z:a.az,zoom:2,pitch:.81,yaw:.226});request();onPick('wing',a.title)}
  function visit(id){const a=world?.people.find(w=>w.a.id===id);if(!a)return;release();selected=id;hoveredAgent=id;Object.assign(goal,{x:a.route[1][0],z:a.route[1][1],zoom:min(6.6,max(3.3,min(w/8.4,h/6.2)/scaleUnit())),pitch:.53,yaw:1.17});request()}
  function track(id){visit(id);hoveredAgent=null;tracking={id,start:t};goal.zoom=3.45;goal.pitch=.7;request()}
  function selectRoom(name){focus(name);onPick('room',name)}
  function zoom(factor){goal.zoom=clamp(goal.zoom*factor,.23,6.8);request()}
  function reset(){release();selected='';Object.assign(goal,home);request()}
  function rotate(step){hoveredAgent=null;goal.yaw+=step;request()}
  function update(next) {
    const before=live;
    live=next;
    const roster=next.agents||[],key=roster.map(a=>a.id+':'+a.section).join(',');
    if(key!==lastKey){
      lastKey=key;
      world?.buildStaff(roster);
      buttons.forEach((b,i)=>{
        const count=roster.filter(a=>a.section===rooms[i][0]).length;
        b.querySelector('small').textContent=count;
        b.setAttribute('aria-label',rooms[i][0]+', '+count+' agents');
      });
    }
    buttons.forEach((b,i)=>b.classList.toggle('busy',!!next.worker && next.workRoom===rooms[i][0]));
    // Replace the active person's greeting immediately, even when the next 3D frame is slow.
    if(next.worker && (hover?.a.id??tracking?.id??hoveredAgent)===next.worker){
      hover=null;
      tip.hidden=true;
    }
    bubble.hidden=!next.worker;
    bubble.textContent=next.worker?next.agentName+' · '+next.phase:'';
    if(follow && next.worker && before.worker!==next.worker)track(next.worker);
    request();
  }
  let hover=null;
  function frame(ms) {
    requestId=0;
    if(!w||!h||lost||hidden||disposed)return;
    const dt=min((ms-last)/1000,.125);
    if(dt<.032&&!drag&&!motion.matches){request();return}
    last=ms;if(!motion.matches)t+=dt;
    if(keys.size) {
      release();
      const v=dt*13/goal.zoom,dx=(+keys.has('d')-keys.has('a'))*v,dz=(+keys.has('s')-keys.has('w'))*v;
      goal.x+=dx*cos(goal.yaw)+dz*sin(goal.yaw);
      goal.z+=-dx*sin(goal.yaw)+dz*cos(goal.yaw);
      goal.yaw+=(+keys.has('e')-keys.has('q'))*dt*1.5;
    }
    goal.x=clamp(goal.x,-62,62);goal.z=clamp(goal.z,-42,42);
    for(const k of Object.keys(pose))pose[k]=mix(pose[k],goal[k],motion.matches||drag?1:1-Math.exp(-dt*7.1));
    const u=scaleUnit()*pose.zoom;
    const targetY=-.55+1.7*clamp((pose.zoom-1)/2,0,1)-4.1*clamp((max(abs(pose.x)/1.44,abs(pose.z))-11)/10,0,1);
    cam.position.set(pose.x+66*sin(pose.yaw)*cos(pose.pitch),targetY+66*sin(pose.pitch),pose.z+66*cos(pose.yaw)*cos(pose.pitch));
    cam.lookAt(pose.x,targetY,pose.z);cam.left=-w/2/u;cam.right=-cam.left;cam.top=h/2/u;cam.bottom=-cam.top;
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    // A working person returns to the desk. Their task label replaces the greeting.
    const greeting=hoveredAgent===live.worker?null:hoveredAgent;
    if(hover && hover.a.id===live.worker)hover=null;
    world.animate(t,dt,live.worker,motion.matches,pose,Math.hypot(w,h)/(1.57*u),greeting,tracking);
    renderer.render(scene,cam);root.classList.add('rendered');
    if(!hover)tip.hidden=true;
    const occupied=[];
    buttons.forEach((b,i)=>{
      const [name,x,z]=rooms[i],pos=project(x,2.77,z-3.68);
      pos.x=clamp(pos.x,69,w-69);
      const mid=project(x,0,z);
      b.hidden=pose.zoom>3||mid.x<0||mid.x>w||mid.y<0||mid.y>h||occupied.some(p=>abs(p.x-pos.x)<(w<550?108:152)&&abs(p.y-pos.y)<41);
      if(!b.hidden){pos.y=clamp(pos.y,25,h-62);occupied.push(pos);place(b,pos)}
    });
    for(const [i,a] of world.wings.entries()){
      const b=districtButtons[i],p=project(a.ax,-1.36,a.az-4.93);
      b.hidden=pose.zoom>3 || p.x<55||p.y<40||p.x>w-55||p.y>h-39||occupied.some(q=>abs(p.x-q.x)<116&&abs(p.y-q.y)<37);
      if(!b.hidden){place(b,p);occupied.push(p)}
    }
    for(const a of world.people) {
      if(!a.near){a.screen=null;continue}const p=a.person.position;a.screen=project(p.x,p.y+1,p.z);
      if(tracking?.id===a.a.id){
        goal.x=p.x;goal.z=p.z;
        if(!hover&&a.a.id!==live.worker){
          tip.textContent=a.a.name;tip.hidden=false;
          place(tip,{x:clamp(a.screen.x,85,w-85),y:max(35,a.screen.y-1.15*u-16)});
        }
      }
      const showName=!hover&&a.a.id===greeting&&pose.zoom>2.75;
      if(showName){tip.textContent=a.a.name;tip.hidden=false}
      if(a===hover||showName)place(tip,{x:clamp(a.screen.x,85,w-85),y:max(30,a.screen.y-1.25*u-22)});
    }
    if(live.worker){
      const actor=world.people.find(a=>a.a.id===live.worker);
      const p=actor?.screen||project(0,2.5,0);
      place(bubble,{x:clamp(p.x,100,w-100),y:clamp(p.y-1.4*u-28,42,h-78)});
    }
    if(!motion.matches||keys.size)request();
  }
  function hit(e) {
    if(!world)return;
    const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top,u=scaleUnit()*pose.zoom;
    let nearest,dist=max(16,u*.74);
    for(const actor of world.people)if(actor.screen){
      const d=Math.hypot(x-actor.screen.x,(y-actor.screen.y)*.76);
      if(d<dist){dist=d;nearest=actor}
    }
    if(nearest)return nearest;
    const ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2(2*x/w-1,1-2*y/h),cam);
    const floor=ray.ray.intersectPlane(new T.Plane(V(0,1,0),4),V());
    const wing=world.wings.find(a=>abs(a.ax-floor.x)<10.4&&abs(a.az-floor.z)<7.5);
    if(wing)return wing;
    const p=ray.ray.intersectPlane(new T.Plane(V(0,1,0),-.3),V());
    return rooms.find(r=>abs(r[1]-p.x)<6.24&&abs(r[2]-p.z)<4.34)?.[0] || (Math.hypot(p.x,p.z)<2.5?'hub':null);
  }
  const pointers=new Map();
  canvas.addEventListener('pointerdown',e=>{
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
    drag={x:e.clientX,y:e.clientY,copy:{...goal},turn:e.shiftKey||e.button===2,moved:pointers.size>1};
    if(pointers.size>1){
      const [a,b]=[...pointers.values()];drag.pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);
    }
    hover=null;tip.hidden=true;
  },opt);
  canvas.addEventListener('pointermove',e=>{
    if(!drag){
      const obj=hit(e);
      hover=obj?.a&&obj.a.id!==live.worker?obj:null;
      canvas.style.cursor=obj?'pointer':'grab';tip.hidden=!hover;
      if(hover)tip.textContent=hover.a.name+' · '+(hover.a.provider==='codex'?'Codex':'Claude');
      request();return;
    }
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y,c=drag.copy;
    if(pointers.size>=2&&drag.pinch){
      const [a,b]=[...pointers.values()];goal.zoom=clamp(c.zoom*Math.hypot(a[0]-b[0],a[1]-b[1])/drag.pinch,.23,6.8);request();return;
    }
    if(Math.hypot(dx,dy)<4&&!drag.moved)return;
    drag.moved=true;release();canvas.style.cursor='grabbing';
    if(drag.turn) {goal.yaw=c.yaw-dx*.009;goal.pitch=clamp(c.pitch+dy*.005,.47,1.33)}
    else {
      const u=scaleUnit()*goal.zoom;
      goal.x=c.x-(dx*cos(c.yaw)+dy*sin(c.yaw)/sin(c.pitch))/u;
      goal.z=c.z-(-dx*sin(c.yaw)+dy*cos(c.yaw)/sin(c.pitch))/u;
    }
    request();
  },opt);
  canvas.addEventListener('pointerup',e=>{
    const click=drag&&!drag.moved;drag=null;pointers.delete(e.pointerId);canvas.style.cursor='grab';
    if(click) {
      const obj=hit(e);
      if(obj?.a){visit(obj.a.id);onPick('agent',obj.a.id)}
      else if(obj?.title)openWing(obj);else if(obj==='hub')onPick('hub');
      else if(obj)selectRoom(obj);
    }
  },opt);
  canvas.addEventListener('pointercancel',()=>{drag=null;pointers.clear()},opt);
  canvas.addEventListener('pointerleave',()=>{tip.hidden=true;hover=null},opt);
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),opt);
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-220,220)*.0019))},{...opt,passive:false});
  window.addEventListener('keydown',e=>{
    if(container.clientWidth===0||document.querySelector('dialog[open]')||e.target.closest('input,select,textarea,[contenteditable]')||e.ctrlKey||e.altKey||e.metaKey)return;
    const key=e.key.toLowerCase();
    if(['a','d','s','w','q','e'].includes(key)){e.preventDefault();keys.add(key);request()}
    if(key==='+'||key==='=')zoom(1.22);
    if(key==='-')zoom(.82);
    if(key==='escape')reset();
  },opt);
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()),opt);
  window.addEventListener('blur',()=>keys.clear(),opt);
  document.addEventListener('visibilitychange',request,opt);motion.addEventListener('change',request,opt);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;root.classList.add('still');posterLabels()},opt);
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;root.classList.remove('still');resize()},opt);
  const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(root);
  const observer=new IntersectionObserver(([v])=>{hidden=!v.isIntersecting;request()});observer.observe(root);
  setPhase('Auto');resize();
  return {update,reset,rotate,zoom,focus,setPhase,visit,track,overview(){release();selected='all';Object.assign(goal,{x:0,z:0,zoom:min(w/149,h/107)/scaleUnit(),yaw:0,pitch:1.147});request()},location(id){return world?.people.find(p=>p.a.id===id)?.wing?.title||'Head office'},follow(on){follow=on;if(on&&live.worker)track(live.worker);else release()},
    dispose(){disposed=true;ctrl.abort();observer.disconnect();resizeObserver.disconnect();cancelAnimationFrame(requestId);world?.destroy();sun.shadow.dispose();renderer?.dispose();root.remove()}};
}
