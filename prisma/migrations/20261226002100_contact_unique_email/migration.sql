-- Enforce case-insensitive uniqueness for non-empty Contact emails.
-- Blank or NULL emails remain allowed so contacts without emails can still be created.

CREATE UNIQUE INDEX IF NOT EXISTS "Contact_email_unique_idx"
ON public."Contact" (lower(btrim(email)))
WHERE email IS NOT NULL AND btrim(email) <> '';
