import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useClassroomStore, Stroke } from '../store/classroomStore';
import { useAuthStore } from '../store/authStore';
import { Pen, Eraser, Trash2, Undo, Tag as TagIcon } from 'lucide-react';
import { cn } from '../lib/utils';
import { jsPDF } from 'jspdf';

const generateId = () => Math.random().toString(36).substring(2, 9);

export function Whiteboard() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const { strokes, channel, addStroke, updateStroke, deleteStroke, clearBoard, status, users } = useClassroomStore();
  const { userId, role } = useAuthStore();
  
  const [color, setColor] = useState('#2563eb');
  const [lineWidth, setLineWidth] = useState(3);
  const [tool, setTool] = useState<'pen' | 'eraser' | 'tag'>('pen');
  
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentStroke, setCurrentStroke] = useState<Stroke | null>(null);
  const [remoteActiveStrokes, setRemoteActiveStrokes] = useState<Record<string, Stroke>>({});
  const [confirmClear, setConfirmClear] = useState(false);

  // Tag editing state
  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [tagInputText, setTagInputText] = useState('');

  // Check if current user has permission
  const canWrite = role === 'tutor' || (users.find(u => u.user_id === userId)?.can_write ?? false);

  const drawStroke = useCallback((ctx: CanvasRenderingContext2D, stroke: Stroke) => {
    if (stroke.points.length === 0) return;
    
    if (stroke.type === 'tag') {
      const { x, y } = stroke.points[0];
      const text = stroke.text || '';
      
      ctx.globalCompositeOperation = 'source-over';
      ctx.font = 'bold 16px sans-serif';
      const textWidth = ctx.measureText(text).width;
      const padding = 12;
      const rectWidth = textWidth + padding * 2;
      const rectHeight = 36;
      
      const boxX = x + 15;
      const boxY = y - rectHeight - 15;
      
      // Draw tail
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(boxX + 10, boxY + rectHeight);
      ctx.lineTo(boxX + 25, boxY + rectHeight);
      ctx.closePath();
      ctx.fillStyle = stroke.color;
      ctx.fill();
      
      // Draw rect
      ctx.fillRect(boxX, boxY, rectWidth, rectHeight);
      
      // Draw text
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, boxX + padding, boxY + rectHeight / 2);
      
      return;
    }
    
    ctx.beginPath();
    
    // Properly erase if the color is white (which is our designated eraser color)
    if (stroke.color === '#ffffff') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = stroke.color;
    }
    
    ctx.lineWidth = stroke.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }
    ctx.stroke();
  }, []);

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw all completed strokes
    strokes.forEach(stroke => drawStroke(ctx, stroke));
    
    // Draw local active stroke
    if (currentStroke) {
      drawStroke(ctx, currentStroke);
    }
    
    // Draw remote active strokes
    Object.values(remoteActiveStrokes).forEach(stroke => drawStroke(ctx, stroke));
  }, [strokes, currentStroke, remoteActiveStrokes, drawStroke]);

  // Fixed Canvas Dimensions for Scrollable Whiteboard
  const CANVAS_WIDTH = 3000;
  const CANVAS_HEIGHT = 2000;

  // Initialize Canvas Size
  useEffect(() => {
    if (canvasRef.current) {
      const canvas = canvasRef.current;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = CANVAS_WIDTH * dpr;
      canvas.height = CANVAS_HEIGHT * dpr;
      canvas.style.width = `${CANVAS_WIDTH}px`;
      canvas.style.height = `${CANVAS_HEIGHT}px`;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
      }
      redrawCanvas();
    }
  }, [redrawCanvas]);

  // Redraw when strokes change
  useEffect(() => {
    redrawCanvas();
  }, [strokes, currentStroke, remoteActiveStrokes, redrawCanvas]);

  // Realtime Listeners for active drawing
  useEffect(() => {
    if (!channel) return;

    const handleDrawProgress = ({ payload }: any) => {
      setRemoteActiveStrokes(prev => ({
        ...prev,
        [payload.id]: payload.stroke
      }));
    };

    const handleDrawEnd = ({ payload }: any) => {
      setRemoteActiveStrokes(prev => {
        const next = { ...prev };
        delete next[payload.id];
        return next;
      });
      // The completed stroke will be received via the normal 'draw' broadcast in the store
    };

    channel.on('broadcast', { event: 'draw_progress' }, handleDrawProgress);
    channel.on('broadcast', { event: 'draw_end' }, handleDrawEnd);

    return () => {
      // Cleanup listeners if possible, though channel is managed by store
    };
  }, [channel]);

  // Drawing Handlers
  const getCoordinates = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (status === 'CLOSED' || !canWrite) return;
    
    const point = getCoordinates(e);
    
    if (tool === 'tag') {
      // Check if clicked near an existing tag to edit it
      const clickedTag = strokes.find(s => {
        if (s.type === 'tag' && s.points.length > 0) {
          const { x, y } = s.points[0];
          // Approximate distance to the anchor point
          return Math.hypot(x - point.x, y - point.y) < 50 || 
                 (point.x >= x && point.x <= x + 200 && point.y <= y && point.y >= y - 60);
        }
        return false;
      });

      if (clickedTag) {
        setEditingTagId(clickedTag.id);
        setTagInputText(clickedTag.text || '');
      } else {
        const newTag: Stroke = {
          id: generateId(),
          type: 'tag',
          color: color,
          width: 2,
          points: [point],
          text: '' // Initially empty
        };
        addStroke(newTag, true);
        setEditingTagId(newTag.id);
        setTagInputText('');
      }
      return;
    }
    
    // Ensure we capture pointer to keep drawing even if mouse leaves slightly
    (e.target as Element).setPointerCapture(e.pointerId);
    
    const newStroke: Stroke = {
      id: generateId(),
      type: 'path',
      color: tool === 'eraser' ? '#ffffff' : color, // Erase by drawing white (or bg color)
      width: tool === 'eraser' ? 20 : lineWidth,
      points: [point]
    };
    
    setCurrentStroke(newStroke);
    setIsDrawing(true);
    
    channel?.send({ type: 'broadcast', event: 'draw_progress', payload: { id: newStroke.id, stroke: newStroke } });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !currentStroke || status === 'CLOSED' || !canWrite) return;
    
    const point = getCoordinates(e);
    
    // Throttle updates slightly to avoid too many React renders/broadcasts, though points should all be captured
    // For simplicity we just capture them all. 
    const updatedStroke = {
      ...currentStroke,
      points: [...currentStroke.points, point]
    };
    
    setCurrentStroke(updatedStroke);
    
    // Broadcast progress (you might throttle this in a production app to save bandwidth)
    channel?.send({ type: 'broadcast', event: 'draw_progress', payload: { id: updatedStroke.id, stroke: updatedStroke } });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !currentStroke || status === 'CLOSED' || !canWrite) return;
    
    (e.target as Element).releasePointerCapture(e.pointerId);
    
    // Finalize stroke
    const point = getCoordinates(e);
    const finalStroke = {
      ...currentStroke,
      points: [...currentStroke.points, point]
    };
    
    setCurrentStroke(null);
    setIsDrawing(false);
    
    channel?.send({ type: 'broadcast', event: 'draw_end', payload: { id: finalStroke.id } });
    
    // Add to store and sync to DB (debounce inside store or just sync after every stroke for simplicity here)
    addStroke(finalStroke, true);
  };

  useEffect(() => {
    const handleDownload = () => {
      const pdf = new jsPDF('landscape', 'mm', 'a4');
      const canvas = canvasRef.current;
      
      if (canvas) {
        // Create temp canvas with white background
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const ctx = tempCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
          ctx.drawImage(canvas, 0, 0);
          const imgData = tempCanvas.toDataURL('image/jpeg', 0.8);
          // A4 dimensions: 297x210
          pdf.addImage(imgData, 'JPEG', 0, 0, 297, 198);
        }
      }

      const notes = useClassroomStore.getState().notes;
      if (notes.length > 0) {
        pdf.addPage();
        pdf.setFontSize(20);
        pdf.text("Class Notes", 20, 20);
        pdf.setFontSize(12);
        let y = 35;
        notes.forEach(note => {
           pdf.setFont('helvetica', 'bold');
           pdf.text(note.title, 20, y);
           y += 7;
           pdf.setFont('helvetica', 'normal');
           const lines = pdf.splitTextToSize(note.content, 250);
           pdf.text(lines, 20, y);
           y += lines.length * 7 + 10;
           if (y > 190) {
             pdf.addPage();
             y = 20;
           }
        });
      }
      
      pdf.save(`Classroom-Export-${new Date().toISOString().slice(0,10)}.pdf`);
    };

    window.addEventListener('download-pdf', handleDownload);
    return () => window.removeEventListener('download-pdf', handleDownload);
  }, []);

  return (
    <div className="flex flex-col h-full relative w-full overflow-hidden bg-slate-50">
      
      {/* Toolbar overlay */}
      <div 
        className="w-full px-2 sm:px-4 pt-2 sm:pt-4 pb-2 shrink-0 z-20 flex overflow-x-auto hide-scrollbar"
      >
        <div className="bg-white rounded-2xl border border-slate-200 px-3 sm:px-6 py-2 flex items-center justify-start gap-x-4 sm:gap-x-8 shadow-sm min-w-max">
          {status === 'CLOSED' ? (
            <div className="text-sm font-medium text-slate-500 px-4">
              Class is closed
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setTool('pen')}
                  className={cn("w-10 h-10 flex items-center justify-center rounded-xl transition-colors", tool === 'pen' ? "bg-slate-900 text-white" : "hover:bg-slate-100 text-slate-400")}
                  title="Pen"
                  disabled={!canWrite}
                >
                  <Pen className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setTool('eraser')}
                  className={cn("w-10 h-10 flex items-center justify-center rounded-xl transition-colors", tool === 'eraser' ? "bg-slate-900 text-white" : "hover:bg-slate-100 text-slate-400")}
                  title="Eraser"
                  disabled={!canWrite}
                >
                  <Eraser className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setTool('tag')}
                  className={cn("w-10 h-10 flex items-center justify-center rounded-xl transition-colors", tool === 'tag' ? "bg-slate-900 text-white" : "hover:bg-slate-100 text-slate-400")}
                  title="Add Tag"
                  disabled={!canWrite}
                >
                  <TagIcon className="w-5 h-5" />
                </button>
              </div>
              
              <div className="hidden sm:block h-8 w-px bg-slate-200"></div>
              
              <div className="flex items-center gap-3">
                {[
                  { hex: '#0f172a', class: 'bg-slate-900', ring: 'ring-slate-900' },
                  { hex: '#ef4444', class: 'bg-red-500', ring: 'ring-red-500' },
                  { hex: '#3b82f6', class: 'bg-blue-500', ring: 'ring-blue-500' },
                  { hex: '#10b981', class: 'bg-emerald-500', ring: 'ring-emerald-500' }
                ].map(c => (
                  <button
                    key={c.hex}
                    onClick={() => { setColor(c.hex); setTool('pen'); }}
                    disabled={!canWrite}
                    className={cn(
                      "w-6 h-6 rounded-full transition-transform",
                      c.class,
                      color === c.hex && tool === 'pen' ? `ring-2 ring-offset-2 ${c.ring}` : "hover:scale-110"
                    )}
                  />
                ))}
              </div>

              <div className="hidden sm:block h-8 w-px bg-slate-200"></div>
              
              <input 
                type="range" 
                min="1" max="20" 
                value={lineWidth} 
                onChange={e => setLineWidth(parseInt(e.target.value))}
                disabled={!canWrite}
                className="w-24 accent-slate-900"
              />
              
              {role === 'tutor' && (
                <>
                  <div className="hidden sm:block h-8 w-px bg-slate-200"></div>
                  <div className="flex items-center gap-2">
                    {confirmClear ? (
                      <>
                        <button
                          onClick={() => {
                            clearBoard();
                            setConfirmClear(false);
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider text-white bg-red-500 hover:bg-red-600 transition-colors"
                        >
                          Confirm
                        </button>
                        <button
                          onClick={() => setConfirmClear(false)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider text-slate-500 hover:bg-slate-100 transition-colors"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => setConfirmClear(true)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider text-red-500 hover:bg-red-50 transition-colors"
                        title="Clear Board"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Whiteboard Canvas */}
      <div 
        className="flex-1 overflow-auto bg-white sm:mx-4 sm:mb-4 rounded-none sm:rounded-2xl border-0 sm:border border-slate-200 relative card-shadow"
        ref={containerRef}
      >
        <div 
          className="relative whiteboard-grid"
          style={{ width: CANVAS_WIDTH, height: CANVAS_HEIGHT }}
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={cn(
              "absolute inset-0 touch-none",
              canWrite && status === 'OPEN' ? "cursor-crosshair" : "cursor-not-allowed"
            )}
          />

          {/* Tag Editor Overlay */}
          {editingTagId && (() => {
            const tag = strokes.find(s => s.id === editingTagId);
            if (!tag || !tag.points[0]) return null;
            const { x, y } = tag.points[0];
            
            return (
              <div 
                className="absolute z-50 bg-white rounded-xl shadow-2xl border border-slate-200 p-3 flex flex-col gap-3 animate-in zoom-in-95 duration-200"
                style={{ 
                  left: x + 15, 
                  top: y - 100, // Position above the tag
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onPointerMove={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    autoFocus
                    placeholder="Enter tag text..."
                    value={tagInputText}
                    onChange={(e) => setTagInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        updateStroke(editingTagId, { text: tagInputText.trim() }, true);
                        setEditingTagId(null);
                      }
                    }}
                    className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 min-w-[200px]"
                  />
                </div>
                <div className="flex justify-between items-center gap-2">
                  <button
                    onClick={() => {
                      deleteStroke(editingTagId, true);
                      setEditingTagId(null);
                    }}
                    className="text-red-500 hover:bg-red-50 p-2 rounded-lg transition-colors"
                    title="Delete Tag"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setEditingTagId(null)}
                      className="px-3 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-lg transition-colors uppercase tracking-wider"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        updateStroke(editingTagId, { text: tagInputText.trim() }, true);
                        setEditingTagId(null);
                      }}
                      className="px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors uppercase tracking-wider"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
      
      <div className="absolute top-8 left-8 flex gap-2 pointer-events-none z-10">
        {Object.entries(remoteActiveStrokes).map(([id, stroke]) => (
          <div key={id} className="bg-emerald-500 text-white text-[10px] px-2 py-1 rounded font-bold uppercase shadow-lg">
            Writing...
          </div>
        ))}
        {!canWrite && status === 'OPEN' && (
            <div className="bg-red-500 text-white text-[10px] px-2 py-1 rounded font-bold uppercase shadow-lg">
              Read Only
            </div>
        )}
      </div>
    </div>
  );
}
