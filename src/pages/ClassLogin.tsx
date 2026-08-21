import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ChevronLeft, GraduationCap, User } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { cn } from '../lib/utils';

export function ClassLogin() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { signIn, isLoading, error, clearError } = useAuthStore();
  
  const [role, setRole] = useState<'student' | 'tutor' | null>(null);
  const [name, setName] = useState('');
  const [accessKey, setAccessKey] = useState('');

  const className = id === 'grade-9' ? 'Grade 9' : id === 'grade-11' ? 'Grade 11' : 'Class';

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role) return;
    
    // For tutor, we can hardcode the name to "Tutor" or let them pick. We'll use "Tutor".
    const username = role === 'tutor' ? 'Tutor' : name.trim();
    
    if (role === 'student' && !username) {
      return;
    }

    const success = await signIn(id!, role, username, role === 'tutor' ? accessKey : undefined);
    
    if (success) {
      navigate(`/class/${id}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f5f5] flex flex-col p-6 font-sans text-slate-800">
      <div className="max-w-2xl mx-auto w-full pt-8">
        <Link to="/" className="inline-flex items-center text-slate-500 hover:text-slate-900 transition-colors mb-8">
          <ChevronLeft className="w-5 h-5 mr-1" />
          <span className="font-bold text-sm tracking-widest uppercase">Back</span>
        </Link>
        
        <div className="bg-white p-8 sm:p-12 rounded-3xl border border-slate-200 card-shadow">
          <h1 className="text-3xl font-bold tracking-tight mb-8 text-center">
            Join {className}
          </h1>

          {!role ? (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
              <h2 className="text-center text-sm font-bold tracking-widest uppercase text-slate-400 mb-6">Select Role</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  onClick={() => { setRole('tutor'); clearError(); }}
                  className="flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-slate-100 hover:border-slate-900 hover:bg-slate-50 transition-all group"
                >
                  <GraduationCap className="w-12 h-12 text-slate-400 group-hover:text-slate-900 mb-4 transition-colors" />
                  <span className="text-xl font-bold group-hover:text-slate-900">Tutor</span>
                </button>
                <button
                  onClick={() => { setRole('student'); clearError(); }}
                  className="flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-slate-100 hover:border-slate-900 hover:bg-slate-50 transition-all group"
                >
                  <User className="w-12 h-12 text-slate-400 group-hover:text-slate-900 mb-4 transition-colors" />
                  <span className="text-xl font-bold group-hover:text-slate-900">Student</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleJoin} className="max-w-sm mx-auto animate-in fade-in slide-in-from-bottom-4">
              <div className="flex items-center justify-center mb-8">
                <button 
                  type="button"
                  onClick={() => { setRole(null); clearError(); }}
                  className="text-xs font-bold uppercase tracking-widest text-slate-500 hover:text-slate-900 transition-colors"
                >
                  Change Role
                </button>
              </div>

              {role === 'student' ? (
                <div className="mb-6">
                  <label htmlFor="name" className="block text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">
                    Temporary Name
                  </label>
                  <input
                    id="name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Sarah"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent transition-all bg-slate-50"
                  />
                </div>
              ) : (
                <div className="mb-6">
                  <label htmlFor="key" className="block text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">
                    Access Key
                  </label>
                  <input
                    id="key"
                    type="password"
                    required
                    value={accessKey}
                    onChange={(e) => setAccessKey(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent transition-all bg-slate-50"
                  />
                </div>
              )}

              {error && (
                <div className="mb-6 p-4 bg-red-50 text-red-700 text-sm font-medium rounded-xl border border-red-100">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className={cn(
                  "w-full py-3 px-6 bg-slate-900 text-white font-bold text-sm uppercase tracking-wider rounded-xl transition-all",
                  isLoading ? "opacity-70 cursor-not-allowed" : "hover:bg-slate-800"
                )}
              >
                {isLoading ? "Joining..." : "Join Class"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
