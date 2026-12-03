import * as THREE from '../assets/vendor/three.module.js'

// 太阳先点火，行星从内向外依次吸积。时间均为整段动画的比例。
export const SUN_BIRTH = 0.52
export const GROWTH = 0.12
export const planetBirth = (index) => 0.665 + index * 0.024

// 每团碎块围绕自己的质心旋入，用同一批实例绘制所有团块。
export function accretingFragments(sites) {
  const geometry = new THREE.IcosahedronGeometry(1, 0)
  const normals = geometry.getAttribute('normal')
  const shades = new Float32Array(normals.count * 3)
  for (let i = 0; i < normals.count; i++) {
    const light = .55 + .45 * normals.getY(i)
    shades.set([light, light, light], i * 3)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(shades, 3))
  const fragments = sites.flatMap(site => Array.from({ length: 28 }, () => ({
    site, phase: Math.random() * Math.PI * 2,
    radius: .025 + Math.random() ** 1.3 * (.05 + site.rad * 1.8),
    speed: 6 + Math.random() * 9, lift: (Math.random() - .5) * .065,
    size: (.004 + site.rad * .26) * (.35 + Math.random()),
  })))
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true }), fragments.length)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.visible = false
  const palette = [0xffd399, 0xa56d51, 0xf6a368, 0xadb3c7, 0x977e72]
  fragments.forEach((_, i) => mesh.setColorAt(i, new THREE.Color(palette[i % palette.length])))
  const rock = new THREE.Object3D()
  function update(t) {
    mesh.visible = t > .43 && t < .99
    if (!mesh.visible) return
    const appear = THREE.MathUtils.smoothstep(t, .43, .55)
    fragments.forEach(({ site, phase, radius, speed, lift, size }, i) => {
      const inward = THREE.MathUtils.smoothstep(t, site.birth - .03, site.birth + .115)
      const orbit = radius * (1 - inward)
      const a = phase + speed * (t - .43) + inward * 1.8
      rock.position.set(site.x + orbit * Math.cos(a), lift * (1 - inward), site.z + orbit * Math.sin(a))
      rock.rotation.set(a, phase, a * .5)
      const r = size * appear * (1 - inward)
      rock.scale.set(r * 1.5, r * .78, r)
      rock.updateMatrix()
      mesh.setMatrixAt(i, rock.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  return { mesh, update }
}

// 盘面的细丝和冲击波共用一个透明面，噪声坐标随半径错速旋转。
export function accretionDisk() {
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true, depthWrite: false, depthTest: false,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 point;
      void main() {
        point = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 point;
      uniform float time;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * .1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
                   mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
      }
      void main() {
        float r = length(point);
        float front = smoothstep(.33, .61, time) * 1.65;
        if (r > front + .09) discard;
        float twist = 5.2*r - time*3.1/(.4+r);
        vec2 uv = mat2(cos(twist), -sin(twist), sin(twist), cos(twist)) * point;
        float gas = .55*noise(uv*4.5) + .30*noise(uv*13.0) + .15*noise(uv*37.0);
        float filaments = .45 + .55*pow(.5+.5*cos(23.0*r+9.0*gas), 3.0);
        float cloud = smoothstep(.14,.85,gas)*filaments*(1.0-smoothstep(.75,1.48,r));
        cloud *= smoothstep(.35,.50,time)*(1.0-smoothstep(.65,.99,time));
        cloud *= 1.0-smoothstep(front-.18,front+.02,r);
        float wave = exp(-45.0*abs(r-front))*smoothstep(.33,.37,time)*(1.0-smoothstep(.41,.59,time));
        vec3 tint = mix(vec3(1.,.43,.15), vec3(.37,.46,.96), smoothstep(.2,1.1,r+.4*gas));
        gl_FragColor = vec4(tint*cloud + vec3(1.,.76,.48)*wave, 1.0);
      }`,
  })
  const disk = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), material)
  disk.rotation.x = -Math.PI / 2
  disk.renderOrder = 0
  disk.visible = false
  return disk
}
