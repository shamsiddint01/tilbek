import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  Vector3,
  Vector4,
  type WebGLRenderer,
} from 'three'

const mostRipples = 4

/** A round spot that fades out: a soft lamp, a shadow, a snowflake. */
export function spot(from: string, to: string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const paper = canvas.getContext('2d')
  if (paper) {
    const fade = paper.createRadialGradient(64, 64, 0, 64, 64, 64)
    fade.addColorStop(0, from)
    fade.addColorStop(1, to)
    paper.fillStyle = fade
    paper.fillRect(0, 0, 128, 128)
  }
  return new CanvasTexture(canvas)
}

/** A photo studio around the pearl: its lamps are what you see in the shine. */
export function studio(renderer: WebGLRenderer, dark: boolean) {
  const room = new Scene()
  room.background = new Color(dark ? 0x050607 : 0x6f7174)
  const lamps: [number, [number, number], [number, number, number]][] = dark
    ? [
        [14, [5, 1.4], [-3.4, 4.6, 3]],
        [9, [0.8, 7], [5.6, 0.6, 1]],
        [7, [0.6, 6], [-5.6, -0.4, -1.4]],
      ]
    : [
        [17, [4.4, 1.9], [-3, 5, 3.2]],
        [8, [0.9, 7], [5.6, 1, 1.4]],
        [5, [0.6, 6], [-5.8, -0.4, -1]],
      ]
  for (const [power, [width, height], [x, y, z]] of lamps) {
    const lamp = new Mesh(
      new PlaneGeometry(width, height),
      new MeshBasicMaterial({ color: new Color(power, power, power) }),
    )
    lamp.position.set(x, y, z)
    lamp.lookAt(0, 0, 0)
    room.add(lamp)
  }
  // The floor sends a soft light back from below.
  const glow = dark ? 0.9 : 1.7
  const floor = new Mesh(
    new PlaneGeometry(15, 15),
    new MeshBasicMaterial({
      blending: AdditiveBlending,
      color: new Color(glow, glow, glow),
      map: spot('#fff', '#000'),
    }),
  )
  floor.position.set(0.8, -5, 0.6)
  floor.rotation.x = -Math.PI / 2
  room.add(floor)
  const generator = new PMREMGenerator(renderer)
  const light = generator.fromScene(room, 0.045)
  generator.dispose()
  room.traverse((part) => {
    if (part instanceof Mesh) {
      part.geometry.dispose()
      part.material.map?.dispose()
      part.material.dispose()
    }
  })
  return light
}

/** The black pearl. `touch` sends a ripple over its skin from one point. */
export function createPearl() {
  const ripples = Array.from({ length: mostRipples }, () => new Vector4(0, 1, 0, 9))
  let turn = 0
  const material = new MeshPhysicalMaterial({
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    color: 0x0b0b0e,
    iridescence: 1,
    iridescenceIOR: 1.75,
    iridescenceThicknessRange: [250, 390],
    metalness: 0.55,
    roughness: 0.27,
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.ripples = { value: ripples }
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec4 ripples[${mostRipples}];
        vec2 rippleAt(vec3 way, vec4 ripple) {
          float angle = acos(clamp(dot(way, ripple.xyz), -1.0, 1.0));
          float front = angle - ripple.w * 1.5;
          float size = 0.036 * exp(-front * front * 9.0) * exp(-ripple.w * 1.5);
          float wave = front * 13.0;
          return vec2(sin(wave) * size, cos(wave) * 13.0 * size);
        }`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        vec3 way = normalize(position);
        float lift = 0.0;
        vec3 lean = vec3(0.0);
        for (int i = 0; i < ${mostRipples}; i++) {
          vec2 ripple = rippleAt(way, ripples[i]);
          vec3 away = way * dot(way, ripples[i].xyz) - ripples[i].xyz;
          lift += ripple.x;
          lean += ripple.y * away / max(length(away), 0.001);
        }
        objectNormal = normalize(way - lean);`,
      )
      .replace(
        '#include <begin_vertex>',
        'vec3 transformed = position + way * lift;',
      )
  }
  const mesh = new Mesh(new SphereGeometry(1.2, 128, 96), material)
  return {
    material,
    mesh,
    touch(point: Vector3) {
      const spot = mesh.worldToLocal(point.clone()).normalize()
      ripples[turn].set(spot.x, spot.y, spot.z, 0)
      turn = (turn + 1) % mostRipples
    },
    age(seconds: number) {
      for (const ripple of ripples) ripple.w += seconds
    },
  }
}
