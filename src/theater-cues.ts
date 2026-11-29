export type TheaterCue='board'|'depart'|'arrive'|'cancel'|'discover'
// Reuse the approved original selector bell; no new audio files or paid generation.
export const THEATER_CUE_FILE='audio/ui/fighter-select.ogg'
export const THEATER_CUES:Record<TheaterCue,{pitch:number;volume:number}>={board:{pitch:.9,volume:.22},depart:{pitch:1.15,volume:.28},arrive:{pitch:1.4,volume:.3},cancel:{pitch:.75,volume:.18},discover:{pitch:1.25,volume:.25}}
