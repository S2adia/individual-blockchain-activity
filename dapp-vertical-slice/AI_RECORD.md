## DApp Vertical Slice — Individual Activity

**Student:** Sadia Alam  
**Date:** December 2, 2026  
**AI tool:** ChatGPT

### Assistance and verification

| Task | AI assistance | Human verification / outcome |
| --- | --- | --- |
| Assignment interpretation | Explained requirements and proposed an evidence collection workflow. | Student followed the workflow and collected available evidence. |
| Transaction lifecycle | Guided successful, pending, reverted and rejected transaction demonstrations. | Student operated MetaMask and inspected the application and DIDLab explorer. |
| Source code interpretation | Reviewed transaction receipt handling, event subscriptions and state refresh logic. | Observed application behavior and explorer records were used as evidence; the exact revert reason was not independently decoded. |
| Repository preparation | Suggested copying the committed team source snapshot into a separate activity directory, excluding local secrets and unnecessary files. | Student executed the commands and pushed the source to the individual repository. Full security and ABI-format compliance checks remain unverified. |
| Contract testing | Suggested Hardhat commands and saving test output. | Student ran the tests: 61 passing, 0 failures, 709 ms. |
| Documentation | Assisted with README, AI record, report organization and individual analysis drafting. | Student is responsible for reviewing the final wording and matching claims to the actual screenshots and transaction records. |

### Representative prompts and decisions

- Asked how to demonstrate wallet connectivity, network handling and the four transaction outcomes.
- Asked how to interpret explorer receipts and event logs and explain the interface's state updates.
- Asked how to reuse the existing individual GitHub repository without changing the team repository or previous activity.
- Asked for activity-specific README and AI record files.

The existing team implementation and deployed DIDLab contracts were reused. No new contract deployment or application code change was required for the demonstrated activity. The source snapshot was copied into `dapp-vertical-slice/` within the individual repository. The original team implementation remains attributed to both team members.

### Limitations and rejected alternatives

- A complete independent clean-environment test was not performed because an independent tester was unavailable. No independent run is claimed.
- The pending screenshot captures frontend pending status after MetaMask had already reported confirmation.
- A simulation refusal was not used as evidence of an on-chain revert. The student used the local development-only simulation bypass to submit a real transaction that failed on DIDLab.
- Debugging the slow engagement-history read was deferred; no performance improvement is claimed.
- A separate new repository and contract redeployment were not pursued; the existing individual repository and team deployment were reused.

AI was used for guidance, interpretation and drafting. The student manually executed the blockchain transactions, collected evidence and ran the tests. This section records the individual activity and is intended to be appended to the existing team AI development record, not to erase it.
