import {crystalMaterial,portableCrystal} from './crystal'
import {WebGPURenderer, PMREMGenerator} from 'three/webgpu'
import {createStone} from './stone'
import React,{useEffect,useLayoutEffect,useMemo,useRef,useState,Suspense} from 'react'
import {createRoot} from 'react-dom/client'
import {Progress,ProgressLabel,ProgressTrack,ProgressIndicator} from '@ui-sdk/react/progress'
import {Canvas,useThree,addAfterEffect} from '@react-three/fiber'
import {OrbitControls} from '@react-three/drei'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import * as THREE from 'three'
import {Gem,Shuffle,RotateCcw,Download,Camera,Move3D,Maximize2,Minimize2,ChevronDown,Sun,Box,Settings2,Copy,Check,Layers3,Info,Orbit} from 'lucide-react'
import {createGeode,crystalBatches,defaults,presets,type Settings,type Mineral} from './geode'
import {Button} from '@ui-sdk/react/button'
import {Slider,SliderControl,SliderTrack,SliderIndicator,SliderThumb} from '@ui-sdk/react/slider'
import {SegmentedControl,SegmentedControlItem} from '@ui-sdk/react/segmented-control'
import './styles.css'
import {floorHeight,orientation,minElevation,maxElevation} from './ground'
import {SoftwareView} from './software'
const canWebGL=()=>{try{return !!document.createElement('canvas').getContext('webgl2')}catch{return false}}
class RendererBoundary extends React.Component<{fallback:React.ReactNode;children:React.ReactNode},{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return {failed:true}};render(){return this.state.failed?this.props.fallback:this.props.children}}
type View='open'|'closed'|'shell'
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v))
function StudioEnvironment(){
 const {gl,scene}=useThree()
 useEffect(()=>{
  const pmrem=new PMREMGenerator(gl as unknown as WebGPURenderer)
  const room=new RoomEnvironment()
  const texture=pmrem.fromScene(room,.05)
  scene.environment=texture.texture
  scene.environmentIntensity=.8
  room.dispose()
  pmrem.dispose()
  return()=>{scene.environment=null;texture.dispose()}
 },[gl,scene])
 return null
}
function RockMaterial({wire}:{wire:boolean}){
 const material=useMemo(createStone,[])
 useEffect(()=>()=>material.dispose(),[material])
 return <primitive object={material} attach="material" wireframe={wire}/>
}
function GroundShadow({floor}:{floor:number}){
 const map=useMemo(()=>{
  const data=new Uint8Array(128*128*4)
  for(let i=0;i<128*128;i++){
   const r2=((i%128-63.5)**2+(Math.floor(i/128)-63.5)**2)/4096
   data[i*4+3]=Math.round(160*Math.max(0,1-r2)**4)
  }
  const texture=new THREE.DataTexture(data,128,128)
  texture.magFilter=THREE.LinearFilter
  texture.needsUpdate=true
  return texture
 },[])
 useEffect(()=>()=>map.dispose(),[map])
 return <mesh position={[0,floor+.003,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[4.8,4.8]}/><meshBasicMaterial transparent depthWrite={false} map={map}/></mesh>
}
function CaptureFrame({capture}:{capture:React.RefObject<(()=>void)|null>}){
 const {gl,scene,camera}=useThree()
 useEffect(()=>{
  capture.current=()=>{gl.render(scene,camera)}
  return()=>{capture.current=null}
 },[gl,scene,camera,capture])
 return null
}
function Specimen({settings,view,wire,groupRef}:{settings:Settings;view:View;wire:boolean;groupRef:React.RefObject<THREE.Group|null>}){

 const data=useMemo(()=>createGeode(settings),[settings])
 const material=useMemo(()=>crystalMaterial(settings.mineral,wire),[settings.mineral,wire])
 const batches=useMemo(()=>crystalBatches(data,settings,material),[data,settings,material])
 useEffect(()=>()=>material.dispose(),[material])
 useEffect(()=>()=>batches.forEach(m=>{m.geometry.dispose();m.dispose()}),[batches])
 useEffect(()=>()=>{data.shell.dispose();data.cavity.dispose();data.rim.dispose();data.closed.dispose()},[data])

 const floor=useMemo(()=>.22+floorHeight(view==='closed'?data.closed:data.shell),[data,view])
 return <>
 <mesh rotation={[-Math.PI/2,0,0]} position={[0,floor,0]} receiveShadow>
  <planeGeometry args={[80,80]}/>
  <meshStandardMaterial color="#30372f" roughness={.96}/>
 </mesh>
 <GroundShadow floor={floor}/>
 <group ref={groupRef} rotation={orientation} position={[0,.22,0]}>
 {view==='closed'?<mesh geometry={data.closed} castShadow receiveShadow><RockMaterial wire={wire}/></mesh>:<>
  <mesh geometry={data.shell} castShadow receiveShadow><RockMaterial wire={wire}/></mesh>
  <mesh geometry={data.cavity} receiveShadow><meshStandardMaterial vertexColors roughness={.88} wireframe={wire}/></mesh>
  <mesh geometry={data.rim} castShadow receiveShadow><meshPhysicalMaterial vertexColors roughness={.31} clearcoat={.45} clearcoatRoughness={.25} wireframe={wire} side={THREE.DoubleSide}/></mesh>
  {view==='open'&&batches.map(m=><primitive key={m.uuid} object={m}/>)}
 </>}
 </group></>
}
function Scene({settings,view,wire,spin,lighting,reset,groupRef,canvasRef}:{settings:Settings;view:View;wire:boolean;spin:boolean;lighting:string;reset:number;groupRef:React.RefObject<THREE.Group|null>;canvasRef:React.RefObject<HTMLCanvasElement|null>}){
 const controls=useRef<React.ComponentRef<typeof OrbitControls>>(null);
 const {gl,camera,size}=useThree();
 useLayoutEffect(()=>{if(camera instanceof THREE.PerspectiveCamera){camera.fov=2*Math.atan(Math.tan(Math.PI*48/360)*Math.max(1,1.08*size.height/size.width))*180/Math.PI;camera.updateProjectionMatrix()}},[camera,size])
 useEffect(()=>{canvasRef.current=gl.domElement},[gl,canvasRef])
 useEffect(()=>{camera.position.set(1.05,.78,6.8);controls.current?.target.set(0,.1,0);controls.current?.update()},[reset,camera])
 return <>
 <StudioEnvironment/>
 <ambientLight intensity={lighting==='soft'?.65:.25}/>
 <directionalLight position={[-3,5,5]} intensity={lighting==='dramatic'?4.1:2.8} color={lighting==='warm'?'#ffdab6':'#fff6ef'} castShadow shadow-mapSize={[1024,1024]} shadow-bias={-.0002}/>
 <directionalLight position={[4,1,3]} intensity={lighting==='dramatic'?.55:1.55} color="#b9d6ff"/>
 <pointLight position={[0,-1,4]} intensity={3} color="#f0dcff" decay={2}/>
 <directionalLight position={[0,4,-4]} intensity={2.2} color="#fff4dd"/>
 <Specimen settings={settings} view={view} wire={wire} groupRef={groupRef}/>
 <OrbitControls minPolarAngle={Math.PI/2-maxElevation} maxPolarAngle={Math.PI/2-minElevation} ref={controls} enableDamping dampingFactor={.09} autoRotate={spin} autoRotateSpeed={.65} minDistance={3.4} maxDistance={13} enablePan={false} target={[0,.1,0]}/>
 </>
}
function Range({label,value,min=0,max=100,unit='%',onChange}:{label:string;value:number;min?:number;max?:number;unit?:string;onChange:(n:number)=>void}){return <div className="range"><span>{label}<output>{value}{unit}</output></span><Slider<number> aria-label={label} min={min} max={max} value={value} onValueChange={onChange}><SliderControl className="sdk-slider-control"><SliderTrack className="sdk-slider-track"><SliderIndicator className="sdk-slider-indicator"/><SliderThumb aria-label={label} className="sdk-slider-thumb"/></SliderTrack></SliderControl></Slider></div>}
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function initial(){try{const raw=localStorage.getItem('geode-studio-v1');if(raw){const p=JSON.parse(raw);if(presets[p.mineral as Mineral]&&Number.isFinite(p.seed)){const next={...defaults,...p};for(const k of ['occlusion','density','crystalSize','roughness','opening','thickness','elongation'] as const) next[k]=clamp(Number(next[k])||0,0,100);next.layers=clamp(Number(next.layers)||7,1,12);return next as Settings}}}catch{}return defaults}
function MineralSample({id}:{id:Mineral}){
 const ref=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  const ctx=ref.current?.getContext('2d')
  if(!ctx)return
  ctx.clearRect(0,0,180,112)
  const {color,dark,light,aspect}=presets[id]
  let seed=Object.keys(presets).indexOf(id)+32
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function facet(fill:string,...points:number[]){
   ctx!.fillStyle=fill;ctx!.beginPath();ctx!.moveTo(points[0],points[1])
   for(let i=2;i<points.length;i+=2)ctx!.lineTo(points[i],points[i+1])
   ctx!.closePath();ctx!.fill()
  }
  for(let i=0;i<48;i++){
   const x=24+rand()*132,y=69+i*.77
   const h=(24+rand()*59)*(1-.55*Math.abs(x-90)/68)*(1-i/70)
   const w=h/(aspect+1.5),t=-h*(id==='calcite'?.86:.64)
   ctx.save();ctx.translate(x,y);ctx.rotate((x-90)*.007+(rand()-.5)*.8)
   ctx.globalAlpha=.72+rand()*.28
   if(id==='pyrite'){
    facet(dark,-w,t,0,-h,w,t,0,0)
    facet(light,-w,t,0,-h,w*.2,t*.69)
    facet(color,0,-h,w,t,w*.2,t*.69)
    facet(color,-w,t,w*.2,t*.69,0,0)
    ctx.restore()
    continue
   }
   if(id==='fluorite'||id==='vanadinite'){
    const top=-h*.82
    facet(dark,-w,top,w,top,w,0,0,h*.09,-w,0)
    facet(color,-w,top,0,-h*.67,0,h*.09,-w,0)
    if(id==='fluorite')facet(light,-w,top,0,-h,w,top,0,-h*.67)
    else facet(light,-w,top,-w*.5,-h,w*.5,-h,w,top,w*.5,-h*.67,-w*.5,-h*.67)
    ctx.restore()
    continue
   }
   facet(dark,-w,0,-w,t,0,-h,w,t,w,0)
   facet(color,-w,0,-w,t,w*.2,t*.83,0,0)
   facet(light,-w,t,0,-h,w*.2,t*.83)
   facet(i%3?color:light,0,-h,w,t,w*.2,t*.83)
   facet(light,-w,t,-w*.84,t,-w,0)
   ctx.restore()
  }
 },[id])
 return <canvas aria-hidden="true" ref={ref} width={180} height={112}/>
}
// Mount only when the new scene has committed. R3F runs this callback
// after submitting the frame, including when the rock is closed.
function FrameReady({onReady}:{onReady:()=>void}){
 useLayoutEffect(()=>{
  const stop=addAfterEffect(()=>{stop();onReady()})
  return ()=>{stop()}
 },[onReady])
 return null
}

function App(){
 const [panel,setPanel]=useState('Crystals')
 useEffect(()=>{const exit=(e:KeyboardEvent)=>{if(e.key==='Escape')setExpanded(false)};window.addEventListener('keydown',exit);return()=>window.removeEventListener('keydown',exit)},[])
 const [settings,setSettings]=useState<Settings>(initial),[view,setView]=useState<View>('open'),[wire,setWire]=useState(false),[spin,setSpin]=useState(false),[lighting,setLighting]=useState('studio'),[reset,setReset]=useState(0),[expanded,setExpanded]=useState(false),[exporting,setExporting]=useState(false),[copied,setCopied]=useState(false),[notice,setNotice]=useState(''),[seedText,setSeedText]=useState(String(settings.seed));
 const groupRef=useRef<THREE.Group>(null),canvasRef=useRef<HTMLCanvasElement>(null),viewerRef=useRef<HTMLDivElement>(null)
 const [mode,setMode]=useState<'WebGPU'|'WebGL'|'software'|null>(null)
 useEffect(()=>{
  let active=true
  async function selectRenderer(){
   try{
    if(window.isSecureContext && await navigator.gpu?.requestAdapter()){
     if(active)setMode('WebGPU')
     return
    }
   }catch{/* Adapter requests may be denied by browser policy. */}
   if(active)setMode(canWebGL()?'WebGL':'software')
  }
  void selectRenderer()
  return()=>{active=false}
 },[])
 const [backend,setBackend]=useState('')
 const capture=useRef<(()=>void)|null>(null)
 const initRenderer=(forceWebGL:boolean)=>async({canvas}:{canvas:EventTarget})=>{
  const renderer=new WebGPURenderer({canvas:canvas as HTMLCanvasElement,antialias:true,alpha:true,forceWebGL})
  await renderer.init()
  renderer.onDeviceLost=info=>{
   if(info.reason==='destroyed')return
   setBackend('')
   setMode(!forceWebGL && canWebGL()?'WebGL':'software')
  }
  renderer.toneMapping=THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.1
  return renderer
 }
 const [pending,setPending]=useState<Mineral|null>(null)
 const selected=pending??settings.mineral
 const busy=pending!==null
 useEffect(()=>{
  if(!pending || pending===settings.mineral)return
  // Let the browser paint the overlay before synchronous mesh generation.
  let frame=requestAnimationFrame(()=>{
   frame=requestAnimationFrame(()=>setSettings(previous=>({...previous,mineral:pending})))
  })
  return()=>cancelAnimationFrame(frame)
 },[pending,settings.mineral])
 const onReady=React.useCallback(()=>{
  setPending(target=>target===settings.mineral?null:target)
 },[settings.mineral])
 const fallback=<SoftwareView {...{onReady,settings,view,wire,spin,lighting,reset,groupRef,canvasRef}}/>;
 const mineral=presets[settings.mineral],count=Math.round(100+settings.density*12);
 const change=<K extends keyof Settings>(key:K,value:Settings[K])=>setSettings(s=>({...s,[key]:value}));
 useEffect(()=>{localStorage.setItem('geode-studio-v1',JSON.stringify(settings));setSeedText(String(settings.seed))},[settings])
 useEffect(()=>{if(notice){const id=setTimeout(()=>setNotice(''),3200);return()=>clearTimeout(id)}},[notice])
 const generate=()=>change('seed',Math.floor(Math.random()*999999999));
 const setSeed=()=>{const n=Number(seedText);if(Number.isFinite(n))change('seed',Math.floor(clamp(n,0,2147483647)));else setSeedText(String(settings.seed))}
 const saveImage=()=>{capture.current?.();canvasRef.current?.toBlob(b=>{if(b){download(b,`geode-${settings.mineral}-${settings.seed}.png`);setNotice('Image saved')}},'image/png')}
 const saveModel=async()=>{if(!groupRef.current)return;setExporting(true);try{const specimen=groupRef.current.clone()
 const rock=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95})
 const crystal=new THREE.MeshPhysicalMaterial(portableCrystal(settings.mineral))
 specimen.traverse(obj=>{if(obj instanceof THREE.Mesh && obj.material.isNodeMaterial)obj.material=obj instanceof THREE.InstancedMesh?crystal:rock})
 const result=await new GLTFExporter().parseAsync(specimen,{binary:true});download(new Blob([result as ArrayBuffer],{type:'model/gltf-binary'}),`geode-${settings.seed}.glb`);setNotice('3D model exported')}catch{setNotice('Unable to export model')}finally{setExporting(false)}}
 const copySeed=async()=>{try{await navigator.clipboard.writeText(String(settings.seed));setCopied(true);setTimeout(()=>setCopied(false),1500)}catch{setNotice('Select the seed field to copy it')}}
 const renderCanvas=(gpu:boolean)=><Canvas key={gpu?"gpu":"gl"} onCreated={({gl})=>setBackend("isWebGPUBackend" in (gl as unknown as WebGPURenderer).backend?"WebGPU":"WebGL")} shadows dpr={[1,1.65]} camera={{position:[1.05,.78,6.8],fov:48,near:.1,far:60}} gl={initRenderer(!gpu)} fallback={<div className="fallback">Your browser does not support WebGL. Try opening Geode Studio in a WebGL-enabled browser.</div>}><Suspense fallback={null}><CaptureFrame capture={capture}/><Scene settings={settings} view={view} wire={wire} spin={spin} lighting={lighting} reset={reset} groupRef={groupRef} canvasRef={canvasRef}/>{pending===settings.mineral&&<FrameReady onReady={onReady}/>}</Suspense></Canvas>
 const legacy=mode==='WebGL'||mode==='WebGPU'?<RendererBoundary fallback={fallback}>{renderCanvas(false)}</RendererBoundary>:fallback
 return <main className="app">
 <header className="shrink-0"><div className="brand min-w-0"><div className="brand-icon"><Gem size={24} strokeWidth={1.7}/></div><div><h1>Geode <span>Studio</span></h1></div></div><div className="header-actions shrink-0"><Button className="secondary desktop" disabled={busy} onClick={saveImage}><Camera size={17}/> Capture</Button><Button className="secondary" aria-label="Export GLB" title="Export GLB" disabled={busy||exporting} onClick={saveModel}><Download size={17}/> {exporting?'Exporting…':'Export GLB'}</Button><Button className="primary" onClick={generate}><Shuffle size={17}/> <span>Generate</span></Button></div></header>
 <div className="workspace">
 <aside className="sidebar">
 <div className="side-heading"><Settings2 size={18}/><h2>Generator</h2><Button className="icon-btn reset" title="Reset parameters" onClick={()=>{setPending(null);setSettings({...defaults});setView('open');setWire(false);setSpin(false);setLighting('studio');setReset(v=>v+1)}}><RotateCcw size={15}/> Reset</Button></div>
 <section className="controls-section"><div className="section-title">Mineral type</div><div className="presets">{(Object.keys(presets) as Mineral[]).map(id=><Button key={id} onClick={()=>setPending(id===settings.mineral?null:id)} className={'preset '+(selected===id?'active':'')} aria-pressed={selected===id}><MineralSample id={id}/><span>{presets[id].name}</span>{selected===id&&<Check size={13} className="preset-check"/>}</Button>)}</div></section>
 <section className="controls-section seed-section min-w-0"><div className="section-title">Generation seed</div><div className="seed-row"><input aria-label="Generation seed" type="number" min={0} max={2147483647} value={seedText} onChange={e=>setSeedText(e.target.value)} onBlur={setSeed} onKeyDown={e=>{if(e.key==='Enter'){setSeed();e.currentTarget.blur()}}}/><Button title="Copy seed" aria-label="Copy seed" className="icon-btn" onClick={copySeed}>{copied?<Check size={17}/>:<Copy size={17}/>}</Button><Button title="Randomize seed" aria-label="Randomize seed" className="icon-btn" onClick={generate}><Shuffle size={17}/></Button></div></section>
 <SegmentedControl className="panel-tabs" aria-label="Generator settings" value={panel} onValueChange={v=>v&&setPanel(v)}>{['Crystals','Rock','Lighting'].map((name,i)=><SegmentedControlItem key={name} value={name} className={panel===name?'selected':''}>{[<Gem size={15}/>,<Layers3 size={15}/>,<Sun size={15}/>][i]}{name}</SegmentedControlItem>)}</SegmentedControl>
{panel==='Crystals'&&<section className="controls-section parameters"><Range label="Density" value={settings.density} min={5} onChange={v=>change('density',v)}/><Range label="Crystal size" value={settings.crystalSize} min={5} onChange={v=>change('crystalSize',v)}/></section>}
{panel==='Rock'&&<section className="controls-section parameters"><Range label="Mineral bands" value={settings.layers} min={1} max={12} unit="" onChange={v=>change('layers',v)}/><Range label="Surface roughness" value={settings.roughness} onChange={v=>change('roughness',v)}/><Range label="Cavity opening" value={settings.opening} min={10} onChange={v=>change('opening',v)}/><Range label="Shell thickness" value={settings.thickness} min={5} max={65} onChange={v=>change('thickness',v)}/><Range label="Elongation" value={settings.elongation} onChange={v=>change('elongation',v)}/></section>}
{panel==='Lighting'&&<section className="controls-section parameters"><Range label="Ambient occlusion" value={settings.occlusion} onChange={v=>change('occlusion',v)}/></section>}
 </aside>
 <section ref={viewerRef} className={'viewer '+(expanded?'expanded':'')}>
 <div className="absolute inset-0 isolate" inert={busy} aria-busy={busy}>
 <div className="viewer-top"><div className="specimen-title min-w-0"><h2>{mineral.name} Geode</h2><p>{mineral.formula}{backend?' · '+backend:''}</p></div><SegmentedControl<View> className="view-tabs shrink-0" aria-label="Specimen view" value={view} onValueChange={v=>{if(v)setView(v)}}>{(['open','closed','shell'] as View[]).map(v=><SegmentedControlItem key={v} value={v} className={view===v?'selected':''}>{v==='open'?'Open':v==='closed'?'Closed':'Shell'}</SegmentedControlItem>)}</SegmentedControl></div>
 <div className="canvas-wrap">{mode===null?null:mode==="WebGPU"?<RendererBoundary fallback={legacy}>{renderCanvas(true)}</RendererBoundary>:legacy}</div>
 <div className="viewer-tools"><Button title="Reset camera" aria-label="Reset camera" onClick={()=>setReset(x=>x+1)}><RotateCcw size={19}/></Button><Button title="Auto rotate" aria-label="Auto rotate" aria-pressed={spin} className={spin?'on':''} onClick={()=>setSpin(v=>!v)}><Orbit size={20}/></Button><Button title="Wireframe" aria-label="Wireframe" aria-pressed={wire} className={wire?'on':''} onClick={()=>setWire(v=>!v)}><Box size={19}/></Button><Button title="Capture image" aria-label="Capture image" disabled={busy} onClick={saveImage}><Camera size={19}/></Button><Button title={expanded?'Exit expanded view':'Expand viewer'} aria-label={expanded?'Exit expanded view':'Expand viewer'} onClick={()=>setExpanded(v=>!v)}>{expanded?<Minimize2 size={19}/>:<Maximize2 size={19}/>}</Button></div>
 <div className="viewer-bottom"><div className="orbit-tip"><Move3D size={16}/> <span>Drag to orbit · Scroll to zoom</span></div><label className="lighting"><Sun size={16}/><select aria-label="Lighting" value={lighting} onChange={e=>setLighting(e.target.value)}><option value="studio">Studio light</option><option value="soft">Soft light</option><option value="dramatic">Dramatic light</option><option value="warm">Warm light</option></select><ChevronDown size={13}/></label></div>
 {notice&&<div role="status" className="toast"><Check size={16}/>{notice}</div>}
 </div>
 {pending&&<div className="viewer-loading" role="status">
  <Progress value={null} className="mineral-loader" style={{'--mineral':presets[pending].light} as React.CSSProperties}>
   <ProgressLabel className="flex items-center justify-center gap-2"><Gem size={17} aria-hidden="true"/>Loading {presets[pending].name}…</ProgressLabel>
   <ProgressTrack className="mt-3 block h-1 overflow-hidden rounded-full bg-white/15">
    <ProgressIndicator className="loading-fill block h-full rounded-full"/>
   </ProgressTrack>
  </Progress>
 </div>}
 </section>
 <section className="details"><p>{mineral.description}</p><div className="metrics"><span><strong>{view==='open'?count.toLocaleString():0}</strong> crystals</span><span><strong>{view==='closed'?0:settings.layers}</strong> bands</span></div></section>
 </div>
 </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
