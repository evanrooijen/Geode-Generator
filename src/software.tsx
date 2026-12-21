import {useEffect,useMemo,useRef,useState} from 'react'
import * as THREE from 'three'
import {floorHeight,orientation,minElevation,maxElevation} from './ground'
import {createGeode,crystalGeometry,type Settings} from './geode'

type Props={settings:Settings;view:'open'|'closed'|'shell';wire:boolean;spin:boolean;lighting:string;reset:number;canvasRef:React.RefObject<HTMLCanvasElement|null>;groupRef:React.RefObject<THREE.Group|null>}
export function SoftwareView({settings,view,wire,spin,lighting,reset,canvasRef,groupRef}:Props){
 const ref=useRef<HTMLCanvasElement>(null),drag=useRef<{x:number;y:number}|null>(null)
 const [angle,setAngle]=useState([.17,.08]),[zoom,setZoom]=useState(1);
 const data=useMemo(()=>createGeode(settings,true),[settings]),crystal=useMemo(()=>crystalGeometry(settings.mineral,settings.occlusion),[settings.mineral,settings.occlusion])
 useEffect(()=>{setAngle([.17,.08]);setZoom(1)},[reset])
 useEffect(()=>{if(!spin)return;const id=setInterval(()=>setAngle(a=>[a[0],a[1]+.018]),100);return()=>clearInterval(id)},[spin])
 useEffect(()=>{if(ref.current)canvasRef.current=ref.current},[canvasRef])
 const floor=useMemo(()=>floorHeight(view==='closed'?data.closed:data.shell),[view,data])
 const group=useMemo(()=>{const g=new THREE.Group(),rockMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}),crystalMaterial=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.22,clearcoat:1});
  if(view==='closed')g.add(new THREE.Mesh(data.closed,rockMaterial));else{for(const geo of [data.shell,data.cavity,data.rim])g.add(new THREE.Mesh(geo,rockMaterial));if(view==='open'){const inst=new THREE.InstancedMesh(crystal,crystalMaterial,data.crystals.length);data.crystals.forEach((c,i)=>{inst.setMatrixAt(i,c.matrix);inst.setColorAt(i,c.color)});g.add(inst)}}return g
 },[data,crystal,view])
 useEffect(()=>{groupRef.current=group;return()=>{if(groupRef.current===group)groupRef.current=null}},[group,groupRef])
 useEffect(()=>{
  const canvas=ref.current;if(!canvas)return;const ctx=canvas.getContext('2d');if(!ctx)return;
  const draw=()=>{
   const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const dpi=Math.min(devicePixelRatio,1.4);canvas.width=w*dpi;canvas.height=h*dpi;ctx.setTransform(dpi,0,0,dpi,0,0);ctx.clearRect(0,0,w,h)
   const transform=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(angle[0],angle[1],0)).multiply(new THREE.Matrix4().makeRotationFromEuler(orientation)),scale=Math.min(w,h)*.169*zoom;
   // Project the same horizontal plane and its contact shadow into camera space.
   const elevation=angle[0], horizon=h/2-6.9*scale*Math.tan(elevation)
   const start=Math.max(0,horizon)
   const gradient=ctx.createLinearGradient(0,start,0,h)
   gradient.addColorStop(0,'#1c211d');gradient.addColorStop(1,'#41483f')
   ctx.fillStyle=gradient;ctx.fillRect(0,start,w,h-start)
   const d=6.9/(6.9-floor*Math.sin(elevation))
   const center=h/2-floor*Math.cos(elevation)*scale*d
   ctx.save();ctx.translate(w/2,center);ctx.scale(scale*d,scale*d*(Math.sin(elevation)-floor/6.9)*d)
   const shadow=ctx.createRadialGradient(0,0,0,0,0,2.1)
   shadow.addColorStop(0,'#050705ee');shadow.addColorStop(.45,'#080a08a0');shadow.addColorStop(1,'#080a0800')
   ctx.fillStyle=shadow;ctx.fillRect(-2.1,-2.1,4.2,4.2);ctx.restore()
   type Face={a:number[];b:number[];c:number[];z:number;fill:string};const faces:Face[]=[];
   const light=new THREE.Vector3(-.5,.85,1).normalize(),p0=new THREE.Vector3(),p1=new THREE.Vector3(),p2=new THREE.Vector3(),n=new THREE.Vector3(),q=new THREE.Vector3(),col=new THREE.Color();
   const add=(geo:THREE.BufferGeometry,matrix:THREE.Matrix4,tint?:THREE.Color,gem=false)=>{
    const pos=geo.attributes.position,colors=geo.attributes.color,ix=geo.index,combined=new THREE.Matrix4().multiplyMatrices(transform,matrix),length=ix?ix.count:pos.count;
    const project=(v:THREE.Vector3)=>{const d=6.9/(6.9-v.z);return [w/2+v.x*scale*d,h/2-v.y*scale*d]};
    for(let i=0;i<length;i+=3){const a=ix?ix.getX(i):i,b=ix?ix.getX(i+1):i+1,c=ix?ix.getX(i+2):i+2;p0.fromBufferAttribute(pos,a).applyMatrix4(combined);p1.fromBufferAttribute(pos,b).applyMatrix4(combined);p2.fromBufferAttribute(pos,c).applyMatrix4(combined);n.subVectors(p1,p0).cross(q.subVectors(p2,p0)).normalize();if(n.z<-.09)continue;const lum=Math.max(0,n.dot(light)),ambient=lighting==='dramatic'?.29:.48,brightness=ambient+lum*(gem?.85:.68);
     col.setRGB((colors.getX(a)+colors.getX(b)+colors.getX(c))/3,(colors.getY(a)+colors.getY(b)+colors.getY(c))/3,(colors.getZ(a)+colors.getZ(b)+colors.getZ(c))/3);if(tint)col.multiply(tint);col.multiplyScalar(brightness);if(gem){const spec=Math.pow(Math.max(0,n.z*.76+n.y*.5-n.x*.25),12);col.lerp(new THREE.Color('#fff5ed'),spec*.48)}faces.push({a:project(p0),b:project(p1),c:project(p2),z:(p0.z+p1.z+p2.z)/3,fill:'#'+col.getHexString()});
    }
   };
   const identity=new THREE.Matrix4();if(view==='closed')add(data.closed,identity);else{add(data.shell,identity);add(data.cavity,identity);add(data.rim,identity);if(view==='open')for(const c of data.crystals)add(crystal,c.matrix,c.color,true)}
   faces.sort((a,b)=>a.z-b.z);ctx.lineJoin='round';for(const f of faces){ctx.beginPath();ctx.moveTo(f.a[0],f.a[1]);ctx.lineTo(f.b[0],f.b[1]);ctx.lineTo(f.c[0],f.c[1]);ctx.closePath();ctx.fillStyle=f.fill;ctx.strokeStyle=wire?'#a4b39b':f.fill;ctx.lineWidth=wire?.6:.65;if(!wire)ctx.fill();ctx.stroke()}
  };
  const id=requestAnimationFrame(draw),observer=new ResizeObserver(draw);observer.observe(canvas);return()=>{cancelAnimationFrame(id);observer.disconnect()}
 },[data,crystal,angle,zoom,view,wire,lighting,floor])
 return <><canvas ref={ref} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" aria-label="Interactive software-rendered geode" onPointerDown={e=>{drag.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{const d=drag.current;if(!d)return;setAngle(a=>[THREE.MathUtils.clamp(a[0]+(e.clientY-d.y)*.008,minElevation,maxElevation),a[1]+(e.clientX-d.x)*.008]);drag.current={x:e.clientX,y:e.clientY}}} onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}} onWheel={e=>setZoom(v=>THREE.MathUtils.clamp(v-e.deltaY*.001,0.65,2.1))}/><span className="software-label">Software 3D preview</span></>
}
