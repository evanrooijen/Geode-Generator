import {surface as curvedSurface} from './surface.ts'
import * as THREE from 'three'
import {shadeSurface, shadeCrystals} from './occlusion.ts'

export type Mineral = 'amethyst'|'quartz'|'citrine'|'celestite'|'calcite'|'agate'|'fluorite'|'pyrite'|'vanadinite'
export type Settings = { mineral: Mineral; seed: number; occlusion: number; density: number; crystalSize: number; layers: number; roughness: number; opening: number; elongation: number; thickness: number }
export const presets: Record<Mineral,{name:string; formula:string; description:string; color:string; dark:string; light:string; rock:string; bands:string[]; shape:number; aspect:number}> = {
  amethyst:{name:'Amethyst',formula:'SiO₂ · Quartz',description:'Violet quartz with pointed, lustrous hexagonal crystals and a pale agate rind.',color:'#a875ce',dark:'#432255',light:'#e5cbfa',rock:'#625b52',bands:['#645f55','#898579','#c0bdb0','#d3c4b8','#9c819d','#756478','#c8b3cc'],shape:6,aspect:2.2},
  quartz:{name:'Quartz',formula:'SiO₂ · Quartz',description:'Milky to clear, elongated prismatic crystals with silvery highlights.',color:'#d2dce0',dark:'#607378',light:'#f9ffff',rock:'#77736b',bands:['#6a655d','#a29d91','#c9c4b7','#e4dfd6','#a5b3b4','#d9e3de'],shape:6,aspect:2.7},
  citrine:{name:'Citrine',formula:'SiO₂ · Quartz',description:'Golden honey-colored quartz crystals against warm earthy bands.',color:'#d6a64d',dark:'#77451e',light:'#ffdf9a',rock:'#80694b',bands:['#79634c','#b59774','#d9c6a0','#ac7846','#edc58b','#bc8e52'],shape:6,aspect:2.0},
  celestite:{name:'Celestite',formula:'SrSO₄ · Sulfate',description:'Delicate sky-blue crystals with wide, angular orthorhombic faces.',color:'#8cb9d4',dark:'#375b7d',light:'#e3f5ff',rock:'#817f73',bands:['#7c7b73','#aaa69b','#d8d6ca','#bccfd4','#8ca8b7','#d6e5e9'],shape:4,aspect:1.55},
  calcite:{name:'Calcite',formula:'CaCO₃ · Carbonate',description:'Blush and ivory rhombohedral crystals with distinct angular faces.',color:'#d9a695',dark:'#885a55',light:'#ffded2',rock:'#87756d',bands:['#81736b','#b2998b','#e2c7b6','#c59183','#f0cbb6','#bc9082'],shape:4,aspect:1.2},
  agate:{name:'Agate',formula:'SiO₂ · Chalcedony',description:'Flowing blue-gray mineral bands surrounding a fine druzy quartz cavity.',color:'#81b0bd',dark:'#365965',light:'#d9f4f4',rock:'#5e6a66',bands:['#587273','#bcc7ba','#385769','#b7d2ca','#557d91','#d4e5e6','#709fab','#294a63'],shape:6,aspect:0.85},
  fluorite:{name:'Fluorite',formula:'CaF₂ · Halide',description:'Translucent mint-green cubes with pale edges on a violet-gray lining.',color:'#54c69b',dark:'#164941',light:'#c3ffe3',rock:'#565c58',bands:['#474841','#87877d','#c1bbb6','#897998','#575b70','#478879'],shape:4,aspect:1.55},
  pyrite:{name:'Pyrite',formula:'FeS₂ · Sulfide',description:'Brassy octahedra with metallic faces and fine striations against charcoal stone.',color:'#d2ae58',dark:'#685129',light:'#fff0af',rock:'#444641',bands:['#37362e','#625845','#998a67','#4e493e','#272927','#766441'],shape:4,aspect:2},
  vanadinite:{name:'Vanadinite',formula:'Pb₅(VO₄)₃Cl · Vanadate',description:'Short, flat-topped hexagonal crystals in vermilion and burnt orange on sandy stone.',color:'#de4221',dark:'#7c1d12',light:'#ff9863',rock:'#977257',bands:['#744633','#b07852','#dfc39e','#f3dfb9','#b77645','#9a3822'],shape:6,aspect:1.18}
}
export const defaults: Settings={mineral:'amethyst',seed:42819,occlusion:65,density:72,crystalSize:48,layers:7,roughness:38,opening:72,elongation:15,thickness:27}
export function random(seed:number){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296}}
function hash(x:number,y:number,z:number,seed:number){let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1442695041)+Math.imul(seed,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
const fade=(x:number)=>x*x*(3-2*x)
const mix=THREE.MathUtils.lerp
function noise(x:number,y:number,z:number,seed:number){const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z),u=fade(x-a),v=fade(y-b),w=fade(z-c);return mix(mix(mix(hash(a,b,c,seed),hash(a+1,b,c,seed),u),mix(hash(a,b+1,c,seed),hash(a+1,b+1,c,seed),u),v),mix(mix(hash(a,b,c+1,seed),hash(a+1,b,c+1,seed),u),mix(hash(a,b+1,c+1,seed),hash(a+1,b+1,c+1,seed),u),v),w)}
function fractal(x:number,y:number,z:number,seed:number){return (noise(x,y,z,seed)*.55+noise(x*2.35,y*2.35,z*2.35,seed+7)*.28+noise(x*5.2,y*5.2,z*5.2,seed+19)*.12+noise(x*12,y*12,z*12,seed+39)*.05)*2-1}
// Nearest two cells define a network of recessed joints. Limit jitter to
// keep the search local and avoid discontinuities at cell boundaries.
function joint(x:number,y:number,z:number,seed:number){
  const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z)
  let first=Infinity,second=Infinity
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)for(let k=c-1;k<=c+1;k++){
    const jitter=hash(i,j,k,seed)*4294967295
    const dx=x-i-.25-(jitter&255)/510
    const dy=y-j-.25-((jitter>>>8)&255)/510
    const dz=z-k-.25-((jitter>>>16)&255)/510
    const dist=dx*dx+dy*dy+dz*dz
    if(dist<first){second=first;first=dist}
    else if(dist<second)second=dist
  }
  return 1-THREE.MathUtils.smoothstep(Math.sqrt(second)-Math.sqrt(first),0,.115)
}

function weathering(d:THREE.Vector3,seed:number,rough:number){
  const {x,y,z}=d
  const warp=.1+.18*rough
  const u=x+warp*(noise(x*3,y*3,z*3,seed+81)-.5)
  const v=y+warp*(noise(x*3,y*3,z*3,seed+82)-.5)
  const w=z+warp*(noise(x*3,y*3,z*3,seed+83)-.5)
  const ridge=1-Math.abs(fractal(u*6,v*6,w*6,seed+211))
  const ledges=1-Math.abs(fractal(u*12,v*17,w*12,seed+212))
  const exposure=THREE.MathUtils.smoothstep(noise(x*4,y*4,z*4,seed+33),.24,.74)
  const crack=joint(u*3.7,v*3.7,w*3.7,seed+32)*exposure
  const relief=(ridge*ridge-.55)*.091+(ledges*ledges-.55)*.052-crack*.082
  return {offset:relief*(.15+.85*rough),crack,exposure}
}
type surface=(u:number,v:number)=>{p:THREE.Vector3;c:THREE.Color}
function meshGrid(nu:number,nv:number,fn:surface,reverse=false){const pos:number[]=[],colors:number[]=[],indices:number[]=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const {p,c}=fn(i/nu,j/nv);pos.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b)}for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;indices.push(...(reverse?[a,b,c,b,d,c]:[a,c,b,b,c,d]))}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();return g}
export function createGeode(s:Settings,software=false){
  const preset=presets[s.mineral],seed=s.seed|0,rng=random(seed),rough=s.roughness/100;
  const bandColors=preset.bands.map(c=>new THREE.Color(c));
  const rockColor=new THREE.Color(preset.rock),deep=new THREE.Color(preset.dark);
  const thickness=.12+s.thickness*.0038;
  const angle=(phi:number)=>1.63-s.opening*.009+(.035+.105*rough)*(Math.sin(phi*3+seed*.013)+.45*Math.sin(phi*7+seed*.007));
  function point(phi:number,theta:number,depth:number,finish?:THREE.Color){
    const d=new THREE.Vector3(Math.sin(theta)*Math.cos(phi),Math.sin(theta)*Math.sin(phi),Math.cos(theta));
    const n=fractal(d.x*3,d.y*3,d.z*3,seed),macro=fractal(d.x*1.1,d.y*1.1,d.z*1.1,seed+13);
    const grit=fractal(d.x*19,d.y*19,d.z*19,seed+101)
    const body=1.9*(1+macro*(.19+rough*.36)+n*(.055+rough*.19)+grit*(.009+.028*rough));
    // Erode the exterior only. Decouple the lining from surface cracks
    // and preserve a minimum wall even with maximum weathering.
    const outerBase=body-Math.max(0,-d.y*body-1.55)*.64
    let outer=outerBase
    if(depth<1){
      const {offset,crack,exposure}=weathering(d,seed,rough)
      outer+=Math.max(-outerBase*thickness*.42,offset)
      if(finish){
        finish.lerp(oxide,crack*.49+exposure*.09)
        finish.multiplyScalar(1-.48*crack)
      }
    }
    const inner=outerBase*(1-thickness)+.04*fractal(d.x*7,d.y*7,d.z*7,seed+40);
    const r=mix(outer,inner,depth)+depth*.023*fractal(d.x*25,d.y*25,d.z*25,seed+25);
    return d.multiply(new THREE.Vector3(r*(1+s.elongation*.007),r*(1-s.elongation*.0017),r*.93));
  }
  const start=1.63-s.opening*.009
  const columns=software?108:288
  const edgeCount=Math.round(columns*Math.sin(start))
  const rows=Math.round(columns*(Math.PI-start)/(2*Math.PI))
  const oxide=new THREE.Color('#a15c32')
  function stone(phi:number,theta:number){
    const c=rockColor.clone()
    const p=point(phi,theta,0,c)
    const {x,y,z}=p
    const weather=fractal(2.4*x,2.4*y,2.4*z,seed+44)
    const strata=fractal(3*x,11*y+weather,3*z,seed+71)
    const vein=Math.abs(strata+.23*weather)
    c.lerp(new THREE.Color('#a78a6b'),Math.max(0,weather)*.65)
    c.multiplyScalar(.84+.53*weather+.35*strata)
    c.lerp(new THREE.Color('#d7cdb6'),.36*Math.max(0,1-vein/.1))
    return {p,c}
  }
  const thetaAt=(phi:number,v:number)=>mix(angle(phi),Math.PI,v)
  const shell=curvedSurface(columns,rows,(u,v)=>{
    const phi=u*Math.PI*2
    return stone(phi,thetaAt(phi,v))
  },start)
  const cavity=curvedSurface(columns,rows,(u,v)=>{
    const phi=u*Math.PI*2,p=point(phi,thetaAt(phi,v),1)
    const n=noise(p.x*20,p.y*20,p.z*20,seed+15)
    return {p,c:deep.clone().lerp(new THREE.Color(preset.color),.18+n*.47)}
  },start,true)
  const rim=meshGrid(edgeCount,software?Math.max(24,s.layers*5):Math.max(52,s.layers*12),(u,v)=>{const phi=u*Math.PI*2,t=angle(phi),p=point(phi,t,v);const wave= Math.sin(phi*5+seed*.027)*.028*Math.sin(Math.PI*v)+Math.sin(phi*11+seed*.01)*.013; const band=Math.max(0,Math.min(.999,(v+wave)))*s.layers;const idx=Math.floor(band);let c=bandColors[Math.round(idx*(bandColors.length-1)/Math.max(1,s.layers-1))].clone();const fraction=band-idx;const thin=Math.min(fraction,1-fraction);if(thin<.09)c.lerp(new THREE.Color('#e0d9c7'),(.09-thin)*5);c.multiplyScalar(.84+.25*noise(p.x*38,p.y*38,p.z*38,seed));return{p,c}},true)
  const count=Math.round(100+s.density*12)
  const crystals: {matrix:THREE.Matrix4;color:THREE.Color;variant:number}[]=[]
  const baseColor=new THREE.Color(preset.color), light=new THREE.Color(preset.light)
  const golden=Math.PI*(3-Math.sqrt(5)),obj=new THREE.Object3D()
  const size=(.055+s.crystalSize*.0023)*(s.mineral==='agate'?.56:1)
  const up=new THREE.Vector3(0,1,0)
  const occupied:{center:THREE.Vector3;radius:number}[]=[]
  const families=Math.floor(count*.45)
  const satellites=Math.floor(count*.32)
  const roots:{phi:number;theta:number;radius:number;stretch:number}[]=[]
  // Older crystals occupy the cavity first. Later generations share their
  // growth sites or colonize gaps in the exposed substrate.
  for(let i=0;i<count;i++){
    const primary=i<families, micro=i>=families+satellites
    const parent=roots[(i-families)%families]
    const spin=rng()*Math.PI*2
    let phi:number, theta:number
    if(primary || micro){
      const j=primary?i:i-families-satellites
      phi=j*golden+spin*.03+(micro?1.2:0)
      const u=(j+rng())/(primary?families:count-families-satellites)
      theta=Math.acos(mix(Math.cos(angle(phi)+.055),-1,u))
    }else{
      const spread=parent.radius*.65
      phi=parent.phi+Math.cos(spin)*spread/Math.max(.15,Math.sin(parent.theta))
      theta=THREE.MathUtils.clamp(parent.theta+Math.sin(spin)*spread,angle(phi)+.04,Math.PI)
    }
    const p=point(phi,theta,1)
    const fertility=fractal(p.x*1.6,p.y*1.6,p.z*1.6,seed+129)
    const radius=primary?size*(.56+.58*rng()+.29*fertility):
      micro?size*(.15+.22*rng()):parent.radius*(.4+.32*rng())
    const stretch=.85+rng()*.52
    if(primary)roots.push({phi,theta,radius,stretch})
    const tangent=new THREE.Vector3(-Math.sin(phi),Math.cos(phi),0)
    const inward=p.clone().normalize().negate()
    const bitangent=new THREE.Vector3().crossVectors(inward,tangent)
    const tilt=primary?.26:micro?.16:.52
    const dir=inward.clone().addScaledVector(tangent,Math.cos(spin)*tilt)
      .addScaledVector(bitangent,Math.sin(spin)*tilt).normalize()
    let length=radius*preset.aspect*(primary?stretch:micro?1.1:parent.stretch*1.13)
    length=Math.min(length,p.length()*.72)
    const center=p.clone().addScaledVector(dir,length*.68)
    let room=1
    for(const other of occupied){
      const span=radius+other.radius
      const d2=center.distanceToSquared(other.center)
      if(d2<span*span)room=Math.min(room,Math.sqrt(d2)/span)
    }
    length*=.48+.52*room
    if(!micro)occupied.push({center:center.copy(p).addScaledVector(dir,length*.68),radius})
    obj.position.copy(p).addScaledVector(dir,-Math.min(.035,length*.23))
    obj.quaternion.setFromUnitVectors(up,dir)
    obj.rotateY(rng()*Math.PI*2)
    // Keep square cross sections on cubes and octahedra.
    const square=s.mineral==='fluorite'||s.mineral==='pyrite'
    obj.scale.set(radius,length,square?radius:radius*(s.mineral==='celestite'?.52+rng()*.24:.8+rng()*.35))
    obj.updateMatrix()
    const color=deep.clone().lerp(baseColor,.5+rng()*.48).lerp(light,rng()*(micro?.55:.25))
    const variant=rng()<.1+(1-room)*.32?2:rng()<.5?1:0
    crystals.push({matrix:obj.matrix.clone(),color,variant})
  }
  // The closed view shares the same exterior noise field.
  const closed=curvedSurface(columns,columns/2,(u,v)=>stone(u*2*Math.PI,v*Math.PI),0)
  const strength = s.occlusion / 100
  shadeSurface(shell,strength)
  shadeSurface(closed,strength)
  shadeSurface(cavity,strength,true)
  shadeCrystals(crystals, strength)
  return {shell,cavity,rim,closed,crystals}
}
export function crystalGeometry(mineral:Mineral,occlusion=0,variant=0){
  const sides=presets[mineral].shape,positions:number[]=[],colors:number[]=[]
  const calcite=mineral==='calcite', tabular=mineral==='celestite', broken=variant===2
  const cube=mineral==='fluorite', barrel=mineral==='vanadinite'
  const shoulder=cube?.96:barrel?.86:calcite?.83:tabular?.76:mineral==='agate'?.46:variant===1?.59:.71
  const cap=cube?(broken?.72:.94):barrel?(broken?.68:variant===1?.96:.84):broken?.83:calcite?.96:tabular?.63:0
  const ring=(i:number,y:number,r:number)=>{
    const a=2*Math.PI*(i%sides)/sides
    const x=Math.cos(a)*r,z=Math.sin(a)*r
    const slope=calcite?.18*x+.12*z:broken?.16*x-.07*z:0
    if(mineral==='pyrite')return [x,y,z]
    if(cube||barrel)return [x,y+y*slope,z]
    return [x+(calcite?.34:.08)*y,y+y*slope,z+(variant===1?-.13:.04)*y]
  }
  function face(a:number[],b:number[],c:number[]){
    for(const v of [a,b,c]){
      positions.push(...v)
      const y=THREE.MathUtils.clamp(v[1],0,1)
      const value=(.58+.42*y)*(1-.78*(occlusion/100)*(1-y)**2)
      colors.push(value,value,value)
    }
  }
  for(let i=0;i<sides;i++){
    if(mineral==='pyrite'){
      const waist=variant===1?.44:.5
      const a=ring(i,waist,1),b=ring(i+1,waist,1)
      face(a,b,[0,0,0])
      if(broken){
        const c=ring(i,.86,.27),d=ring(i+1,.86,.27)
        face(a,c,b);face(b,c,d);face(c,[0,.86,0],d)
      }else face(a,[0,1,0],b)
      continue
    }
    const base=cube||barrel?1:.91
    const a=ring(i,0,base), b=ring(i+1,0,base)
    const c=ring(i,shoulder,1), d=ring(i+1,shoulder,1)
    const e=ring(i,1,cap), f=ring(i+1,1,cap)
    face(a,c,b);face(b,c,d);face(a,b,[0,0,0])
    face(c,e,d)
    if(cap){face(d,e,f);face(e,ring(0,1,0),f)}
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

export function crystalBatches(data:ReturnType<typeof createGeode>,settings:Settings,material:THREE.Material){
  return [0,1,2].map(variant=>{
    const group=data.crystals.filter(c=>c.variant===variant)
    const mesh=new THREE.InstancedMesh(crystalGeometry(settings.mineral,settings.occlusion,variant),material,group.length)
    group.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
    mesh.castShadow=mesh.receiveShadow=true
    return mesh
  })
}
