import { Euler, MathUtils, Quaternion, Vector3 } from 'three'

/** Where a thing is, how it is turned and how big it is. */
export interface Pose {
  position: Vector3
  size: number
  turn: Quaternion
}

const { clamp, smootherstep } = MathUtils
const tilt = new Euler(0.3, 0, -0.26)
const chosen = [0, 2, 5]

export const newPose = (): Pose => ({ position: new Vector3(), size: 1, turn: new Quaternion() })

function put(pose: Pose, place: [number, number, number], turn: [number, number, number], size: number) {
  pose.position.set(...place)
  pose.turn.setFromEuler(new Euler(...turn))
  pose.size = size
  return pose
}

/** How far card `index` has sunk into the pearl at this place in the story: 0 to 1. */
export const sunk = (story: number, index: number, count: number) =>
  clamp(((story - 2.72) / 0.72) * (count + 1.4) - index, 0, 2.4) / 2.4

/** The four scenes: a ring around the pearl, a wall, one card turning over, back to the pearl. */
export function cardPose(scene: number, index: number, count: number, spin: number, story: number, pose: Pose) {
  const share = index / count
  if (scene === 1) {
    const [column, row] = [index % 4, Math.floor(index / 4)]
    const picked = chosen.includes(index)
    return put(
      pose,
      [(column - 1.5) * 0.98, (0.5 - row) * 1.3, 0.7 + (picked ? 0.85 : 0) + (column - 1.5) * 0.12],
      [0, -0.12 + (picked ? 0.04 : 0), picked ? 0.05 * (index - 2) : 0],
      picked ? 0.94 : 0.78,
    )
  }
  if (scene === 2) {
    if (index === 0) {
      const over = smootherstep(story, 1.88, 2.22) * Math.PI
      return put(pose, [0, 0, 2.1 + Math.sin(over) * 0.7], [0.04, -0.2 + over, -0.03], 1.5)
    }
    const angle = share * Math.PI * 2 + spin * 0.35
    return put(
      pose,
      [Math.cos(angle) * 2.5, Math.sin(angle) * 2.05, -1.6 + Math.sin(angle * 2) * 0.5],
      [0, Math.cos(angle) * 0.7, Math.sin(angle) * 0.25],
      0.55,
    )
  }
  const inside = scene === 3 ? sunk(story, index, count) : 0
  const pull = 1 - inside * inside * (3 - 2 * inside)
  const angle = share * Math.PI * 2 + spin + inside * 2.6
  const reach = 2.12 * pull
  pose.position.set(Math.cos(angle) * reach, 0, Math.sin(angle) * reach).applyEuler(tilt)
  pose.turn.setFromEuler(new Euler(0.06, Math.cos(angle) * 0.62, -0.05 + Math.sin(angle) * 0.06))
  pose.size = 0.68 * (0.12 + 0.88 * pull)
  if (inside >= 1) pose.size = 0.0001
  return pose
}

export function pearlPose(scene: number, story: number, pose: Pose) {
  if (scene === 1) return put(pose, [0.5, 0.35, -2.4], [0, 0.5, 0], 1)
  if (scene === 2) return put(pose, [-1.15, 0.9, -1.3], [0, 1.2, 0], 0.72)
  if (scene === 3) return put(pose, [0, 0, 0], [0, 1.6, 0], 1 + smootherstep(story, 2.8, 3.45) * 0.34)
  return put(pose, [0, 0, 0], [0, 0, 0], 1)
}

/** Goes from one scene to the next, waiting a little at each one. */
export function between(story: number, late: number) {
  const scene = clamp(Math.floor(story), 0, 2)
  return { from: scene, share: smootherstep(story - scene, 0.2 + late, 0.72 + late), to: scene + 1 }
}
