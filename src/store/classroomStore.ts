import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { RealtimeChannel } from '@supabase/supabase-js';

export type Stroke = {
  id: string;
  type?: 'path' | 'tag';
  color: string;
  width: number;
  points: { x: number; y: number }[];
  text?: string;
};

export type ActiveUser = {
  user_id: string;
  username: string;
  role: string;
  can_write: boolean;
};

export type Note = {
  id: string;
  title: string;
  content: string;
};

interface ClassroomState {
  status: 'OPEN' | 'CLOSED';
  strokes: Stroke[];
  users: ActiveUser[];
  notes: Note[];
  channel: RealtimeChannel | null;
  onlineUserIds: string[];
  classId: string | null;
  
  initialize: (classId: string, userId: string, isTutor: boolean) => Promise<void>;
  cleanup: () => void;
  
  addStroke: (stroke: Stroke, syncToDb: boolean) => void;
  updateStroke: (id: string, updates: Partial<Stroke>, syncToDb: boolean) => void;
  deleteStroke: (id: string, syncToDb: boolean) => void;
  clearBoard: () => void;
  updateClassStatus: (classId: string, status: 'OPEN' | 'CLOSED') => Promise<void>;
  toggleUserWrite: (classId: string, userId: string, canWrite: boolean) => Promise<void>;
  addNote: (classId: string, title: string, content: string) => Promise<void>;
  closeAndWipeClass: (classId: string) => Promise<void>;
  requestPdfDownload: () => void;
}

let initCounter = 0;

export const useClassroomStore = create<ClassroomState>((set, get) => ({
  status: 'CLOSED',
  strokes: [],
  users: [],
  notes: [],
  channel: null,
  onlineUserIds: [],
  classId: null,

  initialize: async (classId: string, userId: string, isTutor: boolean) => {
    const currentInit = ++initCounter;

    // 1. Initial DB Fetch
    const [statusRes, stateRes, usersRes, notesRes] = await Promise.all([
      supabase.from('classes').select('status').eq('id', classId).single(),
      supabase.from('classroom_state').select('whiteboard_state').eq('class_id', classId).single(),
      supabase.from('active_users').select('*').eq('class_id', classId),
      supabase.from('notes').select('*').eq('class_id', classId).order('created_at', { ascending: false })
    ]);

    if (currentInit !== initCounter) return;

    let initialStrokes = [];
    try {
      if (stateRes.data?.whiteboard_state) {
        initialStrokes = JSON.parse(stateRes.data.whiteboard_state as string || '[]');
      }
    } catch(e) {
      initialStrokes = Array.isArray(stateRes.data?.whiteboard_state) 
        ? stateRes.data?.whiteboard_state 
        : [];
    }

    set({
      status: (statusRes.data?.status as 'OPEN' | 'CLOSED') || 'CLOSED',
      strokes: initialStrokes,
      users: usersRes.data || [],
      notes: notesRes.data || [],
      classId
    });

    // Clean up any existing channel with this name just in case
    const channelName = `classroom:${classId}`;
    supabase.getChannels().forEach(c => {
      if (c.topic === channelName) {
        supabase.removeChannel(c);
      }
    });

    // 2. Setup Realtime
    const channel = supabase.channel(channelName, {
      config: { presence: { key: userId } }
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const onlineIds = Object.keys(state);
        set({ onlineUserIds: onlineIds });
      })
      .on('broadcast', { event: 'draw' }, ({ payload }) => {
        set((state) => ({ strokes: [...state.strokes, payload.stroke] }));
      })
      .on('broadcast', { event: 'update_stroke' }, ({ payload }) => {
        set((state) => ({
          strokes: state.strokes.map(s => s.id === payload.id ? { ...s, ...payload.updates } : s)
        }));
      })
      .on('broadcast', { event: 'delete_stroke' }, ({ payload }) => {
        set((state) => ({
          strokes: state.strokes.filter(s => s.id !== payload.id)
        }));
      })
      .on('broadcast', { event: 'clear' }, () => {
        set({ strokes: [] });
      })
      .on('broadcast', { event: 'request_download' }, () => {
        window.dispatchEvent(new CustomEvent('download-pdf'));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'classes', filter: `id=eq.${classId}` }, (payload) => {
        if (payload.new && 'status' in payload.new) {
          set({ status: payload.new.status as 'OPEN' | 'CLOSED' });
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'active_users', filter: `class_id=eq.${classId}` }, (payload) => {
        if (payload.new) {
          set((state) => {
            const newUser = payload.new as ActiveUser;
            const exists = state.users.find(u => u.user_id === newUser.user_id);
            if (exists) {
              return { users: state.users.map(u => u.user_id === newUser.user_id ? newUser : u) };
            }
            return { users: [...state.users, newUser] };
          });
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notes', filter: `class_id=eq.${classId}` }, (payload) => {
        set((state) => {
            if (payload.eventType === 'INSERT') return { notes: [payload.new as Note, ...state.notes] };
            if (payload.eventType === 'DELETE') return { notes: state.notes.filter(n => n.id !== payload.old.id) };
            return state;
        });
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ online: true, role: isTutor ? 'tutor' : 'student' });
        }
      });

    set({ channel });
  },

  cleanup: () => {
    const { channel } = get();
    if (channel) {
      channel.unsubscribe();
      supabase.removeChannel(channel);
    }
    set({ channel: null, strokes: [], users: [], notes: [], onlineUserIds: [] });
  },

  addStroke: (stroke: Stroke, syncToDb: boolean) => {
    const { channel, strokes, classId } = get();
    // Optimistic UI update
    const newStrokes = [...strokes, stroke];
    set({ strokes: newStrokes });
    
    // Broadcast for immediate realtime feel
    if (channel) {
      channel.send({ type: 'broadcast', event: 'draw', payload: { stroke } });
    }

    // Optionally sync to database authoritative state (debounced in the UI, or done at end of stroke)
    if (syncToDb && classId) {
       supabase.from('classroom_state').update({
         whiteboard_state: JSON.stringify(newStrokes)
       }).eq('class_id', classId).then(); // Fire and forget
    }
  },

  updateStroke: (id: string, updates: Partial<Stroke>, syncToDb: boolean) => {
    const { channel, strokes, classId } = get();
    const newStrokes = strokes.map(s => s.id === id ? { ...s, ...updates } : s);
    set({ strokes: newStrokes });
    
    if (channel) {
      channel.send({ type: 'broadcast', event: 'update_stroke', payload: { id, updates } });
    }

    if (syncToDb && classId) {
       supabase.from('classroom_state').update({
         whiteboard_state: JSON.stringify(newStrokes)
       }).eq('class_id', classId).then();
    }
  },
  
  deleteStroke: (id: string, syncToDb: boolean) => {
    const { channel, strokes, classId } = get();
    const newStrokes = strokes.filter(s => s.id !== id);
    set({ strokes: newStrokes });
    
    if (channel) {
      channel.send({ type: 'broadcast', event: 'delete_stroke', payload: { id } });
    }

    if (syncToDb && classId) {
       supabase.from('classroom_state').update({
         whiteboard_state: JSON.stringify(newStrokes)
       }).eq('class_id', classId).then();
    }
  },

  clearBoard: () => {
    const { channel, classId } = get();
    set({ strokes: [] });
    if (channel) {
      channel.send({ type: 'broadcast', event: 'clear' });
    }
    if (classId) {
      supabase.from('classroom_state').update({ whiteboard_state: '[]' }).eq('class_id', classId).then();
    }
  },

  updateClassStatus: async (classId: string, status: 'OPEN' | 'CLOSED') => {
    await supabase.from('classes').update({ status }).eq('id', classId);
  },

  toggleUserWrite: async (classId: string, userId: string, canWrite: boolean) => {
    await supabase.from('active_users').update({ can_write: canWrite }).eq('user_id', userId).eq('class_id', classId);
  },

  addNote: async (classId: string, title: string, content: string) => {
    await supabase.from('notes').insert({ class_id: classId, title, content });
  },

  closeAndWipeClass: async (classId: string) => {
    await supabase.rpc('close_and_wipe_class', { p_class_id: classId });
  },
  
  requestPdfDownload: () => {
    const { channel } = get();
    if (channel) {
      channel.send({ type: 'broadcast', event: 'request_download' });
    }
  }
}));
