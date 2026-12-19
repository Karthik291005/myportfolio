import { Vector3 } from 'three'

/**
 * One unbroken camera move: deep space, Earth, the station, through the hangar
 * mouth, down the corridor, and into place behind the explorer.
 * Each row is [seconds, position x y z, target x y z].
 */
const path: number[][] = [
  [0, 420, 330, -1350, 1500, 900, -300],
  [3.4, 250, 190, -900, 760, -60, 1500],
  [6.6, 70, 88, -420, 130, -60, 600],
  [9.2, -30, 26, -205, 0, 8, -60],
  [11.2, -9, 7.4, -112, 0, 4.5, -40],
  [12.9, -10, 4.4, -70, -1, 2.6, -32],
  [14.2, -2.6, 2.5, -39, 0, 1.9, -10],
  [15.4, 0, 2.05, -21, 0, 1.7, 0],
  [17, 0.42, 1.84, -10.1, 0.42, 1.56, 0],
]
export const INTRO_LENGTH = path.at(-1)![0]

const tangent = (i: number, k: number) => {
  if (i === 0 || i === path.length - 1) return 0
  return (path[i + 1][k] - path[i - 1][k]) / (path[i + 1][0] - path[i - 1][0])
}
/** Cubic through uneven keys, so speed never jumps between shots. */
function sample(t: number, k: number) {
  let i = path.findIndex((p) => p[0] > t) - 1
  if (i < 0) i = path.length - 2
  const span = path[i + 1][0] - path[i][0]
  const u = Math.min(1, Math.max(0, (t - path[i][0]) / span))
  const u2 = u * u
  const u3 = u2 * u
  return (
    (2 * u3 - 3 * u2 + 1) * path[i][k] +
    (u3 - 2 * u2 + u) * span * tangent(i, k) +
    (-2 * u3 + 3 * u2) * path[i + 1][k] +
    (u3 - u2) * span * tangent(i + 1, k)
  )
}
const position = new Vector3()
const target = new Vector3()
export function introPose(t: number) {
  position.set(sample(t, 1), sample(t, 2), sample(t, 3))
  target.set(sample(t, 4), sample(t, 5), sample(t, 6))
  return { position, target }
}
