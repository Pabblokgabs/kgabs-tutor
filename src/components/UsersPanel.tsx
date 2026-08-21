import { useClassroomStore } from '../store/classroomStore';
import { useAuthStore } from '../store/authStore';
import { Pencil, PencilOff, Shield } from 'lucide-react';
import { cn } from '../lib/utils';

export function UsersPanel() {
  const { users, onlineUserIds, toggleUserWrite } = useClassroomStore();
  const { role, classId } = useAuthStore();
  
  const isTutor = role === 'tutor';

  // Group users by online status and role for better UX
  const onlineUsers = users.filter(u => onlineUserIds.includes(u.user_id));
  const offlineUsers = users.filter(u => !onlineUserIds.includes(u.user_id));

  return (
    <div className="p-4 flex flex-col h-full bg-white space-y-6">
      <div>
        <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 px-2">Active Students</h2>
        <div className="space-y-2">
          {onlineUsers.length === 0 && (
            <div className="text-sm text-slate-500 px-2 italic">No users currently online.</div>
          )}
          
          {onlineUsers.map(user => (
            <div 
              key={user.user_id} 
              className={cn(
                "flex items-center justify-between p-3 rounded-xl transition-colors",
                user.can_write ? "bg-slate-50 border border-slate-100 card-shadow" : "hover:bg-slate-50"
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs",
                  user.role === 'tutor' 
                    ? "bg-slate-900 text-white" 
                    : (user.can_write ? "bg-indigo-100 text-indigo-700" : "bg-slate-200 text-slate-600")
                )}>
                  {user.username.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-semibold flex items-center gap-1.5">
                    {user.username}
                    {user.role === 'tutor' && <Shield className="w-3.5 h-3.5 text-slate-400" />}
                  </p>
                  <p className={cn(
                    "text-[10px] font-bold uppercase",
                    user.role === 'tutor' 
                      ? "text-slate-500" 
                      : (user.can_write ? "text-emerald-600" : "text-slate-400")
                  )}>
                    {user.role === 'tutor' ? 'Tutor' : (user.can_write ? 'Writing Enabled' : 'Read Only')}
                  </p>
                </div>
              </div>
              
              {isTutor && user.role !== 'tutor' && classId && (
                <button
                  onClick={() => toggleUserWrite(classId, user.user_id, !user.can_write)}
                  className={cn(
                    "text-[10px] px-2 py-1 rounded font-bold uppercase transition-colors",
                    user.can_write 
                      ? "bg-white border border-slate-200 hover:bg-slate-50" 
                      : "bg-indigo-600 text-white hover:bg-indigo-700"
                  )}
                >
                  {user.can_write ? 'Revoke' : 'Allow'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {offlineUsers.length > 0 && (
        <div className="pt-4 border-t border-slate-100">
          <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 px-2">Offline History</h2>
          <div className="space-y-2 opacity-70">
            {offlineUsers.map(user => (
              <div key={user.user_id} className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 font-bold text-xs">
                    {user.username.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-600 flex items-center gap-1.5">
                      {user.username}
                      {user.role === 'tutor' && <Shield className="w-3.5 h-3.5 text-slate-400" />}
                    </p>
                    <p className="text-[10px] font-bold uppercase text-slate-400">Offline</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
