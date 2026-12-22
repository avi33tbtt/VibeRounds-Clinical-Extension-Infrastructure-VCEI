# Publisher signing (design, not built)

Checksums show a file matches its manifest. They do not show who wrote the manifest.

## What is signed
- The exact bytes of a package's `manifest.json`. It already lists the sha256 and size of every file.
- The manifest must hold `id` and `version`, so a signature cannot be moved to another package.

## Signature file
`fhir/forms/<id>/manifest.sig.json`:

```json
{ "alg": "ECDSA-P256-SHA256", "keyId": "<sha256 of the public key, SPKI DER>", "signature": "<base64>" }
```

ECDSA P-256 is in WebCrypto in current browsers and in Node, so no library is needed.

## Keys and trust
- The private key is made and kept by the publisher, outside Studio, the repository and CI.
- Each app ships its own `trusted-publishers.json`: keyId, public key, name, allowed package id prefix, revoked date.
- Trust never comes from the Marketplace itself: whoever can change a package there could change the key too.
- Rotation: add the new key in an app release, then revoke the old one.

## Checks on install, in order
1. keyId is trusted and not revoked.
2. The package id matches the publisher's prefix.
3. The signature verifies over the manifest bytes.
4. Every file matches the manifest.
5. The version is not lower than the installed one.

Any failure refuses the whole package. Unsigned packages install only as visibly marked drafts, and never from third parties.

## What it does not do
A signature says who published, not that the content is clinically right. Review status stays separate.
