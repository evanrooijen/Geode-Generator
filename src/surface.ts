import {BufferGeometry, Float32BufferAttribute, Vector3, Color} from 'three'

type Sample = (u:number,v:number)=>{p:Vector3,c:Color}

// Join adjacent latitude rings by advancing the next angular endpoint.
// Each pole is a single shared vertex with six incident triangles.
export function surface(columns:number, rows:number, sample:Sample, start:number, inside=false){
  const pos:number[]=[], colors:number[]=[], indices:number[]=[]
  let prev=0, previousCount=0
  for(let j=0;j<=rows;j++){
    const v=j/rows, theta=start+(Math.PI-start)*v
    const count=j===rows || (j===0 && start===0) ? 1 :
      Math.max(6,Math.round(columns*Math.sin(theta)))
    const offset=pos.length/3
    for(let i=0;i<count;i++){
      const {p,c}=sample(i/count,v)
      pos.push(p.x,p.y,p.z)
      colors.push(c.r,c.g,c.b)
    }
    if(j){
      let a=0,b=0
      while(a<previousCount || b<count){
        const x=prev+a%previousCount,y=offset+b%count
        const advanceTop=(a+1)*count<=(b+1)*previousCount
        const z=advanceTop?prev+(++a)%previousCount:offset+(++b)%count
        if(z!==x&&z!==y) indices.push(x,inside?z:y,inside?y:z)
      }
    }
    prev=offset
    previousCount=count
  }
  const mesh=new BufferGeometry()
  mesh.setAttribute('position',new Float32BufferAttribute(pos,3))
  mesh.setAttribute('color',new Float32BufferAttribute(colors,3))
  mesh.setIndex(indices)
  mesh.computeVertexNormals()
  return mesh
}
