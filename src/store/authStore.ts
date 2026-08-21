import { create } from 'zustand';
import { supabase } from '../lib/supabase';

interface AuthState {
  userId: string | null;
  username: string | null;
  role: 'student' | 'tutor' | null;
  classId: string | null;
  isLoading: boolean;
  error: string | null;
  
  signIn: (classId: string, role: 'student' | 'tutor', username: string, tutorKey?: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  userId: null,
  username: null,
  role: null,
  classId: null,
  isLoading: false,
  error: null,

  signIn: async (classId, role, username, tutorKey) => {
    set({ isLoading: true, error: null });
    try {
      // 1. Ensure user has a Supabase anonymous session
      let session = (await supabase.auth.getSession()).data.session;
      if (!session) {
        const { data, error: signInError } = await supabase.auth.signInAnonymously();
        if (signInError) throw signInError;
        session = data.session;
      }

      if (!session?.user) throw new Error("Failed to create temporary session");

      // 2. Call RPC to join class (validates keys, status, and sets up RLS context)
      const { error: rpcError } = await supabase.rpc('join_class', {
        p_class_id: classId,
        p_username: username,
        p_role: role,
        p_tutor_key: tutorKey || null
      });

      if (rpcError) {
        throw new Error(rpcError.message || "Failed to join class");
      }

      set({
        userId: session.user.id,
        username,
        role,
        classId,
        isLoading: false
      });
      return true;
    } catch (err: any) {
      set({ error: err.message, isLoading: false });
      return false;
    }
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ userId: null, username: null, role: null, classId: null });
  },

  clearError: () => set({ error: null })
}));
