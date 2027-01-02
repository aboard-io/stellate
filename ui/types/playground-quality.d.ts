// Score evidence for listening comparisons. All eight dimensions are independent
// percentages. Zero with no observations means unavailable. No universal grade.
// Samples use score steps before swing, tuning, physical performance or effects.
type FieldQualityInput={
  lines:Note[][][]; original:Note[][][]; // player → transport bar → attacks
  roles:FieldRole[]; practices:string[];
  width:number;  // transport steps per lead bar
  phrase:number; // native bars, zero if no regular phrase was inferred
};
type FieldQuality={
  /** Of steps with attacks, how many have attacks by multiple players? */
  coherence:number;
  /** New ensemble attack patterns after the first complete native bar. */
  variety:number;
  /** Of steps shared by pitched players, how many avoid a cross-player
   * unison or neighbouring note in the same register (within two keys)? */
  clarity:number;
  /** Overlap of the played and source attack sets (player, time and key/pad).
   * Deleted attacks and new attacks both reduce the score. */
  identity:number;
  /** Of steps shared by pitched players, how many contain adjacent pitch
   * classes across players? A proxy for harmonic friction in written keys. */
  tension:number;
  /** Change in attack sets across successive complete native phrases.
   * Repeating a phrase unchanged gives zero. Replacing every attack gives 100. */
  development:number;
  /** Evenness of summed squared velocity times duration across sounding
   * players. This does not measure perceived loudness or mix levels. */
  balance:number;
  /** Average share of resting steps across sounding players. */
  breathing:number;
  steps:number; bars:number; phrases:number; attackSteps:number; pitchedSteps:number;
  players:{i:number;role:FieldRole;identity:number;share:number;practice:string}[];
  // A listening cue for each declared practice. Compare the performance
  // against its own unarranged source. These are ensemble measurements.
  cues:{practice:string;measure:string;source:number;played:number}[];
};
interface Window { S88FieldQuality:{assess(input:FieldQualityInput):FieldQuality} }
