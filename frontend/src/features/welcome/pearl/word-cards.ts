import {
  CanvasTexture,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
} from 'three'
import type { StoryWord } from './story-words'

const width = 1
const height = 1.3
const depth = 0.045
const corner = 0.085
const pixels = 460
const rim = 18

const face = '"Sofia Sans Extra Condensed Variable", sans-serif'

function outline() {
  const [x, y] = [width / 2, height / 2]
  const shape = new Shape()
  shape.moveTo(-x + corner, -y)
  shape.lineTo(x - corner, -y)
  shape.quadraticCurveTo(x, -y, x, -y + corner)
  shape.lineTo(x, y - corner)
  shape.quadraticCurveTo(x, y, x - corner, y)
  shape.lineTo(-x + corner, y)
  shape.quadraticCurveTo(-x, y, -x, y - corner)
  shape.lineTo(-x, -y + corner)
  shape.quadraticCurveTo(-x, -y, -x + corner, -y)
  return shape
}

function flatSide() {
  const geometry = new ShapeGeometry(outline(), 8)
  const { position, uv } = geometry.attributes
  for (let index = 0; index < position.count; index++) {
    uv.setXY(index, position.getX(index) / width + 0.5, position.getY(index) / height + 0.5)
  }
  return geometry
}

function write(paper: CanvasRenderingContext2D, text: string, size: number, room: number) {
  paper.font = `850 ${size}px ${face}`
  const wide = paper.measureText(text).width
  if (wide > room) paper.font = `850 ${(size * room) / wide}px ${face}`
}

type Draw = (paper: CanvasRenderingContext2D, high: number, page: string, ink: string) => void

/** One side of a card. Half of its light is its own, so photos stay clear. */
function paint(onto: Draw) {
  const canvas = document.createElement('canvas')
  canvas.width = pixels
  canvas.height = Math.round((pixels * height) / width)
  const paper = canvas.getContext('2d')
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const material = new MeshStandardMaterial({
    emissive: 0xffffff,
    emissiveIntensity: 0.62,
    emissiveMap: map,
    envMapIntensity: 0.4,
    map,
    roughness: 0.6,
    toneMapped: false,
  })
  return {
    draw(page: string, ink: string) {
      if (paper) onto(paper, canvas.height, page, ink)
      map.needsUpdate = true
    },
    material,
  }
}

async function load(source: string) {
  const image = new Image()
  image.src = source
  await image.decode()
  return image
}

/** One thick card: the photo and the English word in front, the translation behind. */
export async function createCards(words: StoryWord[]) {
  await document.fonts.load(`850 90px ${face}`, 'abc').catch(() => [])
  const body = new ExtrudeGeometry(outline(), { bevelEnabled: false, curveSegments: 8, depth })
  body.translate(0, 0, -depth / 2)
  const side = flatSide()
  const edge = new MeshStandardMaterial({ color: 0xf4f4f4, envMapIntensity: 0.5, roughness: 0.6 })

  const cards = await Promise.all(
    words.map(async ({ photo, translation, word }) => {
      const image = await load(photo)
      const front = paint((paper, high, page, ink) => {
        paper.fillStyle = page
        paper.fillRect(0, 0, pixels, high)
        const [wide, tall] = [pixels - rim * 2, high * 0.76 - rim]
        const scale = Math.max(wide / image.width, tall / image.height)
        const [cutWide, cutTall] = [wide / scale, tall / scale]
        paper.save()
        paper.beginPath()
        paper.roundRect(rim, rim, wide, tall, 26)
        paper.clip()
        paper.drawImage(
          image, (image.width - cutWide) / 2, (image.height - cutTall) / 2, cutWide, cutTall,
          rim, rim, wide, tall,
        )
        paper.restore()
        paper.fillStyle = ink
        write(paper, word, 108, pixels - 64)
        paper.fillText(word, 30, high - 40)
      })
      const back = paint((paper, high, page, ink) => {
        paper.fillStyle = page
        paper.fillRect(0, 0, pixels, high)
        paper.fillStyle = ink
        paper.textAlign = 'center'
        paper.textBaseline = 'middle'
        write(paper, translation, 150, pixels - 60)
        paper.fillText(translation, pixels / 2, high / 2)
      })
      const card = new Group()
      const frontSide = new Mesh(side, front.material)
      const backSide = new Mesh(side, back.material)
      frontSide.position.z = depth / 2 + 0.002
      backSide.position.z = -depth / 2 - 0.002
      backSide.rotation.y = Math.PI
      card.add(new Mesh(body, edge), frontSide, backSide)
      return { card, sides: [front, back] }
    }),
  )

  return {
    cards: cards.map(({ card }) => card),
    /** Black cards on a white page, white cards on a dark one. */
    dress(isDark: boolean) {
      const [page, ink] = isDark ? ['#ffffff', '#111111'] : ['#111111', '#ffffff']
      edge.color.set(isDark ? 0xdcdcdc : 0x2b2b2b)
      for (const { sides } of cards) for (const { draw } of sides) draw(page, ink)
    },
  }
}
