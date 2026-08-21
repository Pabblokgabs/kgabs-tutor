import React, { useState } from 'react';
import { useClassroomStore } from '../store/classroomStore';
import { useAuthStore } from '../store/authStore';
import { Plus, X } from 'lucide-react';

export function NotesPanel() {
  const { notes, addNote } = useClassroomStore();
  const { role, classId } = useAuthStore();
  
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isTutor = role === 'tutor';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || !classId) return;
    
    setIsSubmitting(true);
    await addNote(classId, title, content);
    setTitle('');
    setContent('');
    setIsAdding(false);
    setIsSubmitting(false);
  };

  return (
    <div className="p-4 flex flex-col h-full bg-white space-y-6">
      <div className="flex items-center justify-between px-2">
        <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Class Notes</h2>
        {isTutor && !isAdding && (
          <button
            onClick={() => setIsAdding(true)}
            className="p-1 text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
            title="Add Note"
          >
            <Plus className="w-5 h-5" />
          </button>
        )}
      </div>

      {isAdding && (
        <form onSubmit={handleSubmit} className="bg-slate-50 p-4 rounded-xl border border-slate-200 card-shadow mb-6 animate-in fade-in slide-in-from-top-2">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-semibold text-slate-700">New Note</h3>
            <button 
              type="button" 
              onClick={() => setIsAdding(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <input
            type="text"
            required
            placeholder="Note Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg mb-3 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 bg-white"
          />
          <textarea
            required
            placeholder="Content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={4}
            className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg mb-3 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 resize-none font-mono bg-white"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2 bg-indigo-600 text-white text-sm font-bold uppercase tracking-wider rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : 'Save Note'}
          </button>
        </form>
      )}

      <div className="space-y-3 overflow-y-auto">
        {notes.length === 0 && !isAdding && (
          <div className="text-sm text-slate-500 px-2 italic text-center mt-8">
            No notes added yet.
          </div>
        )}

        {notes.map(note => (
          <div key={note.id} className="bg-slate-50 p-4 rounded-xl border border-slate-100 card-shadow">
            <h3 className="font-semibold text-slate-800 mb-2 text-sm">{note.title}</h3>
            <p className="text-xs text-slate-600 whitespace-pre-wrap font-mono bg-white p-3 rounded-lg border border-slate-200">
              {note.content}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
