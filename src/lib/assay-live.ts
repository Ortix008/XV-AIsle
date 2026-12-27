/**
 * Live assay status, pause gate, and public signed documents.
 * Needs review stays buyable unless expiry, price drift, or a manual override pauses the SKU.
 */

import { pricedOwnStoreCents } from "./priced-own-store";
import { getDb } from "./server/db";
import {
  ASSAY_CHECKED_AT,
  ASSAY_KEY_PATH,
  ASSAY_PAUSED_CTA,
  ASSAY_PAUSED_STAMP,
  ASSAY_RECORDS,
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

function todayUtc(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

function expired(record: AssayRecord, now = new Date()) {
  const today = todayUtc(now);
  return (
    today > record.expiresAt.price_stock ||
    today > record.expiresAt.lead_time ||
    today > record.expiresAt.maker_materials_returns_safety
  );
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

export function assayPauseReason(sku: string, now = new Date()) {
  const record = assayRecordBySku(sku);
  if (!record) return null;
  if (assayManualOverride(sku)) return "manual";
  if (priceDrifted(record)) return "price-drift";
  if (expired(record, now)) return "expired";
  return null;
}

export function assayCheckoutPaused(sku: string | null | undefined, now = new Date()) {
  if (!sku) return false;
  return assayPauseReason(sku, now) != null;
}

export function assayLiveStatus(sku: string, now = new Date()): AssayLiveStatus | null {
  const record = assayRecordBySku(sku);
  if (!record) return null;
  if (assayCheckoutPaused(sku, now)) return "paused";
  return record.ledgerStatus;
}

export function assayCardView(sku: string, now = new Date()): AssayCardView | null {
  const record = assayRecordBySku(sku);
  if (!record) return null;
  const status = assayLiveStatus(sku, now) ?? record.ledgerStatus;
  const paused = status === "paused" || status === "re_verifying";
  const needsReview = record.ledgerStatus === "Needs review" || paused;
  return {
    sku,
    status,
    paused,
    pillClosed: needsReview ? "Needs review" : "Assay",
    pillOpen: needsReview ? "Needs review" : "Assay On",
    overlay: record.overlay,
    stamp: paused ? ASSAY_PAUSED_STAMP : record.overlay.stamp,
    assayPath: assayPath(sku),
    ctaPaused: ASSAY_PAUSED_CTA,
  };
}

export function assayPublicPayload(sku: string, now = new Date()) {
  const record = assayRecordBySku(sku);
  if (!record) return null;
  const status = assayLiveStatus(sku, now) ?? record.ledgerStatus;
  const overlay =
    status === "paused" ? { ...record.overlay, stamp: ASSAY_PAUSED_STAMP } : record.overlay;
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

export function signedAssayDocument(sku: string, now = new Date()) {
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

export function catalogAssayFields(sku: string, now = new Date()) {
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
