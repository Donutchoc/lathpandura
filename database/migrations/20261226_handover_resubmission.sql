
BEGIN;

-- Allow a payment to be resubmitted after its previous handover is rejected.
ALTER TABLE handover_payment
ADD COLUMN released_at TIMESTAMPTZ NULL;

-- Preserve the payment status when a handover is rejected.
ALTER TABLE handover_payment
ADD COLUMN payment_status_at_release VARCHAR(20);

-- Backfill historical released payment links.
UPDATE handover_payment hp
SET payment_status_at_release = p.status
FROM payment p
WHERE p.payment_id = hp.payment_id
  AND hp.released_at IS NOT NULL
  AND hp.payment_status_at_release IS NULL;

-- Remove the old constraint that prevented all payment resubmissions.
ALTER TABLE handover_payment
DROP CONSTRAINT handover_payment_payment_id_key;

-- A payment can only belong to one unreleased handover at a time.
CREATE UNIQUE INDEX uq_handover_payment_active_payment
ON handover_payment(payment_id)
WHERE released_at IS NULL;

COMMIT;
