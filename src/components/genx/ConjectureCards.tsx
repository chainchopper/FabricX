/**
 * ConjectureCards — the conjecture section of The Fold's
 * board (Dec 17, 2026 slice).
 *
 * Alpha cards beside the bounty alpha cards: claim, poster
 * attribution, evidence links, funnel stage, and the two
 * shard actions this slice ships. A shard pays Juice only
 * when its verification passes HERE, stated plainly on the
 * card:
 *
 * - Reproduction: fetch the real structure from RCSB, parse
 *   it with pdb.ts, score the spec'd residue range; then
 *   fetch and score AGAIN and require an identical result
 *   (deterministic re-run match). Mismatch or network
 *   failure = no record, no Juice, and the card says why.
 * - Novelty: verdict + citation + note, validated by
 *   conjectures.validateNovelty, then the citation must
 *   actually resolve (Crossref for a DOI) before it counts.
 *
 * Seeds are Anthropic's public catalog entries, attributed,
 * stage "lead — untested by us" until this device verifies a
 * shard. Their own outcomes are stated separately.
 *
 * Powered by Nirvana
 */

import React, { useEffect, useState } from "react";
import { Linking, Pressable, Text, TextInput, View } from "react-native";
import {
  CONJECTURE_STAGES,
  NOVELTY_SHARD_JUICE,
  SEED_CONJECTURES,
  STAGE_LABEL,
  citationCheckUrl,
  parseDoi,
  rcsbPdbUrl,
  reproductionJuice,
  reproductionScore,
  stageOf,
  validateNovelty,
  verifyReproduction,
  type ConjectureCard,
  type NoveltyVerdict,
} from "../../genx/conjectures";
import {
  addConjectureRecord,
  earnedMilestones,
  ensureConjectureRecordsLoaded,
  getConjectureRecords,
  subscribeConjectureRecords,
  type ConjectureRecord,
} from "../../genx/conjectureStore";
import { settleConjectureJuice } from "../../genx/genxStore";
import { parsePdb } from "../../genx/pdb";
import { colors, radius, spacing } from "../../theme/tokens";

function ActionButton({
  label,
  onPress,
  disabled = false,
  primary = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <Pressable
      pointerEvents="auto"
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: primary ? colors.accent : "rgba(242,247,249,0.25)",
        backgroundColor: primary ? colors.accentDim : "transparent",
        opacity: disabled ? 0.45 : 1,
      }}
    >
      <Text
        style={{
          color: primary ? colors.accent : colors.text,
          fontSize: 12,
          fontWeight: "700",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function EvidenceLink({ label, url }: { label: string; url: string }) {
  return (
    <Pressable
      pointerEvents="auto"
      onPress={() => void Linking.openURL(url).catch(() => {})}
      accessibilityRole="link"
      accessibilityLabel={label}
      style={{ paddingVertical: 2 }}
    >
      <Text style={{ color: colors.accent, fontSize: 11 }}>↗ {label}</Text>
    </Pressable>
  );
}

async function fetchScore(card: ConjectureCard) {
  const spec = card.reproduction;
  if (!spec) return null;
  const res = await fetch(rcsbPdbUrl(spec.pdbId));
  if (!res.ok) throw new Error(`RCSB answered ${res.status} for ${spec.pdbId}`);
  const text = await res.text();
  const structure = parsePdb(text, {
    id: spec.pdbId,
    name: spec.pdbId,
    source: "rcsb",
  });
  return reproductionScore(structure, spec);
}

function Card({ card, records }: { card: ConjectureCard; records: ConjectureRecord[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [noveltyOpen, setNoveltyOpen] = useState(false);
  const [verdict, setVerdict] = useState<NoveltyVerdict>("no-prior-found");
  const [citation, setCitation] = useState("");
  const [searchNote, setSearchNote] = useState("");

  const earned = earnedMilestones(card.id, records);
  const stage = stageOf(earned);
  const mine = records.filter((r) => r.cardId === card.id);

  const runReproduction = async () => {
    if (!card.reproduction || busy) return;
    setBusy("reproduction");
    setNote(null);
    try {
      const claimed = await fetchScore(card);
      if (!claimed) {
        setNote("The structure carried no residues in the spec'd range — nothing checked, nothing paid.");
        return;
      }
      // Deterministic re-run: an independent fetch + parse +
      // score must reproduce the claim exactly.
      const recomputed = await fetchScore(card);
      if (!verifyReproduction(claimed, recomputed)) {
        setNote("Re-run did not match the first score — mismatch, no Juice. The structure may have changed upstream.");
        return;
      }
      const juice = reproductionJuice(claimed.residues);
      const record: ConjectureRecord = {
        id: `${card.id}:reproduction:${claimed.hash}`,
        cardId: card.id,
        kind: "reproduction",
        at: Date.now(),
        detail: `${claimed.pdbId} · ${claimed.residues} residues · Rg ${claimed.radiusGyration} Å · hash ${claimed.hash}`,
        juice,
      };
      const added = addConjectureRecord(record);
      if (!added) {
        setNote(`Already verified on this device (${record.detail}) — settled once, not paid twice.`);
        return;
      }
      settleConjectureJuice(record.id, juice);
      setNote(
        `Verified by deterministic re-run: ${record.detail}. +${juice.toFixed(2)} Juice to your ledger.`
      );
    } catch (e) {
      setNote(
        `Couldn't run the check (${e instanceof Error ? e.message : "network error"}) — nothing recorded, nothing paid.`
      );
    } finally {
      setBusy(null);
    }
  };

  const submitNovelty = async () => {
    if (busy) return;
    const problems = validateNovelty({ verdict, citation, note: searchNote });
    if (problems.length > 0) {
      setNote(problems[0]);
      return;
    }
    const checkUrl = citationCheckUrl(citation);
    if (!checkUrl) {
      setNote("That citation is neither a DOI nor a resolvable URL.");
      return;
    }
    setBusy("novelty");
    setNote(null);
    try {
      const res = await fetch(checkUrl, { method: "GET" });
      if (!res.ok) {
        setNote(`The citation didn't resolve (${res.status}) — rejected, no Juice. Check the DOI/URL.`);
        return;
      }
      const doi = parseDoi(citation);
      const fingerprint = (doi ?? citation.trim().toLowerCase()).replace(
        /[^a-z0-9]+/g,
        "-"
      );
      const record: ConjectureRecord = {
        id: `${card.id}:novelty:${verdict}:${fingerprint}`,
        cardId: card.id,
        kind: "novelty",
        at: Date.now(),
        detail: `${verdict === "already-known" ? "Already known" : "No prior found"} · ${citation.trim()} · ${searchNote.trim()}`,
        juice: NOVELTY_SHARD_JUICE,
      };
      const added = addConjectureRecord(record);
      if (!added) {
        setNote("That exact novelty record already exists on this device — settled once, not paid twice.");
        return;
      }
      settleConjectureJuice(record.id, NOVELTY_SHARD_JUICE);
      setNote(
        `Citation resolved and recorded. +${NOVELTY_SHARD_JUICE.toFixed(1)} Juice to your ledger.`
      );
      setNoveltyOpen(false);
    } catch {
      setNote("Couldn't verify the citation from this device (network/CORS) — nothing recorded, nothing paid.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: "rgba(167,139,250,0.4)",
        borderRadius: radius.card,
        backgroundColor: "rgba(2,8,23,0.82)",
        padding: spacing.sm + 2,
        gap: 5,
      }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm }}>
        <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700", flexShrink: 1 }}>
          {card.title}
        </Text>
        <Text style={{ color: colors.ghost, fontSize: 10, fontWeight: "700" }}>
          {STAGE_LABEL[stage]}
        </Text>
      </View>
      <Text style={{ color: colors.textDim, fontSize: 11, lineHeight: 15 }}>
        {card.claim}
      </Text>
      <Text style={{ color: colors.textDim, fontSize: 10 }}>
        Posted by {card.poster}
        {card.catalogId !== null ? ` · catalog #${card.catalogId}` : ""} · lead,
        untested by us
      </Text>
      {card.posterOutcome ? (
        <Text style={{ color: colors.textDim, fontSize: 10, lineHeight: 14 }}>
          {card.posterOutcome}
        </Text>
      ) : null}
      {/* The funnel, whole: earned stages lit, the rest dim —
          critique/grade have no shard type yet and say so by
          staying dim until their job types land. */}
      <View style={{ flexDirection: "row", gap: 4, flexWrap: "wrap" }}>
        {CONJECTURE_STAGES.map((s) => {
          const lit = s === "lead" || earned.has(s);
          return (
            <Text
              key={s}
              style={{
                color: lit ? colors.ghost : colors.textDim,
                fontSize: 9,
                fontWeight: "700",
                opacity: lit ? 1 : 0.55,
              }}
            >
              {STAGE_LABEL[s]}
              {s !== "graded" ? " →" : ""}
            </Text>
          );
        })}
      </View>
      <View style={{ gap: 1 }}>
        {card.evidence.map((ev) => (
          <EvidenceLink key={ev.url + ev.label} label={ev.label} url={ev.url} />
        ))}
      </View>
      {mine.length > 0 ? (
        <View style={{ gap: 2 }}>
          {mine.map((r) => (
            <Text key={r.id} style={{ color: colors.accent, fontSize: 10, lineHeight: 14 }}>
              ✓ {r.kind === "reproduction" ? "Reproduced" : "Novelty-checked"} on
              this device · {r.detail} · +{r.juice.toFixed(2)} Juice
            </Text>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", marginTop: 3 }}>
        {card.reproduction ? (
          <ActionButton
            label={
              busy === "reproduction"
                ? "Running the check…"
                : `Run reproduction shard (${card.reproduction.pdbId})`
            }
            primary
            disabled={busy !== null}
            onPress={() => void runReproduction()}
          />
        ) : null}
        <ActionButton
          label={noveltyOpen ? "Close novelty shard" : "Novelty shard"}
          disabled={busy !== null}
          onPress={() => setNoveltyOpen((o) => !o)}
        />
      </View>
      {!card.reproduction ? (
        <Text style={{ color: colors.textDim, fontSize: 10 }}>
          No deterministic structure check spec'd for this card yet — the
          novelty shard is its open job.
        </Text>
      ) : (
        <Text style={{ color: colors.textDim, fontSize: 10 }}>
          {card.reproduction.note} Pays 1 Juice per 100 verified residues,
          only on a deterministic re-run match.
        </Text>
      )}
      {noveltyOpen ? (
        <View style={{ gap: 6, marginTop: 2 }}>
          <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
            <ActionButton
              label="No prior found"
              primary={verdict === "no-prior-found"}
              onPress={() => setVerdict("no-prior-found")}
            />
            <ActionButton
              label="Already known"
              primary={verdict === "already-known"}
              onPress={() => setVerdict("already-known")}
            />
          </View>
          <TextInput
            value={citation}
            onChangeText={setCitation}
            placeholder={
              verdict === "already-known"
                ? "The paper's DOI or URL (required)"
                : "A source you consulted — DOI or URL (required)"
            }
            placeholderTextColor={colors.textDim}
            autoCapitalize="none"
            autoCorrect={false}
            style={{
              color: colors.text,
              fontSize: 16,
              borderWidth: 1,
              borderColor: colors.line,
              borderRadius: radius.card,
              paddingVertical: 8,
              paddingHorizontal: 10,
            }}
          />
          <TextInput
            value={searchNote}
            onChangeText={setSearchNote}
            placeholder={
              verdict === "already-known"
                ? "How the paper bears on the claim"
                : "What you searched"
            }
            placeholderTextColor={colors.textDim}
            autoCapitalize="sentences"
            style={{
              color: colors.text,
              fontSize: 16,
              borderWidth: 1,
              borderColor: colors.line,
              borderRadius: radius.card,
              paddingVertical: 8,
              paddingHorizontal: 10,
            }}
          />
          <ActionButton
            label={
              busy === "novelty"
                ? "Checking the citation…"
                : `Submit novelty shard · ${NOVELTY_SHARD_JUICE.toFixed(1)} Juice if it resolves`
            }
            primary
            disabled={busy !== null}
            onPress={() => void submitNovelty()}
          />
        </View>
      ) : null}
      {note ? (
        <Text style={{ color: colors.textDim, fontSize: 10, lineHeight: 14 }}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

export default function ConjectureCards() {
  const [records, setRecords] = useState<ConjectureRecord[]>(() =>
    getConjectureRecords()
  );
  useEffect(() => {
    void ensureConjectureRecordsLoaded();
    return subscribeConjectureRecords(() =>
      setRecords([...getConjectureRecords()])
    );
  }, []);
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={{ color: colors.text, fontSize: 11, fontWeight: "700" }}>
        CONJECTURES — LEADS TO CHECK
      </Text>
      <Text style={{ color: colors.textDim, fontSize: 10, lineHeight: 14 }}>
        Seeded from Anthropic's public Claude Conjectures catalog, with
        attribution. Checking them here is Fabric's work; the leads are
        theirs. Juice pays only on verified shards.
      </Text>
      {SEED_CONJECTURES.map((card) => (
        <Card key={card.id} card={card} records={records} />
      ))}
    </View>
  );
}
