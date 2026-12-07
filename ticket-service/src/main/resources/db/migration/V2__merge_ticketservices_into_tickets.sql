DO $$
DECLARE
    orphan_fk record;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = current_schema() AND table_name = 'ticketservices'
    ) THEN
        INSERT INTO tickets (
            id, subject, description, status, priority, category,
            suggested_reply, customer_id, assigned_agent_id, created_at, updated_at
        )
        SELECT
            id, subject, description, status, priority, category,
            suggested_reply, customer_id, assigned_agent_id, created_at, updated_at
        FROM ticketservices
        ON CONFLICT (id) DO NOTHING;

        PERFORM setval(
            pg_get_serial_sequence('tickets', 'id'),
            GREATEST(COALESCE((SELECT MAX(id) FROM tickets), 1), 1)
        );

        FOR orphan_fk IN
            SELECT child.relname AS child_table, con.conname AS constraint_name
            FROM pg_constraint con
            JOIN pg_class child ON child.oid = con.conrelid
            JOIN pg_class parent ON parent.oid = con.confrelid
            WHERE con.contype = 'f'
              AND parent.relname = 'ticketservices'
              AND parent.relnamespace = (
                  SELECT oid FROM pg_namespace WHERE nspname = current_schema()
              )
        LOOP
            EXECUTE format(
                'ALTER TABLE %I DROP CONSTRAINT %I',
                orphan_fk.child_table, orphan_fk.constraint_name
            );
        END LOOP;

        DROP TABLE ticketservices;
    END IF;
END $$;
