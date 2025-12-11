import { useState } from 'react';
import { Check, Edit2, Plus, Sparkles, AlertCircle, Folder } from 'lucide-react';
import { DocumentService } from '../services/document.service';
import type { UploadResponse } from '../services/document.service';

interface ValidationModalProps {
  data: UploadResponse;
  existingFolders: string[]; // <--- NOUVELLE PROP
  onClose: () => void;
  onValidate: () => void;
}

export function ValidationModal({ data, existingFolders, onClose, onValidate }: ValidationModalProps) {
  // ... (Le début reste pareil)
  const { file, ai_analysis } = data;
  const [loading, setLoading] = useState(false);
  const [category, setCategory] = useState(ai_analysis.category || 'Divers');
  const [isEditingCategory, setIsEditingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  // On filtre les doublons et on trie pour avoir une liste propre
  const suggestions = Array.from(new Set([...existingFolders, 'Divers', 'A Classer'])).sort();

  const handleConfirm = async () => {
    setLoading(true);
    try {
      if (category !== ai_analysis.category) {
        // 1. Mise à jour du document
        await DocumentService.updateCategory(file.id, category);
        
        // 2. APPRENTISSAGE (FEEDBACK LOOP) 🧠
        // Si c'est une catégorie que l'IA ne connaissait pas, on l'ajoute aux settings !
        // (Tu devras créer cette fonction dans DocumentService, voir plus bas)
        await DocumentService.learnNewCategory(category);
      }
      onValidate(); 
    } catch (e) {
      alert("Erreur validation");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in zoom-in-95 duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100">
        
{/* HEADER : Résultat IA DYNAMIQUE */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white relative overflow-hidden">
          {/* ... Titres ... */}
          
          <div className="mt-4 bg-white/10 backdrop-blur-md rounded-xl p-4 border border-white/20 grid grid-cols-2 gap-4">
             {/* On affiche dynamiquement tout ce qui est dans extracted_data */}
             {Object.entries(ai_analysis.extracted_data || {}).map(([key, value]) => (
                <div key={key} className="flex flex-col">
                    <span className="text-[10px] uppercase tracking-wider opacity-70 mb-0.5">
                        {key.replace(/_/g, ' ')} {/* ex: nom_locataire -> nom locataire */}
                    </span>
                    <span className="font-bold text-lg truncate" title={String(value)}>
                        {value === null ? '-' : String(value)}
                    </span>
                </div>
             ))}
          </div>
        </div>

        {/* BODY : Formulaire de Validation */}
        <div className="p-6 space-y-6">
            
            {/* Résumé */}
            <div>
                <label className="text-xs font-semibold text-slate-500 uppercase">Résumé du document</label>
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-sm text-slate-700 mt-1">
                    {ai_analysis.summary}
                </div>
            </div>

            {/* Catégorie (Le point crucial) */}
            <div>
                <label className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-2">
                    Catégorie proposée
                    {ai_analysis.category === "Non classé" && <span className="text-red-500 flex items-center gap-1 text-[10px]"><AlertCircle size={10}/> À définir</span>}
                </label>
                
                {!isEditingCategory ? (
                  // ... (Affichage actuel)
                  <div className="mt-1 flex gap-2">
                    <div className="flex-1 flex items-center justify-between bg-blue-50 border border-blue-200 text-blue-800 px-4 py-3 rounded-xl font-medium">
                      <div className="flex items-center gap-2">
                        <Folder size={18} />
                        {category}
                      </div>
                      <button onClick={() => setIsEditingCategory(true)} className="text-blue-500 hover:text-blue-700 bg-white p-1.5 rounded-full shadow-sm hover:shadow-md transition">
                        <Edit2 size={14} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-1 bg-white border border-slate-300 rounded-xl p-3 shadow-sm animate-in fade-in slide-in-from-top-2">
                    <p className="text-xs text-slate-400 mb-2">Dossiers existants :</p>
                    {/* C'est ICI qu'on utilise la vraie liste 'suggestions' */}
                    <div className="flex flex-wrap gap-2 mb-3 max-h-40 overflow-y-auto">
                      {suggestions.map(cat => (
                        <button 
                          key={cat}
                          onClick={() => { setCategory(cat); setIsEditingCategory(false); }}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition
                            ${category === cat ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-blue-300'}
                          `}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    {/* ... (Input pour créer nouveau reste pareil) */}
                     <div className="flex gap-2 border-t pt-3 border-slate-100">
                       <input 
                        type="text" 
                        placeholder="Ou nouveau dossier..."
                        className="flex-1 text-sm bg-slate-50 border-transparent rounded-lg focus:bg-white focus:border-blue-500 transition px-3"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                       />
                       <button 
                        onClick={() => { 
                          if(newCategoryName) { setCategory(newCategoryName); setIsEditingCategory(false); }
                        }}
                        className="bg-black text-white p-2 rounded-lg hover:bg-gray-800"
                       >
                        <Plus size={16} />
                       </button>
                    </div>
                  </div>
                )}
            </div>
        </div>

        {/* FOOTER : Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex gap-3">
            <button 
                onClick={onClose}
                className="flex-1 py-3 text-slate-600 font-medium hover:bg-slate-200 rounded-xl transition"
            >
                Supprimer
            </button>
            <button 
                onClick={handleConfirm}
                disabled={loading}
                className="flex-[2] py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-200 transition flex items-center justify-center gap-2"
            >
                {loading ? 'Validation...' : (
                    <>
                        <Check size={20} />
                        Confirmer le classement
                    </>
                )}
            </button>
        </div>

      </div>
    </div>
  );
}