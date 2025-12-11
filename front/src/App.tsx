import { useState, useEffect } from 'react';
import { 
  UploadCloud, FileText, CheckCircle, Loader2, LayoutGrid, 
  Sparkles, FolderOpen, Home, Settings, Menu, Folder, Search, X
} from 'lucide-react';
import { DocumentCard } from './components/DocumentCard';
import { DocumentPanel } from './components/DocumentPanel';
import { DocumentService, type Document, type UploadResponse, type AiFilter } from './services/document.service';
import { SettingsPanel } from './components/SettingsPanel';
import { ValidationModal } from './components/ValidationModal'; // <--- NOUVEAU
import { PresetService, type Preset } from './services/preset.service';

function App() {
  // --- ÉTATS GLOBAUX ---
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<UploadResponse | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('');
  
  // --- ÉTATS RECHERCHE & NAVIGATION ---
  const [searchTerm, setSearchTerm] = useState('');
  const [aiFilters, setAiFilters] = useState<AiFilter | null>(null);
  const [isSearchingAi, setIsSearchingAi] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('all'); 

  // --- ÉTAT VALIDATION (LE SAS) ---
  const [validationData, setValidationData] = useState<UploadResponse | null>(null);

  // --- CHARGEMENT INITIAL ---
  useEffect(() => {
    loadDocuments();
    loadPresets();
  }, []);

  const loadPresets = async () => {
    try { setPresets(await PresetService.getAll()); } catch(e) {}
};

  const loadDocuments = async () => {
    try {
      const docs = await DocumentService.getAll();
      setDocuments(docs);
    } catch (error) {
      console.error("Erreur chargement:", error);
    }
  };

  // --- GESTION UPLOAD ---
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setResult(null);
    }
  };

const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    try {
        // NOTE: Il faut modifier DocumentService.upload pour accepter le 2eme argument (voir plus bas)
        const data = await DocumentService.upload(file, selectedPresetId);
        setValidationData(data);
        setFile(null);
    } catch (error) { alert("Erreur"); } finally { setLoading(false); }
};

  // NOUVEAU : Appelé quand la modale se ferme après validation
  const handleValidationComplete = async () => {
    setValidationData(null); // On ferme la modale
    await loadDocuments();   // On rafraîchit la liste (le doc est maintenant validé)
    setActiveTab('all');     // On revient sur la vue globale
  };

  const handleDeleteDocument = async (id: string) => {
    if (confirm("Supprimer ce document ?")) {
      await DocumentService.delete(id);
      setSelectedDoc(null);
      await loadDocuments();
    }
  };

  // --- GESTION RECHERCHE IA (Le Cerveau) ---
  const handleSearchSubmit = async (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && searchTerm.trim().length > 0) {
      setIsSearchingAi(true);
      try {
        const filters = await DocumentService.parseSearch(searchTerm);
        console.log("🔍 Filtres IA appliqués :", filters);
        setAiFilters(filters);
      } catch (err) {
        console.error(err);
      } finally {
        setIsSearchingAi(false);
      }
    }
  };

  useEffect(() => {
    if (searchTerm === '') setAiFilters(null);
  }, [searchTerm]);

  // --- LOGIQUE DE FILTRAGE ---
  const categories = Array.from(new Set(documents.map(d => d.category || 'Non classé')));

  const filteredDocuments = documents.filter(doc => {
    if (aiFilters) {
        let matches = true;
        if (aiFilters.category) {
            if (!doc.category || !doc.category.toLowerCase().includes(aiFilters.category.toLowerCase())) {
               // matches = false; // (Optionnel: strict ou souple)
            }
        }
        const docDate = new Date(doc.created_at);
        if (aiFilters.startDate) {
            const start = new Date(aiFilters.startDate);
            start.setHours(0, 0, 0, 0);
            if (docDate < start) matches = false;
        }
        if (aiFilters.endDate) {
            const end = new Date(aiFilters.endDate);
            end.setHours(23, 59, 59, 999);
            if (docDate > end) matches = false;
        }
        if (aiFilters.possibleKeywords && aiFilters.possibleKeywords.length > 0) {
             const hasMatch = aiFilters.possibleKeywords.some((kw: string) => {
                 const searchIn = kw.toLowerCase();
                 return doc.original_filename.toLowerCase().includes(searchIn) ||
                        (doc.summary && doc.summary.toLowerCase().includes(searchIn)) ||
                        (doc.category && doc.category.toLowerCase().includes(searchIn));
             });
             if (!hasMatch) matches = false;
        }
        return matches;
    }

    const matchesTab = activeTab === 'all' || (doc.category || 'Non classé') === activeTab;
    const matchesSearch = doc.original_filename.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (doc.summary && doc.summary.toLowerCase().includes(searchTerm.toLowerCase()));

    return matchesTab && matchesSearch;
  });

  // --- RENDU UI ---
  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-900 overflow-hidden">
      
      {/* 1. SIDEBAR */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col hidden md:flex">
        <div className="h-16 flex items-center px-6 border-b border-slate-100">
          <div className="bg-blue-600 text-white p-1.5 rounded-lg mr-2 shadow-sm">
            <FileText size={20} />
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-800">DocuMind</span>
        </div>

        <nav className="p-4 space-y-1">
          <button 
            onClick={() => setActiveTab('all')}
            className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors
              ${activeTab === 'all' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}
            `}
          >
            <Home size={18} /> Tous les documents
          </button>
        </nav>

        <div className="px-6 py-4">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Dossiers IA</h3>
          <div className="space-y-1">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveTab(cat)}
                className={`w-full flex items-center justify-between px-2 py-1.5 text-sm rounded-md transition-colors
                  ${activeTab === cat ? 'bg-white shadow-sm text-blue-600 ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-800'}
                `}
              >
                <div className="flex items-center gap-2">
                  <Folder size={14} className={activeTab === cat ? 'text-blue-500' : 'text-slate-400'} />
                  <span className="truncate max-w-[120px]">{cat}</span>
                </div>
                <span className="text-xs bg-slate-100 px-1.5 py-0.5 rounded-full text-slate-500">
                  {documents.filter(d => (d.category || 'Non classé') === cat).length}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-auto p-4 border-t border-slate-100">
          <button 
            onClick={() => setIsSettingsOpen(true)}
            className="flex items-center gap-3 text-sm text-slate-500 hover:text-slate-800 transition-colors w-full"
          >
            <Settings size={18} /> Paramètres IA
          </button>
        </div>
      </aside>

      {/* 2. ZONE PRINCIPALE */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        
        {/* HEADER */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0 gap-6">
          <div className="flex items-center gap-4 flex-1">
            <button className="md:hidden text-slate-500"><Menu /></button>
            
            <h1 className="text-xl font-bold text-slate-800 capitalize hidden md:block w-40 shrink-0">
              {activeTab === 'all' ? 'Vue d\'ensemble' : activeTab}
            </h1>

            {/* BARRE DE RECHERCHE */}
            <div className="relative max-w-lg w-full group">
               {isSearchingAi ? (
                 <Loader2 className="absolute left-3 top-1/2 -translate-y-1/2 text-blue-500 animate-spin" size={18} />
               ) : (
                 <Search className={`absolute left-3 top-1/2 -translate-y-1/2 ${aiFilters ? 'text-blue-600' : 'text-slate-400'}`} size={18} />
               )}
               
               <input 
                 type="text" 
                 placeholder="Demandez à l'IA : 'Mes bulletins de paie de 2024'..." 
                 value={searchTerm}
                 onChange={(e) => setSearchTerm(e.target.value)}
                 onKeyDown={handleSearchSubmit}
                 className={`w-full bg-slate-100 border-transparent focus:bg-white focus:border-blue-500 focus:ring-0 text-slate-800 text-sm rounded-lg pl-10 pr-10 py-2.5 transition-all border
                   ${aiFilters ? 'ring-2 ring-blue-50 border-blue-200 bg-blue-50/30' : ''}
                 `}
               />
               
               {searchTerm && (
                 <button 
                    onClick={() => {setSearchTerm(''); setAiFilters(null);}}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                 >
                   <X size={14} />
                 </button>
               )}
            </div>
          </div>
          
          <div className="text-sm text-slate-400 shrink-0 hidden sm:block">
            {filteredDocuments.length} doc{filteredDocuments.length > 1 ? 's' : ''}
          </div>
        </header>

        {/* CONTENU */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8 scroll-smooth">
          <div className="max-w-7xl mx-auto space-y-8">

            <div className="flex justify-center mb-4">
              <select 
                  value={selectedPresetId} 
                  onChange={(e) => setSelectedPresetId(e.target.value)}
                  className="bg-white border border-slate-300 text-slate-700 text-sm rounded-full px-4 py-2 shadow-sm focus:ring-2 focus:ring-blue-500 outline-none"
              >
                  <option value="">✨ IA Générale (Mode Auto)</option>
                  {presets.map(p => (
                      <option key={p.id} value={p.id}>📂 {p.name}</option>
                  ))}
              </select>
            </div>
            
            {/* ZONE D'UPLOAD */}
            <section className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 flex flex-col items-center justify-center text-center hover:border-blue-400 transition-colors group shadow-sm">
              {!loading ? (
                <>
                  <input type="file" id="upload" className="hidden" onChange={handleFileChange} accept=".pdf, .docx, .txt, .jpg, .jpeg, .png, .webp" />
                  <label htmlFor="upload" className="cursor-pointer w-full h-full flex flex-col items-center gap-3">
                    <div className="bg-blue-50 text-blue-600 p-3 rounded-full group-hover:scale-110 transition-transform">
                      <UploadCloud size={24} />
                    </div>
                    <div>
                      <span className="text-blue-600 font-medium hover:underline">Cliquez pour uploader</span>
                      <span className="text-slate-400"> ou glissez un PDF</span>
                    </div>
                  </label>
                  {file && (
                    <div className="mt-4 flex items-center gap-3 bg-slate-50 px-4 py-2 rounded-lg border border-slate-200 animate-in fade-in">
                      <span className="text-sm font-medium">{file.name}</span>
                      <button 
                        onClick={handleUpload}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded-md font-bold transition-colors flex items-center gap-2"
                      >
                        <Sparkles size={12} /> Analyser
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-2">
                  <div className="flex items-center gap-2 text-blue-600 font-medium">
                    <Loader2 className="animate-spin" /> Analyse intelligente en cours...
                  </div>
                </div>
              )}
            </section>

            {/* GRILLE DE DOCUMENTS */}
            <section>
              {filteredDocuments.length === 0 ? (
                <div className="text-center py-20">
                  <div className="bg-slate-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                    <Search size={32} />
                  </div>
                  
                  <h3 className="text-lg font-semibold text-slate-700">Aucun résultat trouvé</h3>
                  
                  {aiFilters ? (
                    <div className="max-w-md mx-auto mt-4 bg-white border border-blue-100 p-5 rounded-xl text-sm text-slate-600 shadow-sm animate-in slide-in-from-bottom-2">
                      <p className="font-bold flex items-center justify-center gap-2 mb-3 text-blue-700">
                        <Sparkles size={16} /> Rapport de l'assistant IA
                      </p>
                      <div className="text-left space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-100">
                        {aiFilters.category && <div>📂 Catégorie : <b className="text-slate-800">{aiFilters.category}</b></div>}
                        {aiFilters.startDate && <div>📅 Depuis le : <b className="text-slate-800">{aiFilters.startDate}</b></div>}
                        {aiFilters.endDate && <div>📅 Jusqu'au : <b className="text-slate-800">{aiFilters.endDate}</b></div>}
                        {aiFilters.possibleKeywords && aiFilters.possibleKeywords.length > 0 && (
                          <div>🔑 Mots-clés tentés : <i className="text-blue-600">{aiFilters.possibleKeywords.join(", ")}</i></div>
                        )}
                      </div>
                      <button 
                        onClick={() => {setSearchTerm(''); setAiFilters(null);}}
                        className="mt-4 text-blue-600 hover:text-blue-800 font-medium text-xs border border-blue-200 px-3 py-1.5 rounded-full hover:bg-blue-50 transition-colors"
                      >
                        Effacer les filtres
                      </button>
                    </div>
                  ) : (
                    <p className="text-slate-400 mt-2">Essayez de reformuler ou d'utiliser d'autres mots-clés.</p>
                  )}
                </div>
              ) : (
                <>
                   {aiFilters && (
                     <div className="mb-4 flex items-center gap-2 text-sm text-blue-600 bg-blue-50 px-3 py-2 rounded-lg border border-blue-100 w-fit animate-in fade-in">
                        <Sparkles size={14} /> 
                        Résultats filtrés par IA pour : <b>"{searchTerm}"</b>
                     </div>
                   )}
                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in duration-500">
                    {filteredDocuments.map((doc) => (
                      <div key={doc.id} onClick={() => setSelectedDoc(doc)}>
                        <DocumentCard doc={doc} />
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>

          </div>
        </div>
      </main>

      {/* Side Panel (Détails & Chat) */}
      <DocumentPanel 
        doc={selectedDoc} 
        onClose={() => setSelectedDoc(null)} 
        onDelete={handleDeleteDocument}
      />

      {/* Panneau Paramètres */}
      <SettingsPanel 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        onPresetsChange={loadPresets}
      />

      {/* 🚀 MODALE DE VALIDATION (Le SAS) */}
      {validationData && (
        <ValidationModal 
            data={validationData}
            // On passe la liste des catégories actuelles
            existingFolders={categories} 
            onClose={() => setValidationData(null)}
            onValidate={handleValidationComplete}
        />
      )}

    </div>
  );
}

export default App;