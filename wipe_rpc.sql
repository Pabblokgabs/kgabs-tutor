CREATE OR REPLACE FUNCTION close_and_wipe_class(p_class_id TEXT) RETURNS BOOLEAN AS $$
BEGIN
    -- Check if tutor (using active_users which maps auth.uid() to the current class session)
    IF NOT EXISTS (
        SELECT 1 FROM public.active_users 
        WHERE user_id = auth.uid() AND class_id = p_class_id AND role = 'tutor'
    ) THEN
        RAISE EXCEPTION 'Only tutors can close and wipe the class';
    END IF;

    -- Update status
    UPDATE public.classes SET status = 'CLOSED' WHERE id = p_class_id;
    
    -- Wipe whiteboard
    UPDATE public.classroom_state SET whiteboard_state = '[]'::jsonb WHERE class_id = p_class_id;
    
    -- Wipe notes
    DELETE FROM public.notes WHERE class_id = p_class_id;
    
    -- Wipe history
    DELETE FROM public.history WHERE class_id = p_class_id;
    
    -- Wipe tags
    DELETE FROM public.tags WHERE class_id = p_class_id;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
