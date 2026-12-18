-- PL/pgSQL Triggers and Database Automation for EventHub 360

-- 1. Function to synchronize Invoice Balance and Status when Payments change
CREATE OR REPLACE FUNCTION fn_sync_invoice_balance()
RETURNS TRIGGER AS $$
DECLARE
    v_invoice_id BIGINT;
    v_total_payments DECIMAL(14,2);
    v_invoice_total DECIMAL(14,2);
    v_new_balance DECIMAL(14,2);
    v_new_status VARCHAR(15);
BEGIN
    -- Determine which invoice_id to sync
    IF TG_OP = 'DELETE' THEN
        v_invoice_id := OLD.invoice_id;
    ELSE
        v_invoice_id := NEW.invoice_id;
    END IF;

    -- Calculate total paid amount for this invoice
    SELECT COALESCE(SUM(amount), 0)
    INTO v_total_payments
    FROM payments
    WHERE invoice_id = v_invoice_id;

    -- Get the total amount of the invoice
    SELECT total
    INTO v_invoice_total
    FROM invoices
    WHERE invoice_id = v_invoice_id;

    -- Calculate the new balance
    v_new_balance := v_invoice_total - v_total_payments;

    -- Determine status based on balance
    IF v_new_balance <= 0 THEN
        v_new_status := 'Paid';
    ELSIF v_total_payments > 0 THEN
        v_new_status := 'PartiallyPaid';
    ELSE
        v_new_status := 'Issued';
    END IF;

    -- Update the invoice
    UPDATE invoices
    SET balance = v_new_balance,
        status = v_new_status,
        updated_at = NOW()
    WHERE invoice_id = v_invoice_id;

    -- Handle invoice change in UPDATE if invoice_id changed
    IF TG_OP = 'UPDATE' AND OLD.invoice_id IS DISTINCT FROM NEW.invoice_id THEN
        -- Recalculate for the old invoice as well
        SELECT COALESCE(SUM(amount), 0) INTO v_total_payments FROM payments WHERE invoice_id = OLD.invoice_id;
        SELECT total INTO v_invoice_total FROM invoices WHERE invoice_id = OLD.invoice_id;
        v_new_balance := v_invoice_total - v_total_payments;
        
        IF v_new_balance <= 0 THEN
            v_new_status := 'Paid';
        ELSIF v_total_payments > 0 THEN
            v_new_status := 'PartiallyPaid';
        ELSE
            v_new_status := 'Issued';
        END IF;

        UPDATE invoices
        SET balance = v_new_balance,
            status = v_new_status,
            updated_at = NOW()
        WHERE invoice_id = OLD.invoice_id;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Trigger to sync invoice balance
DROP TRIGGER IF EXISTS trg_payment_sync_invoice_balance ON payments;
CREATE TRIGGER trg_payment_sync_invoice_balance
AFTER INSERT OR UPDATE OR DELETE ON payments
FOR EACH ROW
EXECUTE FUNCTION fn_sync_invoice_balance();


-- 2. Function to automatically audit changes in CRM Leads
CREATE OR REPLACE FUNCTION fn_audit_lead_changes()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO audit_logs (entity, entity_id, action, new_value, timestamp)
        VALUES ('Lead', NEW.lead_id, 'INSERT', row_to_json(NEW)::text, NOW());
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO audit_logs (entity, entity_id, action, old_value, new_value, timestamp)
        VALUES ('Lead', NEW.lead_id, 'UPDATE', row_to_json(OLD)::text, row_to_json(NEW)::text, NOW());
    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO audit_logs (entity, entity_id, action, old_value, timestamp)
        VALUES ('Lead', OLD.lead_id, 'DELETE', row_to_json(OLD)::text, NOW());
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Trigger to audit lead changes
DROP TRIGGER IF EXISTS trg_lead_audit ON leads;
CREATE TRIGGER trg_lead_audit
AFTER INSERT OR UPDATE OR DELETE ON leads
FOR EACH ROW
EXECUTE FUNCTION fn_audit_lead_changes();
