import type {State} from "../logic/types";

// Placement expansion copies this known engine state thousands of times.
// Keep every mutable branch independent without the generic clone serializer.
export function copyPlacementState(state:State):State {
 return {...state,board:state.board.map(row=>[...row]),active:{...state.active},queue:[...state.queue],settings:{...state.settings},rotation:state.rotation ? {...state.rotation} : null,lastClear:state.lastClear ? {...state.lastClear,spin:state.lastClear.spin ? {...state.lastClear.spin} : null} : null};
}
