import type {PlacementObservation} from "./placement-observation";

// Only the originally visible previews are carried forward. Missing previews
// stay missing, rather than being replaced by a guessed or private bag entry.
export function publicAfterContext(observation:PlacementObservation,usedHold:boolean) {
 const consumed=usedHold&&observation.held===null ? 2 : 1;
 return {active:observation.next[consumed-1],held:usedHold ? observation.current : observation.held,next:observation.next.slice(consumed)};
}
