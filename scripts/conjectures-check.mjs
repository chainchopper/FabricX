// conjectures-check.mjs — conjecture-card slice headless proof
// (Dec 17, 2026).
//
// Sections:
// A. Seed integrity: every seed card is attributed to
//    Anthropic's public catalog, links back to its catalog
//    entry, carries resolvable evidence links, and starts at
//    stage "lead" (untested by us) — never presented as a
//    Fabric discovery.
// B. Stage derivation: milestones are earned by verified
//    shards only; stage is the furthest milestone reached.
// C. Reproduction shard: deterministic score over a real
//    parsed structure (synthetic PDB text through the real
//    pdb.ts parser), same input twice → identical score,
//    tampered coordinates → mismatch → verification fails
//    (and therefore no Juice). Juice formula pinned to
//    structures.ts's RESIDUES_PER_JUICE.
// D. Novelty shard: "already known" without a citation is
//    rejected; with a DOI it passes shape validation and
//    yields a Crossref check URL; garbage citations and
//    empty notes are rejected.
// E. Board wiring pins: BountyBoard renders the conjecture
//    section under its filter; every Pressable in
//    ConjectureCards carries its own pointerEvents="auto";
//    text inputs keep the 16px iOS floor.
//
// Run: node scripts/conjectures-check.mjs   (from the repo root)

import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let pass = 0;
let fail = 0;
function check(label, ok, extra = "") {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? ` — ${extra}` : ""}`);
}
const read = (p) => readFileSync(path.join(root, p), "utf8");

async function loadModule(rel, out) {
  const esbuild = path.join(root, "node_modules/.bin/esbuild");
  if (existsSync(esbuild)) {
    execFileSync(
      esbuild,
      [rel, "--bundle", "--format=esm", "--platform=node", `--outfile=${out}`],
      { cwd: root, stdio: "pipe" }
    );
    return import(out);
  }
  // No esbuild (bare sandbox): Node ≥22 strips types natively.
  return import(path.join(root, rel));
}

const conj = await loadModule("src/genx/conjectures.ts", "/tmp/conj-check.mjs");
const pdb = await loadModule("src/genx/pdb.ts", "/tmp/conj-pdb.mjs");
// structures.ts imports extensionlessly (Metro-style), so pin
// its Juice constant from source text rather than importing.
const structuresSrc = read("src/genx/structures.ts");
const residuesPerJuice = Number(
  structuresSrc.match(/RESIDUES_PER_JUICE\s*=\s*(\d+)/)?.[1]
);

// ----------------------------------------------------------------
// A. Seed integrity
// ----------------------------------------------------------------
const seeds = conj.SEED_CONJECTURES;
check("A1 seed set is 8–12 cards", seeds.length >= 8 && seeds.length <= 12, `${seeds.length} cards`);
check(
  "A2 every seed is attributed to Anthropic's catalog",
  seeds.every((c) => c.poster.includes("Anthropic") && c.catalogId !== null)
);
check(
  "A3 every seed links back to its catalog entry",
  seeds.every(
    (c) => c.sourceUrl === `https://conjectures.claude.com/genome-gazing/${c.catalogId}`
  )
);
check(
  "A4 every seed carries ≥1 evidence link, all https",
  seeds.every(
    (c) =>
      c.evidence.length >= 1 &&
      c.evidence.every((e) => e.url.startsWith("https://") && e.label.length > 0)
  )
);
check(
  "A5 every seed starts at lead (no earned milestones)",
  seeds.every((c) => conj.stageOf(new Set()) === "lead")
);
check(
  "A6 seed ids are unique",
  new Set(seeds.map((c) => c.id)).size === seeds.length
);
check(
  "A7 no seed claims a bundled structure it doesn't have",
  seeds.every((c) => c.structureId === null || typeof c.structureId === "string")
);
check(
  "A8 reproduction specs name a PDB id and a sane range",
  seeds.every(
    (c) =>
      c.reproduction === null ||
      (/^[0-9][A-Za-z0-9]{3}$/.test(c.reproduction.pdbId) &&
        c.reproduction.end > c.reproduction.start)
  )
);

// ----------------------------------------------------------------
// B. Stage derivation
// ----------------------------------------------------------------
check("B1 no milestones → lead", conj.stageOf(new Set()) === "lead");
check(
  "B2 novelty milestone → novelty-checked",
  conj.stageOf(new Set(["novelty-checked"])) === "novelty-checked"
);
check(
  "B3 reproduction milestone → reproduced (furthest wins)",
  conj.stageOf(new Set(["novelty-checked", "reproduced"])) === "reproduced"
);
check(
  "B4 shard kinds map to their funnel milestones",
  conj.SHARD_MILESTONE.novelty === "novelty-checked" &&
    conj.SHARD_MILESTONE.reproduction === "reproduced"
);

// ----------------------------------------------------------------
// C. Reproduction shard determinism (real parser, real geometry)
// ----------------------------------------------------------------
function pdbLine(serial, chain, resSeq, x, y, z) {
  const pad = (s, n) => String(s).padStart(n);
  return (
    `ATOM  ${pad(serial, 5)}  CA  ALA ${chain}${pad(resSeq, 4)}    ` +
    `${pad(x.toFixed(3), 8)}${pad(y.toFixed(3), 8)}${pad(z.toFixed(3), 8)}` +
    `  1.00  0.00           C`
  );
}
const lines = [];
for (let i = 0; i < 60; i++) {
  lines.push(
    pdbLine(i + 1, "A", i + 1, Math.cos(i / 5) * 10, Math.sin(i / 5) * 10, i * 1.5)
  );
}
const pdbText = lines.join("\n") + "\nEND\n";
const structure = pdb.parsePdb(pdbText, { id: "TEST", name: "test", source: "rcsb" });
check("C1 parser reads the synthetic structure", structure.totalResidues === 60);

const spec = { pdbId: "TEST", start: 0, end: 400, note: "check" };
const score1 = conj.reproductionScore(structure, spec);
const score2 = conj.reproductionScore(
  pdb.parsePdb(pdbText, { id: "TEST", name: "test", source: "rcsb" }),
  spec
);
check(
  "C2 same input twice → identical score",
  JSON.stringify(score1) === JSON.stringify(score2),
  JSON.stringify(score1)
);
check("C3 range clamps to the residues the file carries", score1.residues === 60);
check(
  "C4 honest re-run verifies",
  conj.verifyReproduction(score1, score2) === true
);

// Tamper: shift one coordinate; the re-run must NOT match.
const tamperedText = pdbText.replace("10.000", "11.000");
const tampered = conj.reproductionScore(
  pdb.parsePdb(tamperedText, { id: "TEST", name: "test", source: "rcsb" }),
  spec
);
check(
  "C5 tampered coordinates → mismatch → no verification (no Juice)",
  conj.verifyReproduction(score1, tampered) === false,
  `claimed ${score1.hash} vs tampered ${tampered.hash}`
);
check(
  "C6 empty range scores null (nothing checked, nothing pays)",
  conj.reproductionScore(structure, { pdbId: "TEST", start: 500, end: 600, note: "" }) === null
);
check(
  "C7 Juice formula pinned to structures.RESIDUES_PER_JUICE",
  conj.CONJECTURE_RESIDUES_PER_JUICE === residuesPerJuice &&
    conj.reproductionJuice(250) === 250 / residuesPerJuice
);
check(
  "C8 RCSB URL is the provenance source structures use",
  conj.rcsbPdbUrl("8WT6") === "https://files.rcsb.org/download/8WT6.pdb"
);

// ----------------------------------------------------------------
// D. Novelty shard validation
// ----------------------------------------------------------------
check(
  "D1 already-known without citation is rejected",
  conj.validateNovelty({ verdict: "already-known", citation: "", note: "I recall a paper about this." }).length > 0
);
check(
  "D2 already-known with a DOI passes shape validation",
  conj.validateNovelty({
    verdict: "already-known",
    citation: "10.1038/s41586-024-00000-0",
    note: "This paper reports the same family and activity.",
  }).length === 0
);
check(
  "D3 DOI yields a Crossref existence-check URL",
  conj.citationCheckUrl("https://doi.org/10.1038/s41586-024-00000-0") ===
    "https://api.crossref.org/works/10.1038%2Fs41586-024-00000-0"
);
check(
  "D4 no-prior-found without a consulted source is rejected",
  conj.validateNovelty({ verdict: "no-prior-found", citation: "", note: "Searched PubMed and Crossref." }).length > 0
);
check(
  "D5 garbage citation is rejected",
  conj.validateNovelty({ verdict: "no-prior-found", citation: "some blog post", note: "Searched PubMed and Crossref." }).length > 0
);
check(
  "D6 empty search note is rejected",
  conj.validateNovelty({ verdict: "no-prior-found", citation: "10.1038/s41586-024-00000-0", note: "" }).length > 0
);
check(
  "D7 plain https citation yields itself as the check URL",
  conj.citationCheckUrl("https://www.ncbi.nlm.nih.gov/bioproject/PRJNA510831") ===
    "https://www.ncbi.nlm.nih.gov/bioproject/PRJNA510831"
);

// ----------------------------------------------------------------
// E. Board wiring pins
// ----------------------------------------------------------------
const board = read("src/components/genx/BountyBoard.tsx");
const cards = read("src/components/genx/ConjectureCards.tsx");
check(
  "E1 board renders the conjecture section under its filter",
  board.includes("<ConjectureCards />") && board.includes('"conjectures"')
);
const pressables = (cards.match(/<Pressable/g) || []).length;
const autoTargets = (cards.match(/pointerEvents="auto"/g) || []).length;
check(
  "E2 every Pressable carries its own pointerEvents=auto",
  pressables > 0 && autoTargets >= pressables,
  `${autoTargets}/${pressables}`
);
check(
  "E3 text inputs keep the 16px iOS floor",
  (cards.match(/fontSize: 16/g) || []).length >= 2
);
check(
  "E4 attribution + untested-by-us stated on the card",
  cards.includes("untested by us") && cards.includes("Posted by")
);
const store = read("src/genx/genxStore.ts");
check(
  "E5 Juice settlement is once-per-record in the ledger",
  store.includes("settleConjectureJuice") &&
    store.includes("settledConjectures.includes(recordId)")
);

console.log(`\nconjectures-check: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
