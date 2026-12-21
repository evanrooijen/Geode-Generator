import type {MeshStandardMaterial} from 'three'

// Object-space noise stays attached to the specimen without UV seams.
export const stoneFinish: MeshStandardMaterial['onBeforeCompile'] = shader => {
  shader.vertexShader = 'varying vec3 rockPosition;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nrockPosition = position;')
  shader.fragmentShader = `
    varying vec3 rockPosition;
    float rockHash(vec3 p) {
      p = fract(p * vec3(.1031,.1030,.0973));
      p += dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float grainAt(vec3 p) {
      vec3 i=floor(p), f=fract(p);
      f=f*f*(3.0-2.0*f);
      vec2 z=vec2(0.,1.);
      return mix(
        mix(mix(rockHash(i),rockHash(i+z.yxx),f.x),mix(rockHash(i+z.xyx),rockHash(i+z.yyx),f.x),f.y),
        mix(mix(rockHash(i+z.xxy),rockHash(i+z.yxy),f.x),mix(rockHash(i+z.xyy),rockHash(i+z.yyy),f.x),f.y),f.z);
    }
  ` + shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float grit=grainAt(rockPosition*37.);
    float fine=mix(grainAt(rockPosition*134.),.5,smoothstep(.6,2.,length(fwidth(rockPosition))*134.));
    float pits=1.-smoothstep(.10,.29,grit);
    float relief=.009*grit+.003*fine-.008*pits;
    diffuseColor.rgb *= .48+.53*grit+.52*fine-.36*pits;
    diffuseColor.rgb += vec3(.14,.125,.095)*smoothstep(.77,.96,fine);
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(.92+.12*pits-.21*fine,.65,1.);
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 rockDx=dFdx(-vViewPosition), rockDy=dFdy(-vViewPosition);
    vec3 rx=cross(rockDy,normal), ry=cross(normal,rockDx);
    float detRock=dot(rockDx,rx);
    vec3 slope=rx*dFdx(relief)+ry*dFdy(relief);
    normal=normalize(normal-sign(detRock)*slope/max(abs(detRock),1.e-9));
  `)
}
