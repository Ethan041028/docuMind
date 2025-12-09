import { FileText, Calendar, HardDrive } from 'lucide-react';
// On importe le type Document depuis le service pour être cohérent
import type { Document } from '../services/document.service';

interface DocumentCardProps {
  doc: Document;
}

export function DocumentCard({ doc }: DocumentCardProps) {
  const date = new Date(doc.created_at).toLocaleDateString('fr-FR', {
    day: 'numeric', month: 'short', year: 'numeric'
  });

  const size = doc.size_bytes 
    ? (doc.size_bytes / 1024 / 1024).toFixed(2) + ' MB' 
    : 'N/A';

  return (
    <div className="group bg-white rounded-xl border border-slate-200 p-5 hover:shadow-lg hover:border-blue-200 transition-all duration-300 cursor-pointer">
      <div className="flex justify-between items-start mb-4">
        <div className="bg-blue-50 p-3 rounded-lg text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
          <FileText size={24} />
        </div>
        {doc.category && (
          <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-500 px-2 py-1 rounded-full">
            {doc.category}
          </span>
        )}
      </div>

      <h3 className="font-semibold text-slate-800 truncate mb-2" title={doc.original_filename}>
        {doc.original_filename}
      </h3>
      
      <p className="text-sm text-slate-500 line-clamp-2 mb-4 h-10">
        {doc.summary || "Aucun résumé disponible."}
      </p>

      <div className="flex items-center gap-4 text-xs text-slate-400 border-t border-slate-100 pt-3">
        <div className="flex items-center gap-1">
          <Calendar size={12} />
          {date}
        </div>
        <div className="flex items-center gap-1">
          <HardDrive size={12} />
          {size}
        </div>
      </div>
    </div>
  );
}