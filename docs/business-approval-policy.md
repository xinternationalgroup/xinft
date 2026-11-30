# XI business approval policy

Status: implementation specification; publication disabled.

## Workflow
DRAFT -> EVIDENCE_REQUIRED -> MAKER_REVIEWED -> CHECKER_APPROVED -> PUBLICATION_PENDING -> PUBLISHED.
Rejection and return for correction require reasons. Any change to reviewed content invalidates prior approvals.

## Mandatory controls
- Authenticated individual staff identities and server-enforced roles; shared review keys are not sufficient for approval.
- Maker and checker must be distinct authenticated principals.
- Server-retrieved address and regional boundary evidence must match the exact record revision. Validate source currency and schema.
- Independent business occupancy and authority-to-represent evidence must be reviewed. Verify postcode and business identity.
- Persist evidence references and hashes in restricted storage, not public Shopify fields. Minimize personal information.
- Approval binds to canonical record revision and evidence revision, with reason and timestamp.
- Transactionally append immutable audit events and enqueue publication. Use unique operation identifiers and compare-and-set state transitions.
- Recheck the Shopify record and district immediately before publication; reconcile uncertain writes, prohibit automatic retries of ambiguous approval transitions.
- Only publish after checker approval and durable audit commit; verify resulting Shopify state and record outcome.
- Enforce least privilege, MFA, rate limits, retention and access monitoring.
- Do not enable public submissions or publication until authentication, evidence persistence, audit storage and integration tests pass.

## Current limitations
The review console is read-only and uses a temporary shared review credential. It is not the identity or approval system. External address APIs are not live-validated. No permanent audit store has been provisioned. No publication endpoint is authorized by this specification.
