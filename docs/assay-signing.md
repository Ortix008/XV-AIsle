# Assay signing

`GET /assay/<sku>.json` is signed with Ed25519 through Node `node:crypto`.

Set `ASSAY_SIGNING_PRIVATE_KEY` on the server only. Accepted shapes: PKCS8 PEM, base64 PKCS8 DER, or a base64 32-byte seed. Never commit or log this value.

When the variable is unset, preview and CI use the documented ephemeral seed in `src/lib/assay-signing.ts`. That mode sets `key_id` to `xvaisle-assay-ephemeral-preview` and `key_mode` to `ephemeral-preview`.

`GET /.well-known/xvaisle-assay-key.json` returns the matching public key, `key_id`, and algorithm so callers can verify a signature.

Verify by removing `signature`, `algorithm`, `key_id`, and `key_mode` from the assay JSON, serializing the remaining object with `JSON.stringify`, and checking the Ed25519 signature against the published public key.
