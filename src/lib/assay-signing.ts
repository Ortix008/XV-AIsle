/**
 * Ed25519 signing for /assay/<sku>.json.
 * ASSAY_SIGNING_PRIVATE_KEY stays on the server. When it is unset, preview and CI
 * use the documented ephemeral seed below and key_id xvaisle-assay-ephemeral-preview.
 * Never log the private key.
 */

import { createPrivateKey, createPublicKey, sign, verify, type KeyObject } from "node:crypto";

export const ASSAY_ALGORITHM = "Ed25519";
export const ASSAY_PRODUCTION_KEY_ID = "xvaisle-assay-2026";
export const ASSAY_EPHEMERAL_KEY_ID = "xvaisle-assay-ephemeral-preview";

/** Documented 32-byte preview seed. Used only when ASSAY_SIGNING_PRIVATE_KEY is unset. */
export const ASSAY_EPHEMERAL_SEED_HEX = "78766169736c652d61737361792d707265766965772d736565642d333262212121";

const PKCS8_ED25519_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");

export type AssayKeyMode = "configured" | "ephemeral-preview";

export type AssayPublicKeyDocument = {
  algorithm: typeof ASSAY_ALGORITHM;
  key_id: string;
  key_mode: AssayKeyMode;
  public_key: string;
  public_key_format: "spki-der-base64";
};

function privateKeyFromSeed(seed: Buffer) {
  return createPrivateKey({
    key: Buffer.concat([PKCS8_ED25519_PREFIX, seed]),
    format: "der",
    type: "pkcs8",
  });
}

function configuredPrivateKey() {
  const raw = process.env.ASSAY_SIGNING_PRIVATE_KEY?.trim();
  if (!raw) return null;
  if (raw.includes("BEGIN")) return createPrivateKey(raw);
  const der = Buffer.from(raw, "base64");
  if (der.length === 32) return privateKeyFromSeed(der);
  return createPrivateKey({ key: der, format: "der", type: "pkcs8" });
}

function signingMaterial(): { privateKey: KeyObject; keyId: string; keyMode: AssayKeyMode } {
  const configured = configuredPrivateKey();
  if (configured) {
    return { privateKey: configured, keyId: ASSAY_PRODUCTION_KEY_ID, keyMode: "configured" };
  }
  return {
    privateKey: privateKeyFromSeed(Buffer.from(ASSAY_EPHEMERAL_SEED_HEX, "hex")),
    keyId: ASSAY_EPHEMERAL_KEY_ID,
    keyMode: "ephemeral-preview",
  };
}

export function assayPublicKeyDocument(): AssayPublicKeyDocument {
  const { privateKey, keyId, keyMode } = signingMaterial();
  const publicKey = createPublicKey(privateKey);
  return {
    algorithm: ASSAY_ALGORITHM,
    key_id: keyId,
    key_mode: keyMode,
    public_key: publicKey.export({ type: "spki", format: "der" }).toString("base64"),
    public_key_format: "spki-der-base64",
  };
}

export function canonicalAssayJson(value: unknown) {
  return JSON.stringify(value);
}

export function signAssayPayload(payload: unknown) {
  const { privateKey, keyId, keyMode } = signingMaterial();
  const body = canonicalAssayJson(payload);
  const signature = sign(null, Buffer.from(body), privateKey).toString("base64");
  return { signature, key_id: keyId, key_mode: keyMode, algorithm: ASSAY_ALGORITHM };
}

export function verifyAssaySignature(payload: unknown, signature: string, publicKeyBase64: string) {
  const publicKey = createPublicKey({
    key: Buffer.from(publicKeyBase64, "base64"),
    format: "der",
    type: "spki",
  });
  return verify(null, Buffer.from(canonicalAssayJson(payload)), publicKey, Buffer.from(signature, "base64"));
}
