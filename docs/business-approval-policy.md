# XI business approval policy

The sole administrator is xinternational.office@gmail.com. No maker–checker or secondary administrator approval applies to the commercial marketplace.

Workflow: DRAFT -> REVIEW -> OWNER_APPROVED -> PUBLICATION_PENDING -> PUBLISHED.

The owner may approve, reject, correct or suspend listings. Authenticate the confirmed Supabase user and exact owner UID on every protected request. Never trust client-supplied roles. Record decisions, reasons, actor, record revision and timestamp in restricted audit storage. Preserve evidence, recheck current Shopify state before writing and reconcile uncertain outcomes. Do not expose private evidence in public listings.

Existing financial and banking governance is outside this policy. Publication is disabled until its implementation and integration checks are complete; no second-person sign-off is required.

Current limitations: live authentication, durable decision audit and publication integration remain to be tested.
