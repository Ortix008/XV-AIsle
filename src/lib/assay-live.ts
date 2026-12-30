/**
 * Live assay status, pause gate, and public signed documents.
 * Needs review stays buyable unless a stamp is more than 72 hours past expiry,
 * the live price drifts, or a manual override pauses the SKU.
 */

import { agentCatalogItems } from "./agent-catalog";
import { ELAVERIX_RUSH_ASSAY_APPEND } from "./elaverix";
import { isElaverixSku } from "./elaverix-ids";
import { pricedOwnStoreCents } from "./priced-own-store";
import { getDb } from "./server/db";
import { elaverixRushEnabled } from "./server/elaverix-shelf";
import {
  ASSAY_CHECKED_AT,
  ASSAY_KEY_PATH,
  ASSAY_CHECKED_ON,
  ASSAY_PAUSED_CTA,
  ASSAY_PAUSED_STAMP,
  ASSAY_RECORDS,
  ASSAY_REVERIFY_GRACE_MS,
  assayReverifyStamp,
  assayPath,
  assayRecordBySku,
  type AssayLiveStatus,
  type AssayRecord,
} from "./assay-records";
import type { AssayCardView } from "./assay-card";
import { assayPublicKeyDocument, signAssayPayload } from "./assay-signing";

export type { AssayCardView };

export type AssayOverrideRow = {
  sku: string;
  paused: number;
  reason: string | null;
};

let assayClockNow: Date | null = null;

/** Test-only clock so expiry windows can be checked without waiting. */
export function setAssayClockForTests(now: Date | null) {
  assayClockNow = now;
}

function assayNow(now?: Date) {
  return now ?? assayClockNow ?? new Date();
}

/** Date-only stamps stay valid through that UTC day. Timed stamps expire at that instant. */
function expiryInstantMs(stamp: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(stamp)) {
    return Date.parse(`${stamp}T00:00:00.000Z`) + 24 * 60 * 60 * 1000;
  }
  return Date.parse(stamp);
}

function expiresAtMs(record: AssayRecord) {
  return Math.min(
    expiryInstantMs(record.expiresAt.price_stock),
    expiryInstantMs(record.expiresAt.lead_time),
    expiryInstantMs(record.expiresAt.maker_materials_returns_safety),
  );
}

function expiryPhase(record: AssayRecord, now = assayNow()) {
  const start = expiresAtMs(record);
  const t = now.getTime();
  if (t < start) return "fresh" as const;
  if (t < start + ASSAY_REVERIFY_GRACE_MS) return "grace" as const;
  return "stale" as const;
}

export function assayPriceDrifted(sku: string, liveCents = pricedOwnStoreCents(sku)) {
  const record = assayRecordBySku(sku);
  if (!record) return false;
  return liveCents == null || liveCents !== record.priceCents;
}

function priceDrifted(record: AssayRecord) {
  return assayPriceDrifted(record.sku);
}

function readOverride(sku: string): AssayOverrideRow | null {
  try {
    const row = getDb()
      .prepare("SELECT sku, paused, reason FROM assay_overrides WHERE sku = ?")
      .get(sku) as AssayOverrideRow | undefined;
    return row ?? null;
  } catch {
    return null;
  }
}

export function assayManualOverride(sku: string) {
  const row = readOverride(sku);
  return Boolean(row && row.paused === 1);
}

export function assayPauseReason(sku: string, now?: Date) {
  const record = assayRecordBySku(sku);
  if (!record) return null;
  const at = assayNow(now);
  if (assayManualOverride(sku)) return "manual";
  if (priceDrifted(record)) return "price-drift";
  if (expiryPhase(record, at) === "stale") return "expired";
  return null;
}

export function assayCheckoutPaused(sku: string | null | undefined, now?: Date) {
  if (!sku) return false;
  return assayPauseReason(sku, now) != null;
}

export function assayLiveStatus(sku: string, now?: Date): AssayLiveStatus | null {
  const record = assayRecordBySku(sku);
  if (!record) return null;
  const at = assayNow(now);
  if (assayCheckoutPaused(sku, at)) return "paused";
  if (expiryPhase(record, at) === "grace") return "re_verifying";
  return record.ledgerStatus;
}

/** Shopper-facing label for the live assay status. */
export function assayStatusLabel(status: AssayLiveStatus) {
  switch (status) {
    case "VERIFIED":
      return "VERIFIED";
    case "Needs review":
      return "Needs review";
    case "re_verifying":
      return "Re-verifying";
    case "paused":
      return "Paused";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

export type AssayIndexRow = {
  sku: string;
  title: string;
  status: AssayLiveStatus;
  statusLabel: ReturnType<typeof assayStatusLabel>;
  shopPath: string;
  assayHref: string;
};

/** Live InStock assay rows from the same catalog items that feed /catalog.json. */
export function assayIndexRows(now?: Date): AssayIndexRow[] {
  const inStock = new Set(
    agentCatalogItems()
      .filter((item) => item.availability === "InStock")
      .map((item) => item.sku),
  );
  return ASSAY_RECORDS.filter((record) => inStock.has(record.sku)).map((record) => {
    const status = assayLiveStatus(record.sku, now) ?? record.ledgerStatus;
    return {
      sku: record.sku,
      title: record.title,
      status,
      statusLabel: assayStatusLabel(status),
      shopPath: `/shop/${record.sku}`,
      assayHref: assayPath(record.sku),
    };
  });
}

function liveStamp(record: AssayRecord, status: AssayLiveStatus) {
  if (status === "paused") return ASSAY_PAUSED_STAMP;
  if (status === "re_verifying") return assayReverifyStamp(record.checkedAt.slice(0, 10) || ASSAY_CHECKED_ON);
  return record.overlay.stamp;
}

function rushAssayOn() {
  try {
    return elaverixRushEnabled(getDb());
  } catch {
    return false;
  }
}

/** Apply live rush copy before signing so the JSON and displayed ledger match. */
export function assayLiveRecord(sku: string): AssayRecord | undefined {
  const record = assayRecordBySku(sku);
  if (!record) return undefined;
  if (!isElaverixSku(sku) || !rushAssayOn()) return record;
  return {
    ...record,
    leadTime: `${record.leadTime}${ELAVERIX_RUSH_ASSAY_APPEND}`,
    ledger: {
      ...record.ledger,
      timing: `${record.ledger.timing}${ELAVERIX_RUSH_ASSAY_APPEND}`,
    },
  };
}

export function assayCardView(sku: string, now?: Date): AssayCardView | null {
  const record = assayRecordBySku(sku);
  if (!record) return null;
  const status = assayLiveStatus(sku, now) ?? record.ledgerStatus;
  const paused = status === "paused";
  const needsReview = record.ledgerStatus === "Needs review" || paused || status === "re_verifying";
  const stamp = liveStamp(record, status);
  return {
    sku,
    status,
    paused,
    pillClosed: needsReview ? "Needs review" : "Assay",
    pillOpen: needsReview ? "Needs review" : "Assay On",
    overlay: stamp === record.overlay.stamp ? record.overlay : { ...record.overlay, stamp },
    stamp,
    assayPath: assayPath(sku),
    ctaPaused: ASSAY_PAUSED_CTA,
  };
}

export function assayPublicPayload(sku: string, now?: Date) {
  const record = assayLiveRecord(sku);
  if (!record) return null;
  const status = assayLiveStatus(sku, now) ?? record.ledgerStatus;
  const stamp = liveStamp(record, status);
  const overlay = stamp === record.overlay.stamp ? record.overlay : { ...record.overlay, stamp };
  return {
    sku: record.sku,
    title: record.title,
    status,
    ledger_status: record.ledgerStatus,
    needs_review_reasons: [...record.needsReviewReasons],
    maker: record.maker,
    ship_from: record.shipFrom,
    materials: record.materials,
    dimensions: record.dimensions,
    price_cents: record.priceCents,
    shipping_included: record.shippingIncluded,
    lead_time: record.leadTime,
    return_window: record.returnWindow,
    return_address_confirmed: record.returnAddressConfirmed,
    prop65_cpsc_status: record.prop65CpscStatus,
    checked_at: record.checkedAt,
    expires_at: record.expiresAt,
    overlay,
    ledger: record.ledger,
    assay_url: assayPath(record.sku),
    key_url: ASSAY_KEY_PATH,
  };
}

export function signedAssayDocument(sku: string, now?: Date) {
  const payload = assayPublicPayload(sku, now);
  if (!payload) return null;
  const signed = signAssayPayload(payload);
  return {
    ...payload,
    algorithm: signed.algorithm,
    key_id: signed.key_id,
    key_mode: signed.key_mode,
    signature: signed.signature,
  };
}

export function catalogAssayFields(sku: string, now?: Date) {
  const record = assayRecordBySku(sku);
  if (!record) return null;
  return {
    assayUrl: assayPath(sku),
    assayStatus: assayLiveStatus(sku, now) ?? record.ledgerStatus,
    checkedAt: record.checkedAt || ASSAY_CHECKED_AT,
    expiresAt: record.expiresAt.price_stock,
  };
}

export function catalogAssayKeyUrl() {
  return ASSAY_KEY_PATH;
}

export function assayKeyDocument() {
  return assayPublicKeyDocument();
}

export function assayRecordCount() {
  return ASSAY_RECORDS.length;
}
