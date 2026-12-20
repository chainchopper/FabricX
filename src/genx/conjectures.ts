/**
 * conjectures — conjecture cards for The Fold (Dec 17, 2026
 * slice; plan: fabric-conjectures-plan-dec17).
 *
 * Anthropic's Claude Conjectures funnel, run in the open:
 * a lead is critiqued, checked for novelty against the
 * literature, reproduced, and graded — each stage a shardable,
 * verifiable job. This module is the card model, the honest
 * seed set, and the two job types this slice ships:
 *
 *   REPRODUCTION SHARD — a deterministic geometry check over
 *   a real public structure (RCSB PDB text, parsed by pdb.ts):
 *   the Cα trace slice's residue count, radius of gyration,
 *   and a coordinate hash. Same input → same score, always.
 *   A claimed score verifies only by deterministic re-run
 *   match; a mismatch pays nothing.
 *
 *   NOVELTY SHARD — find-or-refute prior literature. A claim
 *   of "already known" MUST carry the paper (a DOI or URL
 *   whose existence is checked before the shard counts);
 *   "no prior found" must say what was searched and cite at
 *   least one source actually consulted. No citation, no
 *   record, no Juice.
 *
 * Seeds are hand-curated from Anthropic's PUBLIC catalog
 * (conjectures.claude.com, fetched Dec 17, 2026) with
 * attribution and links back. Their stage here is "lead —
 * untested by us" regardless of Anthropic's own outcome,
 * which the card states separately. These are Anthropic's
 * conjectures, never Fabric discoveries.
 *
 * Juice: reproduction pays by the structure formula already
 * in structures.ts (1 Juice per RESIDUES_PER_JUICE verified
 * residues); a verified novelty shard pays the posted
 * NOVELTY_SHARD_JUICE. Settlement into the device ledger is
 * genxStore.settleConjectureJuice, once per record id.
 * Verification in this slice is on-device deterministic
 * re-run / citation resolution, labelled as such in the UI;
 * room-allocator verification is a later slice and is not
 * claimed here.
 *
 * Pure module: no fetches, no storage, no timers. The
 * component does the network work and hands results here.
 *
 * Powered by Nirvana
 */

/* ------------------------------------------------------------------ */
/* Card model                                                          */
/* ------------------------------------------------------------------ */

/** The funnel, in order. A card's stage is its furthest
 *  verified milestone; milestones are earned, never set. */
export type ConjectureStage =
  | "lead"
  | "critiqued"
  | "novelty-checked"
  | "reproduced"
  | "graded";

export const CONJECTURE_STAGES: ConjectureStage[] = [
  "lead",
  "critiqued",
  "novelty-checked",
  "reproduced",
  "graded",
];

export const STAGE_LABEL: Record<ConjectureStage, string> = {
  lead: "LEAD",
  critiqued: "CRITIQUED",
  "novelty-checked": "NOVELTY-CHECKED",
  reproduced: "REPRODUCED",
  graded: "GRADED",
};

/** The two job types this slice ships. */
export type ConjectureShardKind = "reproduction" | "novelty";

/** Which funnel milestone a verified shard earns. */
export const SHARD_MILESTONE: Record<ConjectureShardKind, ConjectureStage> = {
  novelty: "novelty-checked",
  reproduction: "reproduced",
};

export interface ConjectureEvidence {
  /** What this points at (accession, coordinates, paper…). */
  label: string;
  /** Resolvable URL for the evidence. */
  url: string;
}

/**
 * A reproduction shard's spec: a residue range of a real
 * public structure. `pdbId` is fetched from RCSB at run time
 * and parsed by pdb.ts; [start, end) indexes the structure's
 * concatenated Cα trace in file order (chains in file order),
 * clamped to what the file actually carries — the score
 * reports the residue count it really covered.
 */
export interface ReproductionSpec {
  pdbId: string;
  start: number;
  end: number;
  /** Why this structure is the checkable slice of the claim. */
  note: string;
}

export interface ConjectureCard {
  id: string;
  /** Anthropic catalog number, when seeded from the catalog. */
  catalogId: number | null;
  title: string;
  /** The claim, in our words, one or two sentences. */
  claim: string;
  /** Who posted the lead — attribution is part of the card. */
  poster: string;
  /** Canonical source URL for the lead itself. */
  sourceUrl: string;
  /** The poster's own outcome, stated separately from our
   *  stage (e.g. Anthropic's lab result). Null when none. */
  posterOutcome: string | null;
  evidence: ConjectureEvidence[];
  /**
   * Bundled-structure registry id (structures.ts) when the
   * card's structure is one The Fold already carries, so the
   * molecular layer can render it. Null when it is not —
   * never an invented molecule.
   */
  structureId: string | null;
  /** The reproduction shard spec, or null when this card has
   *  no deterministic structure check spec'd yet (stated on
   *  the card, not hidden). */
  reproduction: ReproductionSpec | null;
}

/* ------------------------------------------------------------------ */
/* Seeds — Anthropic's public catalog, attributed, stage = lead        */
/* ------------------------------------------------------------------ */

const CATALOG = "https://conjectures.claude.com/genome-gazing";
const POSTER = "Anthropic · Claude Conjectures";

export const SEED_CONJECTURES: ConjectureCard[] = [
  {
    id: "conj-31-fridge",
    catalogId: 31,
    title: "FRIDGE: phage nucleases may use short RNA guides to cut 8-bp DNA sites",
    claim:
      "A mostly phage-encoded family of RuvC nucleases (FRIDGE) may pair two five-nucleotide RNA guides on opposite DNA strands to specify cleavage sites as short as 8 bp — restriction-enzyme-sized targets, RNA-specified.",
    poster: POSTER,
    sourceUrl: `${CATALOG}/31`,
    posterOutcome:
      "Anthropic reports preliminary lab support: 4 of 24 homologs cut their predicted sites in cell-free assays (Oct–Nov 2026). Untested by us.",
    evidence: [
      { label: "Catalog entry #31 (claim, evidence, references)", url: `${CATALOG}/31` },
      { label: "Reference structure: IS621 recombinase, PDB 8WT6", url: "https://www.rcsb.org/structure/8WT6" },
      { label: "Reference structure: TasR nuclease, PDB 9MTY", url: "https://www.rcsb.org/structure/9MTY" },
      { label: "Example phage genome MN908685.1 (NCBI)", url: "https://www.ncbi.nlm.nih.gov/nuccore/MN908685.1" },
    ],
    structureId: null,
    reproduction: {
      pdbId: "8WT6",
      start: 0,
      end: 400,
      note: "Deterministic geometry check over the IS621 reference structure the catalog's guide-overlap argument is built on.",
    },
  },
  {
    id: "conj-32-ebg",
    catalogId: 32,
    title: "E. coli's second β-galactosidase (Ebg) may cleave a collagen-derived sugar",
    claim:
      "The natural substrate of Ebg — a 50-year puzzle — may be galactosyl-hydroxylysine from collagen, produced by the neighboring enzyme YgjK and imported by YgjI.",
    poster: POSTER,
    sourceUrl: `${CATALOG}/32`,
    posterOutcome:
      "Anthropic reports purified Ebg partly cleaved Gal-Hyl in one unreplicated run (Dec 2026). Untested by us.",
    evidence: [
      { label: "Catalog entry #32 (claim, evidence, references)", url: `${CATALOG}/32` },
      { label: "E. coli K-12 genome NC_000913.3 (ebg locus b3076)", url: "https://www.ncbi.nlm.nih.gov/nuccore/NC_000913.3" },
    ],
    structureId: null,
    reproduction: null,
  },
  {
    id: "conj-33-coral-eco29ki",
    catalogId: 33,
    title: "Some stony corals may encode active homologs of a bacterial restriction enzyme",
    claim:
      "About half of stony coral species surveyed encode Eco29kI-like nucleases that retain the enzyme's catalytic residues but lack its target-recognition residues and any partner methyltransferase — possibly domesticated DNA-cutting enzymes in animals.",
    poster: POSTER,
    sourceUrl: `${CATALOG}/33`,
    posterOutcome:
      "Anthropic reports 3 of 12 coral homologs cut DNA in cell-free expression; active-site mutants mostly did not (Dec 2026). Untested by us.",
    evidence: [
      { label: "Catalog entry #33 (claim, evidence, references)", url: `${CATALOG}/33` },
      { label: "Reference structure: Eco29kI, PDB 3NIC", url: "https://www.rcsb.org/structure/3NIC" },
      { label: "Coral homolog model: AlphaFold DB A0A3M6UGL8", url: "https://alphafold.ebi.ac.uk/entry/A0A3M6UGL8" },
    ],
    structureId: null,
    reproduction: {
      pdbId: "3NIC",
      start: 0,
      end: 400,
      note: "Deterministic geometry check over the Eco29kI reference structure the catalytic-residue comparison is aligned to.",
    },
  },
  {
    id: "conj-34-animal-inteins",
    catalogId: 34,
    title: "Animal genomes contain self-splicing inteins that may move between transposons",
    claim:
      "Invertebrate animals across at least ten phyla carry inteins — self-splicing protein segments thought absent from animals — mostly inside Polinton transposon polymerases, with divergence patterns suggesting some move between Polinton copies.",
    poster: POSTER,
    sourceUrl: `${CATALOG}/34`,
    posterOutcome:
      "Anthropic reports five animal inteins self-splice in vitro (Dec 2026). Untested by us.",
    evidence: [
      { label: "Catalog entry #34 (claim, evidence, references)", url: `${CATALOG}/34` },
      { label: "Example assembly: Phyllidia flava GCA_964266695.1 (NCBI)", url: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCA_964266695.1/" },
    ],
    structureId: null,
    reproduction: null,
  },
  {
    id: "conj-22-shark-receptors",
    catalogId: 22,
    title: "Most shark smell receptors may belong to an overlooked GPR139-like family",
    claim:
      "Sharks, rays, and chimaeras carry hundreds to thousands of intact GPR139-like genes, and in shark nose tissue this family supplies the overwhelming majority of olfactory-receptor transcripts — possibly the real basis of shark smell.",
    poster: POSTER,
    sourceUrl: `${CATALOG}/22`,
    posterOutcome:
      "Catalog notes the University of Chicago is testing this. Untested by us.",
    evidence: [
      { label: "Catalog entry #22 (claim, evidence, references)", url: `${CATALOG}/22` },
      { label: "Zebra shark assembly GCF_030684315.1 (NCBI)", url: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCF_030684315.1/" },
      { label: "Cloudy catshark assembly GCF_047496885.1 (NCBI)", url: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCF_047496885.1/" },
    ],
    structureId: null,
    reproduction: null,
  },
  {
    id: "conj-25-linc03112",
    catalogId: 25,
    title: "A human 'noncoding' RNA may encode an ancient conserved peptide",
    claim:
      "An exon of the human noncoding RNA LINC03112 contains a 42-codon reading frame whose peptide is nearly unchanged across jawed vertebrates, including fish lineages that lost the neighboring gene it was thought to regulate.",
    poster: POSTER,
    sourceUrl: `${CATALOG}/25`,
    posterOutcome: null,
    evidence: [
      { label: "Catalog entry #25 (claim, evidence, references)", url: `${CATALOG}/25` },
      { label: "Locus: GRCh38 chrX:2,584,026–2,584,154 (Ensembl LINC03112)", url: "https://www.ensembl.org/Homo_sapiens/Gene/Summary?g=ENSG00000289007" },
    ],
    structureId: null,
    reproduction: null,
  },
  {
    id: "conj-26-rnase-l-religation",
    catalogId: 26,
    title: "Human cells may religate and translate mRNAs cut by the antiviral enzyme RNase L",
    claim:
      "After RNase L cuts cellular mRNAs twice, human cells may join the outer fragments back together, and ribosomes may translate across the new junctions — making peptides the genome does not encode.",
    poster: POSTER,
    sourceUrl: `${CATALOG}/26`,
    posterOutcome: null,
    evidence: [
      { label: "Catalog entry #26 (claim, evidence, references)", url: `${CATALOG}/26` },
      { label: "A549 RNA-seq project PRJNA510831 (NCBI SRA)", url: "https://www.ncbi.nlm.nih.gov/bioproject/PRJNA510831" },
    ],
    structureId: null,
    reproduction: null,
  },
  {
    id: "conj-29-viral-long-codons",
    catalogId: 29,
    title: "Viral tRNAs with two anticodon-like loops may read 8–16 nucleotides as one codon",
    claim:
      "Probable archaeal viruses carry gene inserts of 8–16 nucleotides where relatives have a single codon, alongside predicted tRNAs with two anticodon-like loops matching both ends of the insert — a codon defined by its boundaries, not a fixed length.",
    poster: POSTER,
    sourceUrl: `${CATALOG}/29`,
    posterOutcome: null,
    evidence: [
      { label: "Catalog entry #29 (claim, evidence, references)", url: `${CATALOG}/29` },
      { label: "Metagenome study PRJNA666620 (NCBI BioProject)", url: "https://www.ncbi.nlm.nih.gov/bioproject/PRJNA666620" },
    ],
    structureId: null,
    reproduction: null,
  },
  {
    id: "conj-38-hummingbird-mhc",
    catalogId: 38,
    title: "Hummingbirds may have lost MHC class I presentation and CD8 T cells",
    claim:
      "Eight hummingbird species share ancestral disruptions in B2M and both CD8 genes and lack detectable class I and TAP genes, while retaining the class II pathway — a major vertebrate defense apparently dispensable for over 20 million years.",
    poster: POSTER,
    sourceUrl: `${CATALOG}/38`,
    posterOutcome: null,
    evidence: [
      { label: "Catalog entry #38 (claim, evidence, references)", url: `${CATALOG}/38` },
      { label: "Anna's hummingbird assembly GCF_003957555.1 (NCBI)", url: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCF_003957555.1/" },
      { label: "Common swift reference assembly GCF_020740795.1 (NCBI)", url: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCF_020740795.1/" },
    ],
    structureId: null,
    reproduction: null,
  },
];

/* ------------------------------------------------------------------ */
/* Stage derivation — milestones are earned, never set                 */
/* ------------------------------------------------------------------ */

/**
 * A card's stage from the milestones its verified shards have
 * earned. The stage is the furthest milestone reached; a
 * card with no verified shard is a lead. (Critique and
 * grading have no shard type in this slice, so those stages
 * are reachable only when their job types land — the funnel
 * is shown whole and the gap is honest.)
 */
export function stageOf(earned: ReadonlySet<ConjectureStage>): ConjectureStage {
  let stage: ConjectureStage = "lead";
  for (const s of CONJECTURE_STAGES) {
    if (earned.has(s)) stage = s;
  }
  return stage;
}

/* ------------------------------------------------------------------ */
/* Reproduction shard — deterministic geometry over a real structure   */
/* ------------------------------------------------------------------ */

/** Structural minimum of pdb.ts's GenxStructure this module
 *  reads — kept local so this module stays dependency-free. */
export interface CaTraceStructure {
  chains: { id: string; ca: [number, number, number][] }[];
}

export interface ReproductionScore {
  pdbId: string;
  /** Residues actually covered by the clamped range. */
  residues: number;
  /** Radius of gyration of the slice, Å, rounded to 4 dp. */
  radiusGyration: number;
  /** FNV-1a hash of the slice's rounded coordinates, hex. */
  hash: string;
}

/** RCSB download URL for a PDB entry — the same source the
 *  bundled structures' provenance records (structureIndex). */
export function rcsbPdbUrl(pdbId: string): string {
  return `https://files.rcsb.org/download/${encodeURIComponent(pdbId)}.pdb`;
}

function fnv1aHex(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/**
 * The deterministic check: slice the concatenated Cα trace to
 * the spec's range (clamped to what the file carries) and
 * score its geometry. Pure arithmetic over parsed
 * coordinates — the same structure text always yields the
 * same score, on any device. Returns null when the range
 * covers no residues (nothing was checked; nothing pays).
 */
export function reproductionScore(
  structure: CaTraceStructure,
  spec: ReproductionSpec
): ReproductionScore | null {
  const trace: [number, number, number][] = [];
  for (const chain of structure.chains) {
    for (const ca of chain.ca) trace.push(ca);
  }
  const start = Math.max(0, Math.min(Math.floor(spec.start), trace.length));
  const end = Math.max(start, Math.min(Math.floor(spec.end), trace.length));
  const slice = trace.slice(start, end);
  if (slice.length === 0) return null;

  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const [x, y, z] of slice) {
    cx += x;
    cy += y;
    cz += z;
  }
  cx /= slice.length;
  cy /= slice.length;
  cz /= slice.length;
  let sq = 0;
  for (const [x, y, z] of slice) {
    sq += (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2;
  }
  const radiusGyration = Math.round(Math.sqrt(sq / slice.length) * 10000) / 10000;
  const coords = slice
    .map(([x, y, z]) => `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`)
    .join(";");
  return {
    pdbId: spec.pdbId,
    residues: slice.length,
    radiusGyration,
    hash: fnv1aHex(`${spec.pdbId}|${start}|${end}|${coords}`),
  };
}

/**
 * Verification is deterministic re-run match: a claimed score
 * counts only if an independent recomputation from the
 * structure produces the identical residue count, hash, and
 * radius of gyration. Anything else is a mismatch and pays
 * nothing.
 */
export function verifyReproduction(
  claimed: ReproductionScore,
  recomputed: ReproductionScore | null
): boolean {
  if (!recomputed) return false;
  return (
    claimed.pdbId === recomputed.pdbId &&
    claimed.residues === recomputed.residues &&
    claimed.hash === recomputed.hash &&
    Math.abs(claimed.radiusGyration - recomputed.radiusGyration) < 0.00005
  );
}

/** 1 Juice per 100 verified residues — structures.ts's
 *  RESIDUES_PER_JUICE formula, restated so this module stays
 *  dependency-free; the check script pins the two together. */
export const CONJECTURE_RESIDUES_PER_JUICE = 100;

export function reproductionJuice(residues: number): number {
  return Math.max(0, Math.floor(residues)) / CONJECTURE_RESIDUES_PER_JUICE;
}

/* ------------------------------------------------------------------ */
/* Novelty shard — find-or-refute, with citations or it didn't happen  */
/* ------------------------------------------------------------------ */

/** Posted terms for a verified novelty shard. */
export const NOVELTY_SHARD_JUICE = 1;

export type NoveltyVerdict = "already-known" | "no-prior-found";

export interface NoveltySubmission {
  verdict: NoveltyVerdict;
  /** DOI or URL of the paper/source. Required always:
   *  "already known" must carry the paper; "no prior found"
   *  must cite at least one source actually consulted. */
  citation: string;
  /** What was searched / how the citation bears on the claim. */
  note: string;
}

const DOI_RE = /^10\.\d{4,9}\/[^\s]+$/i;

/** Extract a bare DOI from a DOI or doi.org URL, else null. */
export function parseDoi(citation: string): string | null {
  const trimmed = citation.trim();
  const bare = trimmed.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
  return DOI_RE.test(bare) ? bare : null;
}

/** The URL whose resolution proves the citation exists:
 *  Crossref's record for a DOI, the URL itself otherwise.
 *  Null when the citation is neither. */
export function citationCheckUrl(citation: string): string | null {
  const doi = parseDoi(citation);
  if (doi) return `https://api.crossref.org/works/${encodeURIComponent(doi)}`;
  const trimmed = citation.trim();
  if (/^https?:\/\/[^\s]+\.[^\s]+$/i.test(trimmed)) return trimmed;
  return null;
}

/**
 * Validate a novelty submission's shape before any network
 * check. Returns the list of problems; empty means the
 * submission may proceed to citation resolution. Existence
 * of the citation is checked by the caller fetching
 * citationCheckUrl — a citation that does not resolve is
 * rejected there and pays nothing.
 */
export function validateNovelty(sub: NoveltySubmission): string[] {
  const problems: string[] = [];
  if (sub.verdict !== "already-known" && sub.verdict !== "no-prior-found") {
    problems.push("Pick a verdict: already known, or no prior found.");
  }
  if (!sub.citation.trim()) {
    problems.push(
      sub.verdict === "already-known"
        ? "“Already known” must carry the paper — add its DOI or URL."
        : "Cite at least one source you actually consulted (DOI or URL)."
    );
  } else if (!citationCheckUrl(sub.citation)) {
    problems.push("That citation is neither a DOI nor a resolvable URL.");
  }
  if (sub.note.trim().length < 12) {
    problems.push(
      sub.verdict === "already-known"
        ? "Say how the paper bears on the claim (a sentence is enough)."
        : "Say what you searched (a sentence is enough)."
    );
  }
  return problems;
}
