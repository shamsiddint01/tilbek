import {
  ACESFilmicToneMapping,
  BufferAttribute,
  BufferGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
  type WebGLRenderTarget,
} from 'three'
import { createPearl, spot, studio } from './pearl'
import { between, cardPose, newPose, pearlPose, sunk } from './poses'
import type { StoryWord } from './story-words'
import { idleAt, tourAt, tourLength } from './tour'
import { createCards } from './word-cards'

export interface PearlLook {
  dark: boolean
  snow: boolean
}

const { damp, smootherstep } = MathUtils

function createSnow() {
  const count = 150
  const places = new Float32Array(count * 3)
  for (let index = 0; index < places.length; index += 3) {
    places[index] = MathUtils.randFloatSpread(12)
    places[index + 1] = MathUtils.randFloatSpread(8)
    places[index + 2] = MathUtils.randFloat(-4, 3)
  }
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(places, 3))
  const material = new PointsMaterial({
    depthWrite: false,
    map: spot('rgba(255,255,255,1)', 'rgba(255,255,255,0)'),
    size: 0.1,
    transparent: true,
  })
  const snow = new Points(geometry, material)
  return {
    material,
    snow,
    fall(seconds: number, now: number) {
      for (let index = 0; index < places.length; index += 3) {
        places[index] += Math.sin(now * 0.7 + index) * seconds * 0.12
        places[index + 1] -= seconds * (0.24 + (index % 7) * 0.035)
        if (places[index + 1] < -4) places[index + 1] = 4
      }
      geometry.attributes.position.needsUpdate = true
    },
  }
}

/**
 * The black pearl and its word cards. On the first screen the story plays by
 * itself, again and again. Scrolling takes it over with `tell`: 0 is the ring,
 * 1 the wall, 2 the card that turns over, 3 the cards that sink into the pearl.
 */
export async function createPearlScene(
  canvas: HTMLCanvasElement,
  words: StoryWord[],
  first: PearlLook,
  onCard: (word: string) => void,
) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, canvas, powerPreference: 'high-performance' })
  renderer.toneMapping = ACESFilmicToneMapping
  const scene = new Scene()
  const camera = new PerspectiveCamera(32, 1, 0.1, 60)
  const world = new Group()
  scene.add(world)

  const pearl = createPearl()
  const { cards, dress: dressCards } = await createCards(words)
  const shadow = new Mesh(
    new PlaneGeometry(3.9, 0.8),
    new MeshBasicMaterial({ depthWrite: false, map: spot('rgba(0,0,0,.3)', 'rgba(0,0,0,0)'), transparent: true }),
  )
  shadow.position.set(0, -1.86, -0.4)
  const winter = createSnow()
  world.add(pearl.mesh, ...cards)
  scene.add(shadow, winter.snow)

  let light: WebGLRenderTarget | undefined
  let worn = first
  let isDark = first.dark
  function dress(look: PearlLook) {
    const { dark, snow } = (worn = look)
    light?.dispose()
    light = studio(renderer, dark)
    scene.environment = light.texture
    dressCards(dark)
    pearl.material.iridescence = dark ? 1 : 0.85
    isDark = dark
    winter.snow.visible = snow
    winter.material.color.set(dark ? 0xffffff : 0xa9b0b8)
  }
  dress(first)

  const flips = cards.map(() => ({ now: 0, want: 0, back: 0 }))
  const drowned = cards.map(() => false)
  const [poseA, poseB] = [newPose(), newPose()]
  const pointer = new Vector2()
  const ray = new Raycaster()
  let story = 0
  let wanted = 0
  let spin = 0
  let push = 0
  let born = 0
  let tour = 0
  let turned = 0
  let pearlSize = 0.6
  let last = 0
  let frame = 0
  let slow = 0
  let sharpness = 2
  let hasFloor = true

  function resize() {
    const { clientHeight: high, clientWidth: wide } = canvas
    if (!high || !wide) return
    const isWide = wide >= 900
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isWide ? 2 : 1.75, sharpness))
    renderer.setSize(wide, high, false)
    camera.aspect = wide / high
    // The pearl keeps beside the text, or above it on a narrow screen.
    const room = (isWide ? 0.5 : 0.87) * camera.aspect
    camera.position.z = Math.max(9.4, (9.4 * 0.89) / room)
    const aside = getComputedStyle(canvas).direction === 'rtl' ? 0.24 : -0.24
    camera.setViewOffset(wide, high, isWide ? aside * wide : 0, (isWide ? 0.01 : 0.245) * high, wide, high)
    camera.updateProjectionMatrix()
    // Under the pearl of a narrow screen there are words.
    hasFloor = isWide
  }

  /** In the ring, the card nearest to the visitor shows its translation. */
  function turnInFront(now: number) {
    if (story > 0.1 || born < 1 || now < turned) return
    turned = now + 3.4
    const front = cards.reduce((best, { position }, index) => (position.z > cards[best].position.z ? index : best), 0)
    if (!flips[front].want) Object.assign(flips[front], { back: now + 2.2, want: 1 })
  }

  function draw(seconds: number, now: number) {
    born = Math.min(born + seconds / 1.7, 1)
    if (wanted < 0.1) {
      tour += seconds
      if (tour > tourLength) {
        // Every card is inside the pearl now, so the ring can be born again.
        tour = 0
        story = 0
        born = 0
      }
      turnInFront(now)
    } else tour = 0
    const goal = wanted < 0.1 ? tourAt(tour) : idleAt(wanted, now)
    story = damp(story, goal, Math.abs(story - goal) > 0.6 ? 3 : 7, seconds)
    push = damp(push, 0, 1.6, seconds)
    spin += seconds * (0.34 + push)
    const opening = 1 - (1 - born) ** 4

    const step = between(story, 0)
    pearlPose(step.from, story, poseA)
    pearlPose(step.to, story, poseB)
    const { mesh } = pearl
    mesh.position.lerpVectors(poseA.position, poseB.position, step.share)
    mesh.position.y += Math.sin(now * 0.9) * 0.045
    pearlSize = damp(pearlSize, MathUtils.lerp(poseA.size, poseB.size, step.share), 4, seconds)
    mesh.scale.setScalar(pearlSize)
    mesh.rotation.y = now * 0.12
    pearl.age(seconds)

    cards.forEach((card, index) => {
      const move = between(story, (index / cards.length - 0.5) * 0.16)
      cardPose(move.from, index, cards.length, spin, story, now, poseA)
      cardPose(move.to, index, cards.length, spin, story, now, poseB)
      card.position.lerpVectors(poseA.position, poseB.position, move.share).multiplyScalar(opening)
      card.quaternion.slerpQuaternions(poseA.turn, poseB.turn, move.share)
      card.scale.setScalar(MathUtils.lerp(poseA.size, poseB.size, move.share) * (0.2 + 0.8 * opening))

      const flip = flips[index]
      if (flip.back && now > flip.back) Object.assign(flip, { back: 0, want: 0 })
      flip.now = damp(flip.now, flip.want, 6, seconds)
      card.rotateY(flip.now * Math.PI)

      const isUnder = sunk(story, index, cards.length) > 0.8
      if (isUnder && !drowned[index]) pearl.touch(card.getWorldPosition(new Vector3()).add(new Vector3(0.2, 0.5, 1)))
      drowned[index] = isUnder
      card.visible = card.scale.x > 0.01
    })

    world.rotation.y = damp(world.rotation.y, pointer.x * 0.16 + Math.sin(now * 0.45) * 0.16, 4, seconds)
    world.rotation.x = damp(world.rotation.x, pointer.y * 0.1 + Math.sin(now * 0.62) * 0.07, 4, seconds)
    shadow.visible = hasFloor && !isDark
    shadow.scale.setScalar(mesh.scale.x)
    shadow.material.opacity = (1 - smootherstep(story, 0.2, 0.7) + smootherstep(story, 2.3, 2.8))
    if (winter.snow.visible) winter.fall(seconds, now)
    renderer.render(scene, camera)
  }

  function loop(time: number) {
    frame = requestAnimationFrame(loop)
    const seconds = last ? (time - last) / 1000 : 0.016
    last = time
    // A weak phone gets a softer picture instead of a slow one.
    slow = seconds > 0.03 && seconds < 0.3 ? slow + 1 : Math.max(0, slow - 1)
    if (slow > 24 && sharpness > 1) {
      sharpness = sharpness > 1.3 ? 1.25 : 1
      slow = 0
      resize()
    }
    draw(Math.min(seconds, 0.1), time / 1000)
  }

  function hit(x: number, y: number) {
    const box = canvas.getBoundingClientRect()
    const place = new Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2)
    ray.setFromCamera(place, camera)
    const [found] = ray.intersectObjects([pearl.mesh, ...cards.filter((card) => card.visible)], true)
    if (!found) return null
    const card = cards.findIndex((group) => found.object.parent === (group as Object3D))
    return { card, point: found.point }
  }

  const watch = new ResizeObserver(resize)
  watch.observe(canvas)
  // A phone can take the graphics away for a while; the light has to be made again.
  const relight = () => dress(worn)
  canvas.addEventListener('webglcontextrestored', relight)
  resize()

  return {
    dress,
    hits: (x: number, y: number) => hit(x, y) !== null,
    /** The pointer's place in the window, -1 to 1 on both sides. */
    look: (x: number, y: number) => pointer.set(x, y),
    press(x: number, y: number) {
      const found = hit(x, y)
      if (!found) return
      if (found.card < 0) return pearl.touch(found.point)
      const flip = flips[found.card]
      flip.want = flip.want ? 0 : 1
      flip.back = flip.want ? performance.now() / 1000 + 2.6 : 0
      onCard(words[found.card].word)
    },
    pull: (speed: number) => {
      push = MathUtils.clamp(push + speed, -5, 5)
    },
    run(isSeen: boolean) {
      cancelAnimationFrame(frame)
      last = 0
      if (isSeen) frame = requestAnimationFrame(loop)
    },
    tell: (place: number) => {
      wanted = place
    },
    destroy() {
      cancelAnimationFrame(frame)
      watch.disconnect()
      canvas.removeEventListener('webglcontextrestored', relight)
      light?.dispose()
      scene.traverse((part) => {
        if (!(part instanceof Mesh || part instanceof Points)) return
        part.geometry.dispose()
        part.material.map?.dispose()
        part.material.dispose()
      })
      renderer.dispose()
    },
  }
}

export type PearlScene = Awaited<ReturnType<typeof createPearlScene>>
