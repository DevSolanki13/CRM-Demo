-- Keep recurring-lead history immutable except during the explicit,
-- administrator-authorized purge of one already archived lead.
CREATE OR REPLACE FUNCTION prevent_lead_history_mutation() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE
  purge_lead_id TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    purge_lead_id := current_setting('crm.admin_delete_archived_lead_id', true);
    IF purge_lead_id = OLD."leadId"
      AND EXISTS (
        SELECT 1 FROM "Lead"
        WHERE id = OLD."leadId" AND "archivedAt" IS NOT NULL
      ) THEN
      RETURN OLD;
    END IF;
  END IF;

  RAISE EXCEPTION 'Lead history is append-only; archive a lead before an administrator deletes it.';
END;
$$;
