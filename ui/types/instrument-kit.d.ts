// Browser-global declarations for ui/kit/instrument-specs.js (generated from kits/instrument-kit).

type S88InstrumentKitApi = typeof import('../../kits/instrument-kit/index.js');
type S88InstrumentSpecEntry = import('../../kits/instrument-kit/index.js').InstrumentSpec & { readonly source: string };
type S88SixInstrumentFamily = import('../../kits/instrument-kit/index.js').SixInstrumentFamily;
type S88FamilyInstrumentEntry = import('../../kits/instrument-kit/index.js').FamilyInstrumentEntry;
type S88DrumZoneRow = [number, string, [string, string] | null | undefined];

interface Window {
  S88InstrumentKit: S88InstrumentKitApi;
  S88DrumZones: S88DrumZoneRow[];
  S88InstrumentSpecs: Record<string, S88InstrumentSpecEntry>;
  S88InstrumentFamilies: Record<S88SixInstrumentFamily, S88FamilyInstrumentEntry>;
}
