import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

export function Home() {
  return (
    <div className="min-h-screen bg-[#f5f5f5] flex flex-col items-center justify-center p-6 text-slate-800 font-sans">
      <div className="mb-12 text-center">
        <div className="bg-slate-900 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6 card-shadow">
          <BookOpen className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight mb-3">My Tutoring Classroom</h1>
        <p className="text-slate-500">Choose your class to get started</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-6 w-full max-w-2xl">
        {/* Grade 9 */}
        <div className="flex-1 bg-white p-8 rounded-3xl border border-slate-200 text-center card-shadow transition-shadow hover:shadow-lg">
          <h2 className="text-2xl font-bold mb-2">Grade 9</h2>
          <p className="text-sm text-slate-500 mb-8 font-medium">Algebra, Geometry & Science</p>
          <Link 
            to="/class/grade-9/login"
            className="block w-full py-3 px-6 bg-slate-900 hover:bg-slate-800 text-white font-bold uppercase tracking-wider text-sm rounded-xl transition-colors"
          >
            Join Class
          </Link>
        </div>

        {/* Grade 11 */}
        <div className="flex-1 bg-white p-8 rounded-3xl border border-slate-200 text-center card-shadow transition-shadow hover:shadow-lg">
          <h2 className="text-2xl font-bold mb-2">Grade 11</h2>
          <p className="text-sm text-slate-500 mb-8 font-medium">Calculus, Physics & Chemistry</p>
          <Link 
            to="/class/grade-11/login"
            className="block w-full py-3 px-6 bg-slate-900 hover:bg-slate-800 text-white font-bold uppercase tracking-wider text-sm rounded-xl transition-colors"
          >
            Join Class
          </Link>
        </div>
      </div>
    </div>
  );
}
