import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useClassroomStore } from '../store/classroomStore';
import { Whiteboard } from '../components/Whiteboard';
import { NotesPanel } from '../components/NotesPanel';
import { UsersPanel } from '../components/UsersPanel';
import { LogOut, Users, BookOpen, PenTool, PanelLeftClose, PanelLeft, Download, AlertTriangle } from 'lucide-react';
import { cn } from '../lib/utils';

export function Classroom() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { userId, role, classId, username, signOut } = useAuthStore();
  const { status, onlineUserIds, strokes, notes, initialize, cleanup, closeAndWipeClass, requestPdfDownload, updateClassStatus } = useClassroomStore();
  
  const [activeTab, setActiveTab] = useState<'board' | 'notes' | 'users'>('board');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  const [showCloseWarning, setShowCloseWarning] = useState(false);
  const [showDownloadBanner, setShowDownloadBanner] = useState(false);
  
  const hasContent = strokes.length > 0 || notes.length > 0;

  useEffect(() => {
    if (!userId || classId !== id) {
      navigate(`/class/${id}/login`);
      return;
    }

    initialize(id, userId, role === 'tutor');
    
    const handleDownloadRequest = () => {
      setShowDownloadBanner(true);
      setTimeout(() => setShowDownloadBanner(false), 15000); // hide after 15s
    };
    window.addEventListener('download-pdf', handleDownloadRequest);

    return () => {
      window.removeEventListener('download-pdf', handleDownloadRequest);
      cleanup();
    };
  }, [id, userId, classId, role, navigate, initialize, cleanup]);

  if (!userId) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const handleDownload = () => {
    window.dispatchEvent(new CustomEvent('download-pdf'));
  };

  const handleWipeAndClose = async () => {
    if (role === 'tutor' && id) {
      await closeAndWipeClass(id);
      setShowCloseWarning(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#f5f5f5] overflow-hidden text-slate-800 font-sans relative">
      {/* Banner */}
      {showDownloadBanner && (
        <div className="absolute top-16 left-0 right-0 z-50 bg-indigo-600 text-white px-4 py-3 text-center text-sm font-bold uppercase tracking-widest shadow-lg animate-in slide-in-from-top-2">
          The tutor is closing the class soon. Please download your PDF notes!
        </div>
      )}

      {/* Wipe Warning Modal */}
      {showCloseWarning && (
        <div className="absolute inset-0 z-[100] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full card-shadow animate-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold mb-2">End & Wipe Class?</h2>
            <p className="text-sm text-slate-500 mb-6">
              This will permanently delete all whiteboard drawings and notes to clear the database for the next session.
            </p>
            <div className="flex flex-col gap-2">
              <button
                onClick={handleWipeAndClose}
                className="w-full bg-red-600 text-white font-bold uppercase tracking-wider text-sm py-3 rounded-xl hover:bg-red-700 transition-colors"
              >
                Yes, Wipe Data
              </button>
              <button
                onClick={() => {
                  requestPdfDownload();
                  setShowCloseWarning(false);
                }}
                className="w-full bg-indigo-50 text-indigo-700 font-bold uppercase tracking-wider text-sm py-3 rounded-xl hover:bg-indigo-100 transition-colors"
              >
                Warn Students First
              </button>
              <button
                onClick={() => setShowCloseWarning(false)}
                className="w-full text-slate-500 font-bold uppercase tracking-wider text-sm py-3 rounded-xl hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0 z-10">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="hidden lg:flex p-2 -ml-2 text-slate-400 hover:text-slate-800 transition-colors"
            title="Toggle Sidebar"
          >
            {sidebarOpen ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeft className="w-5 h-5" />}
          </button>
          <div className="bg-black text-white px-3 py-1 rounded text-xs font-bold uppercase tracking-wider">
            {id?.replace('-', ' ')}
          </div>
          <h1 className="text-lg font-medium hidden md:block">My Tutoring Classroom</h1>
        </div>
        
        <div className="flex items-center gap-4 md:gap-6">
          {hasContent && (
            <button
              onClick={handleDownload}
              className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-wider">Save PDF</span>
            </button>
          )}

          {role === 'tutor' ? (
            <button
              onClick={() => status === 'OPEN' ? setShowCloseWarning(true) : updateClassStatus(id!, 'OPEN')}
              className={cn(
                "flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors",
                status === 'OPEN' 
                  ? "bg-red-50 text-red-600 hover:bg-red-100" 
                  : "bg-slate-900 text-white hover:bg-slate-800"
              )}
            >
              {status === 'OPEN' ? 'End Class' : 'Open Class'}
            </button>
          ) : (
            <div className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-full border",
              status === 'OPEN' 
                ? "bg-emerald-50 border-emerald-100 text-emerald-700" 
                : "bg-slate-50 border-slate-200 text-slate-500"
            )}>
              <div className={cn("w-2 h-2 rounded-full", status === 'OPEN' ? "bg-emerald-500" : "bg-slate-400")}></div>
              <span className="text-xs font-semibold uppercase tracking-tight">
                Class {status === 'OPEN' ? 'Open' : 'Closed'}
              </span>
            </div>
          )}

          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 font-medium">
            {onlineUserIds.length} {onlineUserIds.length === 1 ? 'Student' : 'Students'} Online
          </div>

          <button
            onClick={handleSignOut}
            className="text-slate-400 hover:text-red-600 transition-colors"
            title="Leave Class"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex overflow-hidden relative">
        {/* Mobile Tabs */}
        <div className="lg:hidden absolute bottom-0 left-0 right-0 h-16 bg-white border-t border-slate-200 flex items-center justify-around z-50">
          <button onClick={() => setActiveTab('users')} className={cn("flex flex-col items-center p-2", activeTab === 'users' ? "text-black" : "text-slate-400")}>
            <Users className="w-5 h-5 mb-1" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Users</span>
          </button>
          <button onClick={() => setActiveTab('notes')} className={cn("flex flex-col items-center p-2", activeTab === 'notes' ? "text-black" : "text-slate-400")}>
            <BookOpen className="w-5 h-5 mb-1" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Notes</span>
          </button>
          <button onClick={() => setActiveTab('board')} className={cn("flex flex-col items-center p-2", activeTab === 'board' ? "text-black" : "text-slate-400")}>
            <PenTool className="w-5 h-5 mb-1" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Board</span>
          </button>
        </div>

        {/* Desktop / Responsive Layout */}
        <aside className={cn(
          "w-full lg:w-72 bg-white border-r border-slate-200 flex flex-col h-full overflow-hidden shrink-0 transition-all duration-300",
          activeTab === 'board' && "hidden lg:flex",
          !sidebarOpen && "lg:w-0 lg:border-none"
        )}>
          <div className={cn("flex flex-col h-full lg:w-72 pb-16 lg:pb-0 w-full", !sidebarOpen && "hidden")}>
            <div className="hidden lg:flex px-6 border-b border-slate-100">
              <button 
                onClick={() => setActiveTab('users')} 
                className={cn("flex-1 py-4 text-xs font-bold uppercase tracking-widest transition-colors", activeTab === 'users' ? "text-black border-b-2 border-black" : "text-slate-400 hover:text-slate-600")}
              >
                Students
              </button>
              <button 
                onClick={() => setActiveTab('notes')} 
                className={cn("flex-1 py-4 text-xs font-bold uppercase tracking-widest transition-colors", activeTab === 'notes' ? "text-black border-b-2 border-black" : "text-slate-400 hover:text-slate-600")}
              >
                Notes
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto">
              {activeTab === 'users' && <UsersPanel />}
              {activeTab === 'notes' && <NotesPanel />}
            </div>
          </div>
        </aside>

        {/* Whiteboard (Hidden on mobile if another tab is active) */}
        <section className={cn("flex-1 relative flex flex-col", activeTab !== 'board' && "hidden lg:flex")}>
          <Whiteboard />
        </section>
      </main>
    </div>
  );
}
