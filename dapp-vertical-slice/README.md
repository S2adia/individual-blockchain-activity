# DApp Vertical Slice — ServicePortal

## Individual activity

- Student: Sadia Alam
- Team: Team MS
- Original developers: Sadia Alam and Maisha Islam
- Live application: https://teamms.didlab.org
- Team repository: https://github.com/Mai1sha/Blockchain-project
- Individual repository: https://github.com/S2adia/individual-blockchain-activity
- Original source snapshot: `bc4b66c4c6f10f37a72c37adb565680b6ccf6622`

## Overview

ServicePortal is a blockchain-based service marketplace that allows clients to engage verified providers and fund service agreements through smart contract escrow. This activity demonstrates wallet connectivity, network validation, live contract reads, transaction execution, event-driven updates and failure handling.

## Network

- Network: DIDLab
- Chain ID: 252501
- RPC: https://eth.didlab.org
- Explorer: https://explorer.didlab.org

## Reproducing the activity

From the `dapp-vertical-slice` directory, install dependencies and run the smart contract tests:

```bash
npm ci
npx hardhat test
```

Observed result: **61 passing tests, 0 failures (709 ms)**.

To run the Next.js frontend locally:

```bash
cd blockchain_folder_2
npm ci
npm run dev
```

Open http://localhost:3000 and connect MetaMask to DIDLab. Backend-dependent features may require Supabase configuration. Use the environment templates and never commit credentials or private keys.

## Blockchain evidence

The interface reads escrow state using `lastEngagementId()` and `getEngagement()`. It monitors contract events, including `EngagementCreated`, and refreshes state from the chain. Transaction status is determined using the transaction receipt rather than the button click alone.

| Field | Successful transaction | Reverted transaction |
| --- | --- | --- |
| Function | `createEngagement` | `createEngagement` |
| Block | 8307189 | 8307638 |
| Gas used | 147781 | 28780 |
| Outcome | Engagement #10 funded with 0.01 TRUST | No new engagement; gas consumed |

- Successful transaction hash: `0x8595205721c06d1a7511f879899a80545abb57fb3f92f852b29dbae0be8a449c`
- Reverted transaction hash: `0x031f875cd759af7125f24608fcddc02703dad86fdcc92c69704746dcdbc27bfa`

Wallet rejection was also tested: no transaction was broadcast and no gas was consumed. Wrong-network handling and guest access were demonstrated. Screenshots are included in the activity report and separate screenshot submission, rather than required in this repository.

## Repository structure

- `contracts/`: Solidity contracts
- `test/`: Hardhat tests
- `frontend/`: static deployment files and server
- `blockchain_folder_2/`: Next.js source and JSON contract ABIs
- `scripts/`: supporting and deployment scripts
- `deployments/`: deployment information
- `supabase/`: backend implementation
- `evidence/`: supporting test output
- `AI_RECORD.md`: AI-assisted development record

## Limitations

- A complete independent clean-environment run (A2) was not performed because an independent tester was unavailable.
- The pending screenshot shows the frontend pending state, although MetaMask had already reported confirmation.
- The mined revert was initiated from the local frontend using its development-only simulation bypass against the deployed DIDLab contract. The exact revert reason was not independently decoded.
- Slow loading of engagement history was observed; no performance fix was made for this activity.
- The selected source snapshot was not independently matched byte-for-byte to the live deployment. The assignment's exact `abi.js` format compliance and full repository security review remain unverified.

## Attribution

The existing ServicePortal implementation was jointly developed by Team MS. This individual activity focuses on manual transaction lifecycle testing, evidence collection, failure analysis, test execution, repository preparation and documentation. The team deployment and deployed contracts were reused without redeployment for this activity.
