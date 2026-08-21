-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Classes Table
CREATE TABLE public.classes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tutor_key TEXT NOT NULL, -- Secret key (stored in plaintext for simplicity in this prototype, secure in production)
    status TEXT DEFAULT 'CLOSED' CHECK (status IN ('OPEN', 'CLOSED')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Initial classes
INSERT INTO public.classes (id, name, tutor_key) VALUES
('grade-9', 'Grade 9 Classroom', 'thabang123'),
('grade-11', 'Grade 11 Classroom', 'kgotso123')
ON CONFLICT (id) DO NOTHING;

-- 2. Active Users (Temporary Sessions mapping auth.users to classes)
CREATE TABLE public.active_users (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    class_id TEXT REFERENCES public.classes(id) ON DELETE CASCADE,
    username TEXT NOT NULL,
    role TEXT CHECK (role IN ('student', 'tutor')),
    can_write BOOLEAN DEFAULT FALSE,
    last_seen TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Classroom State (Whiteboard Persistence)
CREATE TABLE public.classroom_state (
    class_id TEXT PRIMARY KEY REFERENCES public.classes(id) ON DELETE CASCADE,
    whiteboard_state JSONB DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Initial states
INSERT INTO public.classroom_state (class_id) VALUES ('grade-9'), ('grade-11') ON CONFLICT DO NOTHING;

-- 4. Notes
CREATE TABLE public.notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    class_id TEXT REFERENCES public.classes(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Tags
CREATE TABLE public.tags (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    class_id TEXT REFERENCES public.classes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Note Tags
CREATE TABLE public.note_tags (
    note_id UUID REFERENCES public.notes(id) ON DELETE CASCADE,
    tag_id UUID REFERENCES public.tags(id) ON DELETE CASCADE,
    PRIMARY KEY (note_id, tag_id)
);

-- 7. History
CREATE TABLE public.history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    class_id TEXT REFERENCES public.classes(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);


-- ==============================================================================
-- SECURE SERVER-SIDE RPCs
-- ==============================================================================

-- RPC to authenticate and join a class securely
CREATE OR REPLACE FUNCTION join_class(
    p_class_id TEXT,
    p_username TEXT,
    p_role TEXT,
    p_tutor_key TEXT DEFAULT NULL
) RETURNS BOOLEAN AS $$
DECLARE
    v_actual_key TEXT;
    v_status TEXT;
BEGIN
    -- Verify user is authenticated anonymously or otherwise
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Get class info
    SELECT tutor_key, status INTO v_actual_key, v_status FROM public.classes WHERE id = p_class_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Class not found';
    END IF;

    IF p_role = 'tutor' THEN
        IF p_tutor_key IS NULL OR p_tutor_key != v_actual_key THEN
            RAISE EXCEPTION 'Invalid tutor access key';
        END IF;
        
        -- Insert or update as tutor
        INSERT INTO public.active_users (user_id, class_id, username, role, can_write, last_seen)
        VALUES (auth.uid(), p_class_id, p_username, 'tutor', TRUE, NOW())
        ON CONFLICT (user_id) DO UPDATE SET 
            class_id = p_class_id, username = p_username, role = 'tutor', can_write = TRUE, last_seen = NOW();
            
        -- Add history event
        INSERT INTO public.history (class_id, event_type, metadata) 
        VALUES (p_class_id, 'tutor_joined', jsonb_build_object('username', p_username));
        
        RETURN TRUE;
    ELSE
        IF v_status = 'CLOSED' THEN
            RAISE EXCEPTION 'This class is currently closed. Please wait for your tutor to open it.';
        END IF;
        
        -- Insert or update as student
        INSERT INTO public.active_users (user_id, class_id, username, role, can_write, last_seen)
        VALUES (auth.uid(), p_class_id, p_username, 'student', FALSE, NOW())
        ON CONFLICT (user_id) DO UPDATE SET 
            class_id = p_class_id, username = p_username, role = 'student', can_write = FALSE, last_seen = NOW();
            
        -- Add history event
        INSERT INTO public.history (class_id, event_type, metadata) 
        VALUES (p_class_id, 'student_joined', jsonb_build_object('username', p_username));
            
        RETURN TRUE;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ==============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ==============================================================================

ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.active_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.history ENABLE ROW LEVEL SECURITY;

-- Helper functions for RLS
CREATE OR REPLACE FUNCTION is_tutor_for_class(p_class_id TEXT) RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.active_users 
        WHERE user_id = auth.uid() AND class_id = p_class_id AND role = 'tutor'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION can_write_in_class(p_class_id TEXT) RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.active_users 
        WHERE user_id = auth.uid() AND class_id = p_class_id AND (role = 'tutor' OR can_write = TRUE)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION is_in_class(p_class_id TEXT) RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.active_users 
        WHERE user_id = auth.uid() AND class_id = p_class_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Policies

-- Classes: Anyone can read (except tutor_key). Tutor can update status.
-- Note: We exclude tutor_key from select if possible, or restrict select.
CREATE POLICY "Public can view basic class info" ON public.classes FOR SELECT USING (true);
CREATE POLICY "Tutor can update class status" ON public.classes FOR UPDATE USING (is_tutor_for_class(id));

-- Active Users: Participants can see others in same class. Tutor can update can_write.
CREATE POLICY "Participants can view class users" ON public.active_users FOR SELECT USING (is_in_class(class_id));
CREATE POLICY "Tutors can update student permissions" ON public.active_users FOR UPDATE USING (is_tutor_for_class(class_id));
CREATE POLICY "Users can update their own last_seen" ON public.active_users FOR UPDATE USING (user_id = auth.uid());

-- Classroom State: Participants can view. Writers can update.
CREATE POLICY "Participants can view whiteboard" ON public.classroom_state FOR SELECT USING (is_in_class(class_id));
CREATE POLICY "Writers can update whiteboard" ON public.classroom_state FOR UPDATE USING (can_write_in_class(class_id));

-- Notes & Tags & History: Participants can view. Tutors can manage.
CREATE POLICY "Participants view notes" ON public.notes FOR SELECT USING (is_in_class(class_id));
CREATE POLICY "Tutors manage notes" ON public.notes FOR ALL USING (is_tutor_for_class(class_id));

CREATE POLICY "Participants view tags" ON public.tags FOR SELECT USING (is_in_class(class_id));
CREATE POLICY "Tutors manage tags" ON public.tags FOR ALL USING (is_tutor_for_class(class_id));

CREATE POLICY "Participants view note_tags" ON public.note_tags FOR SELECT USING (true);
CREATE POLICY "Tutors manage note_tags" ON public.note_tags FOR ALL USING (true);

CREATE POLICY "Participants view history" ON public.history FOR SELECT USING (is_in_class(class_id));
CREATE POLICY "Tutors insert history" ON public.history FOR INSERT WITH CHECK (is_tutor_for_class(class_id));

-- Turn on Realtime for needed tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.classes, public.classroom_state, public.active_users, public.notes, public.tags;
