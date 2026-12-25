-- Pin an empty search path on prevent_lead_history_mutation and schema-qualify
-- referenced CRM tables so invocation cannot resolve objects from a caller-controlled schema.

CREATE OR REPLACE FUNCTION public.prevent_lead_history_mutation() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  purge_lead_id TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    purge_lead_id := current_setting('crm.admin_delete_archived_lead_id', true);
    IF purge_lead_id = OLD."leadId"
      AND EXISTS (
        SELECT 1 FROM public."Lead"
        WHERE id = OLD."leadId" AND "archivedAt" IS NOT NULL
      ) THEN
      RETURN OLD;
    END IF;
  END IF;

  RAISE EXCEPTION 'Lead history is append-only; archive a lead before an administrator deletes it.';
END;
$$;
