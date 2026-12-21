import {surface as curvedSurface} from './surface.ts'
import * as THREE from 'three'
import {shadeSurface, shadeCrystals} from './occlusion.ts'

export type Mineral = 'amethyst'|'quartz'|'citrine'|'celestite'|'calcite'|'agate'
export type Settings = { mineral: Mineral; seed: number; occlusion: number; density: number; crystalSize: number; layers: number; roughness: number; opening: number; elongation: number; thickness: number }
export const presets: Record<Mineral,{name:string; formula:string; description:string; color:string; dark:string; light:string; rock:string; bands:string[]; shape:number; aspect:number}> = {
  amethyst:{name:'Amethyst',formula:'SiO₂ · Quartz',description:'Violet quartz with pointed, lustrous hexagonal crystals and a pale agate rind.',color:'#a875ce',dark:'#432255',light:'#e5cbfa',rock:'#625b52',bands:['#645f55','#898579','#c0bdb0','#d3c4b8','#9c819d','#756478','#c8b3cc'],shape:6,aspect:2.2},
  quartz:{name:'Quartz',formula:'SiO₂ · Quartz',description:'Milky to clear, elongated prismatic crystals with silvery highlights.',color:'#d2dce0',dark:'#607378',light:'#f9ffff',rock:'#77736b',bands:['#6a655d','#a29d91','#c9c4b7','#e4dfd6','#a5b3b4','#d9e3de'],shape:6,aspect:2.7},
  citrine:{name:'Citrine',formula:'SiO₂ · Quartz',description:'Golden honey-colored quartz crystals against warm earthy bands.',color:'#d6a64d',dark:'#77451e',light:'#ffdf9a',rock:'#80694b',bands:['#79634c','#b59774','#d9c6a0','#ac7846','#edc58b','#bc8e52'],shape:6,aspect:2.0},
  celestite:{name:'Celestite',formula:'SrSO₄ · Sulfate',description:'Delicate sky-blue crystals with wide, angular orthorhombic faces.',color:'#8cb9d4',dark:'#375b7d',light:'#e3f5ff',rock:'#817f73',bands:['#7c7b73','#aaa69b','#d8d6ca','#bccfd4','#8ca8b7','#d6e5e9'],shape:4,aspect:1.55},
  calcite:{name:'Calcite',formula:'CaCO₃ · Carbonate',description:'Blush and ivory rhombohedral crystals with distinct angular faces.',color:'#d9a695',dark:'#885a55',light:'#ffded2',rock:'#87756d',bands:['#81736b','#b2998b','#e2c7b6','#c59183','#f0cbb6','#bc9082'],shape:4,aspect:1.2},
  agate:{name:'Agate',formula:'SiO₂ · Chalcedony',description:'Flowing blue-gray mineral bands surrounding a fine druzy quartz cavity.',color:'#81b0bd',dark:'#365965',light:'#d9f4f4',rock:'#5e6a66',bands:['#587273','#bcc7ba','#385769','#b7d2ca','#557d91','#d4e5e6','#709fab','#294a63'],shape:6,aspect:0.85}
}
export const defaults: Settings={mineral:'amethyst',seed:42819,occlusion:65,density:72,crystalSize:48,layers:7,roughness:38,opening:72,elongation:15,thickness:27}
export function random(seed:number){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296}}
function hash(x:number,y:number,z:number,seed:number){let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1442695041)+Math.imul(seed,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
const fade=(x:number)=>x*x*(3-2*x)
const mix=THREE.MathUtils.lerp
function noise(x:number,y:number,z:number,seed:number){const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z),u=fade(x-a),v=fade(y-b),w=fade(z-c);return mix(mix(mix(hash(a,b,c,seed),hash(a+1,b,c,seed),u),mix(hash(a,b+1,c,seed),hash(a+1,b+1,c,seed),u),v),mix(mix(hash(a,b,c+1,seed),hash(a+1,b,c+1,seed),u),mix(hash(a,b+1,c+1,seed),hash(a+1,b+1,c+1,seed),u),v),w)}
function fractal(x:number,y:number,z:number,seed:number){return (noise(x,y,z,seed)*.55+noise(x*2.35,y*2.35,z*2.35,seed+7)*.28+noise(x*5.2,y*5.2,z*5.2,seed+19)*.12+noise(x*12,y*12,z*12,seed+39)*.05)*2-1}
type surface=(u:number,v:number)=>{p:THREE.Vector3;c:THREE.Color}
function meshGrid(nu:number,nv:number,fn:surface,reverse=false){const pos:number[]=[],colors:number[]=[],indices:number[]=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const {p,c}=fn(i/nu,j/nv);pos.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b)}for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;indices.push(...(reverse?[a,b,c,b,d,c]:[a,c,b,b,c,d]))}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();return g}
export function createGeode(s:Settings,software=false){
  const preset=presets[s.mineral],seed=s.seed|0,rng=random(seed),rough=s.roughness/100;
  const bandColors=preset.bands.map(c=>new THREE.Color(c));
  const rockColor=new THREE.Color(preset.rock),deep=new THREE.Color(preset.dark);
  const thickness=.12+s.thickness*.0038;
  const angle=(phi:number)=>1.63-s.opening*.009+(.035+.105*rough)*(Math.sin(phi*3+seed*.013)+.45*Math.sin(phi*7+seed*.007));
  function point(phi:number,theta:number,depth:number,detail=true){
    const d=new THREE.Vector3(Math.sin(theta)*Math.cos(phi),Math.sin(theta)*Math.sin(phi),Math.cos(theta));
    const n=fractal(d.x*3,d.y*3,d.z*3,seed),macro=fractal(d.x*1.1,d.y*1.1,d.z*1.1,seed+13);
    const grit=fractal(d.x*19,d.y*19,d.z*19,seed+101)
    const outer=1.9*(1+macro*(.19+rough*.36)+n*(.055+rough*.19)+grit*(.009+.028*rough));
    const inner=outer*(1-thickness)+.04*fractal(d.x*7,d.y*7,d.z*7,seed+40);
    const r=mix(outer,inner,depth)+(detail?depth*.023*fractal(d.x*25,d.y*25,d.z*25,seed+25):0);
    return d.multiply(new THREE.Vector3(r*(1+s.elongation*.007),r*(1-s.elongation*.0017),r*.93));
  }
  const start=1.63-s.opening*.009
  const columns=software?108:288
  const edgeCount=Math.round(columns*Math.sin(start))
  const rows=Math.round(columns*(Math.PI-start)/(2*Math.PI))
  function stone(p:THREE.Vector3){
    const {x,y,z}=p
    const weather=fractal(2.4*x,2.4*y,2.4*z,seed+44)
    const strata=fractal(3*x,11*y+weather,3*z,seed+71)
    const vein=Math.abs(strata+.23*weather)
    const c=rockColor.clone().lerp(new THREE.Color('#a78a6b'),Math.max(0,weather)*.65)
    c.multiplyScalar(.84+.53*weather+.35*strata)
    c.lerp(new THREE.Color('#d7cdb6'),.36*Math.max(0,1-vein/.1))
    return {p,c}
  }
  const thetaAt=(phi:number,v:number)=>mix(angle(phi),Math.PI,v)
  const shell=curvedSurface(columns,rows,(u,v)=>{
    const phi=u*Math.PI*2
    return stone(point(phi,thetaAt(phi,v),0))
  },start)
  const cavity=curvedSurface(columns,rows,(u,v)=>{
    const phi=u*Math.PI*2,p=point(phi,thetaAt(phi,v),1)
    const n=noise(p.x*20,p.y*20,p.z*20,seed+15)
    return {p,c:deep.clone().lerp(new THREE.Color(preset.color),.18+n*.47)}
  },start,true)
  const rim=meshGrid(edgeCount,software?Math.max(24,s.layers*5):Math.max(52,s.layers*12),(u,v)=>{const phi=u*Math.PI*2,t=angle(phi),p=point(phi,t,v);const wave= Math.sin(phi*5+seed*.027)*.028*Math.sin(Math.PI*v)+Math.sin(phi*11+seed*.01)*.013; const band=Math.max(0,Math.min(.999,(v+wave)))*s.layers;const idx=Math.floor(band);let c=bandColors[Math.round(idx*(bandColors.length-1)/Math.max(1,s.layers-1))].clone();const fraction=band-idx;const thin=Math.min(fraction,1-fraction);if(thin<.09)c.lerp(new THREE.Color('#e0d9c7'),(.09-thin)*5);c.multiplyScalar(.84+.25*noise(p.x*38,p.y*38,p.z*38,seed));return{p,c}},true)
  const count=Math.round(100+s.density*12);
  const crystals: {matrix:THREE.Matrix4;color:THREE.Color}[]=[];
  const baseColor=new THREE.Color(preset.color), light=new THREE.Color(preset.light);
  // Stratified sampling distributes growth points over the inner cavity, with locally clustered sizes.
  const golden=Math.PI*(3-Math.sqrt(5)),obj=new THREE.Object3D();
  for(let i=0;i<count;i++){
    const phi=(i*golden+(rng()-.5)*.11)%(Math.PI*2);
    const u=Math.min(.998,(i+rng())/count),cos=mix(Math.cos(angle(phi)+.035),-1,u);
    const theta=Math.acos(cos), p=point(phi,theta,1);
    const dir=p.clone().negate().normalize();
    const tangent=new THREE.Vector3(-Math.sin(phi),Math.cos(phi),0);
    dir.addScaledVector(tangent,(rng()-.5)*.65).add(new THREE.Vector3(0,0,(rng()-.5)*.38)).normalize();
    const cluster=(fractal(p.x*2,p.y*2,p.z*2,seed+129)+1)/2;
    const crystalSize=.055+s.crystalSize*.0023;
    const radius=crystalSize*(.35+.8*Math.pow(rng(),1.7))*(.65+cluster*.65)*(s.mineral==='agate'?.65:1);
    const length=radius*preset.aspect*(.72+1.6*Math.pow(rng(),2.5))*(.65+cluster*.5);
    obj.position.copy(p).addScaledVector(dir,-.025);
    obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
    obj.rotateY(rng()*Math.PI*2);
    obj.scale.set(radius,length,radius*(.75+rng()*.4));
    obj.updateMatrix();
    const color=deep.clone().lerp(baseColor,.35+Math.pow(rng(),.65)*.65).lerp(light,rng()*.42);
    crystals.push({matrix:obj.matrix.clone(),color});
  }
  // The closed view shares the same exterior noise field.
  const closed=curvedSurface(columns,columns/2,(u,v)=>stone(point(u*2*Math.PI,v*Math.PI,0)),0)
  const strength = s.occlusion / 100
  shadeSurface(shell,strength)
  shadeSurface(closed,strength)
  shadeSurface(cavity,strength,true)
  shadeCrystals(crystals, strength)
  return {shell,cavity,rim,closed,crystals}
}
export function crystalGeometry(mineral:Mineral,occlusion=0){
  const sides=presets[mineral].shape,positions:number[]=[],colors:number[]=[];
  const add=(a:number[],b:number[],c:number[],ca:number,cb:number,cc:number)=>{positions.push(...a,...b,...c);colors.push(ca,ca,ca,cb,cb,cb,cc,cc,cc)}
  const ring=(i:number,y:number,r:number)=>{const a=i/sides*Math.PI*2;return [Math.cos(a)*r,y+(mineral==='calcite'?Math.sin(a)*.14:0),Math.sin(a)*r]}
  for(let i=0;i<sides;i++){const j=(i+1)%sides,a=ring(i,0,.92),b=ring(j,0,.92),c=ring(i,.72,1),d=ring(j,.72,1),e=ring(i,1,mineral==='calcite'?.52:mineral==='celestite'?.25:0),f=ring(j,1,mineral==='calcite'?.52:mineral==='celestite'?.25:0);add(a,c,b,.53,.9,.53);add(b,c,d,.53,.9,.9);add(c,e,d,.9,1,.9);if(mineral==='calcite'||mineral==='celestite'){add(d,e,f,.9,1,1);add(e,[0,1,0],f,1,1,1)}}
  // Crystal bases are enclosed by the substrate. Keep exposed tips bright.
  for(let i=0;i<positions.length;i+=3){
    const light=1-.78*(occlusion/100)*Math.pow(1-THREE.MathUtils.clamp(positions[i+1],0,1),2)
    for(let j=0;j<3;j++) colors[i+j]*=light
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g
}
