import * as THREE from '../assets/vendor/three.module.js'

export const FIRST_LIGHT = 0.325
export const SUN_BIRTH = 0.51
export const planetBirth = (index) => 0.67 + index * 0.022
const ease = THREE.MathUtils.smootherstep

// 按面心将最终球面切成相邻的区域。外表面保留原法线、UV 和三角形，裂面向内封口。
// 各行星使用相同的球面拓扑，模板按单位半径保存。
export function fractureTemplate(source, radius) {
  const seeds = Array.from({ length: 14 }, (_, i) => {
    const y = 1 - (i + 0.5) / 7
    const a = i * 2.39996 + 0.12 * Math.sin(i)
    return new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y))
  })
  const groups = seeds.map(() => [])
  const pos = source.getAttribute('position'),
    normal = source.getAttribute('normal'),
    uv = source.getAttribute('uv')
  const vertices = Array.from({ length: pos.count }, (_, i) =>
    new THREE.Vector3().fromBufferAttribute(pos, i).divideScalar(radius),
  )
  const keys = vertices.map((v) =>
    v
      .toArray()
      .map((n) => Math.round(n * 1e5))
      .join(','),
  )
  const index = source.index.array
  const direction = new THREE.Vector3()
  for (let i = 0; i < index.length; i += 3) {
    const face = [index[i], index[i + 1], index[i + 2]]
    direction.copy(vertices[face[0]]).add(vertices[face[1]]).add(vertices[face[2]])
    let best = 0
    for (let k = 1; k < seeds.length; k++) if (direction.dot(seeds[k]) > direction.dot(seeds[best])) best = k
    groups[best].push(face)
  }
  return groups.map((faces, k) => {
    const center = seeds[k].clone().multiplyScalar(0.82)
    const xyz = [],
      normals = [],
      uvs = [],
      edges = new Map()
    function vertex(v, n, u, w) {
      xyz.push(v.x - center.x, v.y - center.y, v.z - center.z)
      normals.push(n.x, n.y, n.z)
      uvs.push(u, w)
    }
    for (const face of faces) {
      for (let j = 0; j < 3; j++) {
        const a = face[j],
          b = face[(j + 1) % 3]
        vertex(vertices[a], direction.fromBufferAttribute(normal, a), uv.getX(a), uv.getY(a))
        const key = [keys[a], keys[b]].sort().join('/')
        if (edges.has(key)) edges.delete(key)
        else edges.set(key, [a, b])
      }
    }
    const surfaceCount = xyz.length / 3
    const inner = center.clone().multiplyScalar(0.4)
    for (const [a, b] of edges.values()) {
      const cutNormal = new THREE.Vector3()
        .subVectors(vertices[a], vertices[b])
        .cross(direction.subVectors(inner, vertices[b]))
        .normalize()
      for (const v of [vertices[b], vertices[a], inner]) vertex(v, cutNormal, 0, 0)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geometry.addGroup(0, surfaceCount, 0)
    geometry.addGroup(surfaceCount, xyz.length / 3 - surfaceCount, 1)
    return { geometry, center }
  })
}

export function planetFragments(body, template, tint) {
  const group = new THREE.Group()
  group.position.copy(body.tilt.position)
  group.quaternion.copy(body.tilt.quaternion)
  const interior = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tint).multiplyScalar(0.48),
    roughness: 1,
  })
  const pieces = template.map(({ geometry, center }, i) => {
    const piece = new THREE.Mesh(geometry, [body.mat, interior])
    piece.castShadow = piece.receiveShadow = true
    group.add(piece)
    return { piece, center, axis: new THREE.Vector3(Math.cos(i), 0.45, Math.sin(i)).normalize() }
  })
  body.holder.add(group)
  group.visible = false
  return (progress, appear) => {
    group.visible = progress < 1 && appear > 0
    if (!group.visible) return
    const spread = 1 - progress
    pieces.forEach(({ piece, center, axis }, i) => {
      piece.position.copy(center).multiplyScalar(body.r * (1 + spread * (2 + 0.8 * Math.sin(i * 5.3))))
      piece.position.applyAxisAngle(axis, spread * 0.8)
      piece.quaternion.setFromAxisAngle(axis, spread * (1.3 + Math.sin(i)))
      piece.scale.setScalar(body.r * appear)
    })
    // 和原球体自转轴对齐，合拢时纹理连续。
    group.quaternion.copy(body.tilt.quaternion).multiply(body.mesh.quaternion)
  }
}

// 在中央局部体积内沿视线积分消光和散射。中心光照随距离衰减，朝光源方向的
// 光学厚度决定背光区；太阳长出后，仅积分太阳表面以前的气体。
export function protosolarCloud(radius) {
  const uniforms = {
    eye: { value: new THREE.Vector3() },
    clock: { value: 0 },
    density: { value: 0 },
    star: { value: 0 },
    illumination: { value: 0 },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.BackSide,
    vertexShader: `varying vec3 back;
      void main(){back=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec3 back;
      uniform vec3 eye;
      uniform float clock,density,star,illumination;
      float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
      float noise(vec3 p){
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1)),f.x),f.y),f.z);
      }
      float gas(vec3 p){
        float r=length(p.xz), a=1.8*r-clock*2.7;
        p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
        float n=.66*noise(p*5.6)+.34*noise(p*13.4+2.7);
        float height=p.y+.08*(n-.5);
        return (1.-smoothstep(.58,1.,r))*exp(-height*height*30.)*smoothstep(.08,.84,n)*density;
      }
      void main(){
        vec3 ray=normalize(back-eye);
        float mid=-dot(eye,ray);
        vec3 foot=eye+mid*ray;
        float d2=dot(foot,foot);
        if(d2>=1.)discard;
        float halfChord=sqrt(1.-d2);
        float begin=mid-halfChord,end=mid+halfChord;
        if(d2<star*star)end=mid-sqrt(star*star-d2);
        float stepLen=(end-begin)/28.;
        float trans=1.;vec3 sum=vec3(0.);
        for(int i=0;i<28;i++){
          vec3 p=eye+ray*(begin+(float(i)+.5)*stepLen);
          float d=gas(p);
          float optical=gas(p*.52)*length(p)*2.5;
          float light=illumination*exp(-optical)/(.16+dot(p,p)*3.);
          float opacity=1.-exp(-d*stepLen*4.);
          sum+=trans*opacity*(vec3(.064,.071,.085)+light*vec3(.88,.56,.32));
          trans*=1.-opacity;
        }
        float alpha=1.-trans;if(alpha<.001)discard;
        gl_FragColor=vec4(sum/alpha,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), material)
  mesh.visible = false
  mesh.renderOrder = 2
  return {
    mesh,
    update(t, camera, solarRadius, light) {
      mesh.visible = t > 0.41 && t < 0.71
      if (!mesh.visible) return
      const size = radius * (0.09 + 1.68 * ease(t, 0.41, 0.6))
      mesh.scale.setScalar(size)
      mesh.updateMatrixWorld()
      mesh.worldToLocal(uniforms.eye.value.copy(camera.position))
      uniforms.clock.value = t
      uniforms.density.value = ease(t, 0.41, 0.5) * (1 - ease(t, 0.57, 0.71))
      uniforms.illumination.value = light
      uniforms.star.value = solarRadius / size
    },
  }
}
