import {
  ACESFilmicToneMapping,
  MathUtils,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type WebGLRenderTarget,
} from 'three'
import { createPearl, studio } from './pearl'

const { damp, randFloatSpread } = MathUtils
const radius = 1.2
const fieldOfView = 24
/** The share of the canvas that the pearl fills; ripples need the rest. */
export const pearlShare = 0.94

/** One large pearl in a square canvas. `stir` sends a ripple over its skin. */
export function createPearlView(canvas: HTMLCanvasElement, dark: boolean) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, canvas })
  renderer.toneMapping = ACESFilmicToneMapping
  const scene = new Scene()
  const pearl = createPearl()
  scene.add(pearl.mesh)

  // The outline of a ball is seen a little larger than its radius.
  const half = Math.atan(Math.tan(MathUtils.degToRad(fieldOfView / 2)) * pearlShare)
  const camera = new PerspectiveCamera(fieldOfView, 1, 0.1, 30)
  camera.position.z = radius / Math.sin(half)

  let light: WebGLRenderTarget | undefined
  let isDark = dark
  function dress(nowDark: boolean) {
    isDark = nowDark
    light?.dispose()
    light = studio(renderer, nowDark)
    scene.environment = light.texture
    pearl.material.iridescence = nowDark ? 1 : 0.85
  }
  dress(dark)

  const pointer = new Vector2()
  const ray = new Raycaster()
  let frame = 0
  let last = 0
  let quiet = 0

  function touch(x: number, y: number) {
    quiet = 0
    pearl.touch(new Vector3(x, y, 1).normalize())
  }

  function loop(time: number) {
    frame = requestAnimationFrame(loop)
    const seconds = last ? Math.min((time - last) / 1000, 0.1) : 0.016
    last = time
    quiet += seconds
    // With nobody typing, a slow ripple now and then.
    if (quiet > 5) touch(-0.5 + randFloatSpread(0.5), randFloatSpread(1))
    pearl.age(seconds)
    // The lamps move around the pearl, so its shine follows the mouse.
    const turn = scene.environmentRotation
    turn.y = damp(turn.y, pointer.x * 0.35 + Math.sin(time / 3400) * 0.1, 3, seconds)
    turn.x = damp(turn.x, pointer.y * 0.25 + Math.sin(time / 4700) * 0.07, 3, seconds)
    renderer.render(scene, camera)
  }

  const watch = new ResizeObserver(() => {
    const size = canvas.clientWidth
    if (!size) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    renderer.setSize(size, size, false)
    renderer.render(scene, camera)
  })
  watch.observe(canvas)
  const relight = () => dress(isDark)
  canvas.addEventListener('webglcontextrestored', relight)

  return {
    dress,
    /** The pointer's place in the window, -1 to 1 on both sides. */
    look: (x: number, y: number) => pointer.set(x, y),
    /** A ripple from somewhere on the side of the form. */
    stir: () => touch(-0.75 + randFloatSpread(0.6), randFloatSpread(1.2)),
    press(clientX: number, clientY: number) {
      const box = canvas.getBoundingClientRect()
      const place = new Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2)
      ray.setFromCamera(place, camera)
      const [found] = ray.intersectObject(pearl.mesh)
      if (found) touch(found.point.x, found.point.y)
    },
    run(isSeen: boolean) {
      cancelAnimationFrame(frame)
      last = 0
      if (isSeen) frame = requestAnimationFrame(loop)
    },
    destroy() {
      cancelAnimationFrame(frame)
      watch.disconnect()
      canvas.removeEventListener('webglcontextrestored', relight)
      light?.dispose()
      pearl.mesh.geometry.dispose()
      pearl.material.dispose()
      renderer.dispose()
    },
  }
}

export type PearlView = ReturnType<typeof createPearlView>
