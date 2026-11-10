# Guided Lab 2 — Privacy Audit

## Project
Online Service Portal

## Contract
`AnchorRegistry.sol`

## Network
DIDLab Testnet — Chain ID 252501

## Purpose

The AnchorRegistry contract stores verifiable commitments to encrypted provider-verification credentials without publishing the original credential contents on the blockchain.

## On-Chain Privacy Audit

| Field | Blockchain exposure | Privacy risk | Verdict |
|---|---|---|---|
| recordId | Transaction calldata, mapping key, event topic | Could identify a person if derived from personal information | Acceptable only with non-personal identifiers |
| digest | Transaction calldata, contract storage, event data | SHA-256 of encrypted content; does not directly expose the credential | Acceptable |
| cid | Transaction calldata, contract storage, event data | Publicly identifies the encrypted IPFS object | Acceptable while encryption and key confidentiality are maintained |
| submitter | Contract storage, event topic | Wallet address may be linked to an individual or organization | Acceptable with acknowledged linkability |
| submittedAt | Contract storage | Reveals submission time and activity patterns | Acceptable |
| verifier | Contract storage, event topic | Wallet address may identify the verifying party | Acceptable with acknowledged linkability |
| verifiedAt | Contract storage | Reveals verification time | Acceptable |
| Role identifiers | Contract constants and authorization logic | Reveal permission categories, not personal information | Acceptable |
| Role assignments and administrator addresses | AccessControl storage, transaction calldata, events | Publicly expose authorization relationships | Acceptable with governance and privacy safeguards |

## Off-Chain Data

The provider-verification credential is stored in encrypted form using AES-256-GCM through DIDLab Secure IPFS.

The original plaintext credential, original filename, encryption key, and recovery bundle are not stored in the AnchorRegistry contract.

## Record Identifier Design

Record identifiers must not be derived from names, email addresses, government IDs, or other personal identifiers, even when hashed.

For this lab, the identifiers were not derived from personal information. Production records should use randomly generated identifiers.

## Authorization and Accountability

The contract uses OpenZeppelin AccessControl with three relevant roles:

- DEFAULT_ADMIN_ROLE: manages role assignments.
- SUBMITTER_ROLE: anchors encrypted credential commitments.
- VERIFIER_ROLE: verifies records submitted by another wallet.

The contract prevents self-verification and requires the caller to possess the appropriate role.

The administrator's authority is a governance risk because the administrator can manage role membership. A production deployment should consider multisignature administration and carefully controlled role assignments.

## Privacy Conclusion

The contract does not publish the plaintext provider-verification credential. It stores a SHA-256 commitment to encrypted content, its IPFS CID, and authorization-related metadata.

The main remaining privacy risks are public wallet-address linkability, activity timestamps, and the permanent association between an encrypted object and its submitter.

The design is suitable for the lab's demonstration using non-sensitive test credentials, provided record identifiers remain non-personal and encryption keys and recovery bundles remain private.