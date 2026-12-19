import type { Zone } from '../state'
import type { Destination } from '../systems/game'

/** The UI talks to the world through this, so the page never has to load the 3D code. */
export const commands: {
  travel?: (to: Destination) => void
  fly?: (to: Zone) => void
  intro?: () => void
  skip?: () => void
  interact?: () => void
  view?: () => void
} = {}
export const travelTo = (to: Destination) => commands.travel?.(to)
export const flyTo = (to: Zone) => commands.fly?.(to)
export const replayIntro = () => commands.intro?.()
