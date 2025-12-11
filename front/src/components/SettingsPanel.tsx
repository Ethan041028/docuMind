import { useState, useEffect } from 'react';
import { Save, Plus, X, BrainCircuit, Loader2, Trash2, HelpCircle, Layers, Settings as SettingsIcon, FileText } from 'lucide-react';
import type { CustomFieldDefinition } from '../services/document.service';
import { PresetService, type Preset } from '../services/preset.service';

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onPresetsChange?: () => void;
}

export function SettingsPanel({ isOpen, onClose, onPresetsChange }: SettingsPanelProps) {
  const [loading, setLoading] = useState(false);
  const [presets, setPresets] = useState<Preset[]>([]);
  
  // Vue active : 'general' ou l'ID d'un preset
  const [activeView, setActiveView] = useState<string>('general');

  // --- ÉTAT GÉNÉRAL (Entreprise) ---
  const [generalSettings, setGeneralSettings] = useState({
    company_name: '',
    activity_description: '',
    default_currency: 'EUR'
  });

  // --- ÉTAT NOUVEAU PRESET ---
  const [isCreating, setIsCreating] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');

  // --- ÉTAT ÉDITION PRESET ---
  const [editingPreset, setEditingPreset] = useState<Preset | null>(null);
  
  // État pour l'ajout de champ dans un preset
  const [newField, setNewField] = useState<CustomFieldDefinition>({
    key: '', label: '', description: '', type: 'text'
  });

  // CHARGEMENT INITIAL
  useEffect(() => {
    if (isOpen) {
        loadGeneralSettings();
        loadPresets();
    }
  }, [isOpen]);

  const loadGeneralSettings = async () => {
      try {
          const res = await fetch('http://localhost:3000/api/settings');
          const data = await res.json();
          setGeneralSettings(data);
      } catch (e) { console.error(e); }
  };

  const loadPresets = async () => {
      try {
          const data = await PresetService.getAll();
          setPresets(data);
      } catch (e) { console.error(e); }
  };

  // --- LOGIQUE PRESETS ---
  const handleCreatePreset = async () => {
      if (!newPresetName) return;
      setLoading(true);
      try {
          const created = await PresetService.create({
              name: newPresetName,
              description: "Nouvelle configuration",
              custom_fields: []
          });
          setPresets([...presets, created]);
          setActiveView(created.id); // On bascule dessus
          setEditingPreset(created); // On l'édite
          setIsCreating(false);
          setNewPresetName('');
          if (onPresetsChange) onPresetsChange();
      } catch (e) { alert("Erreur création"); }
      setLoading(false);
  };

  const handleDeletePreset = async (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (!confirm("Supprimer ce preset ?")) return;
      await PresetService.delete(id);
      setPresets(presets.filter(p => p.id !== id));
      if (activeView === id) setActiveView('general');
      if (onPresetsChange) onPresetsChange();
  };

  // --- LOGIQUE CHAMPS PERSONNALISÉS (DANS UN PRESET) ---
  const addFieldToPreset = () => {
    if (newField.label && editingPreset) {
      const generatedKey = newField.label.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const updatedFields = [...editingPreset.custom_fields, { ...newField, key: generatedKey }];
      
      setEditingPreset({ ...editingPreset, custom_fields: updatedFields });
      setNewField({ key: '', label: '', description: '', type: 'text' });
    }
  };

  const removeFieldFromPreset = (key: string) => {
    if (editingPreset) {
        setEditingPreset({
            ...editingPreset,
            custom_fields: editingPreset.custom_fields.filter(f => f.key !== key)
        });
    }
  };

  // --- SAUVEGARDE GLOBALE (Général ou Preset) ---
  const handleSave = async () => {
      setLoading(true);
      try {
          if (activeView === 'general') {
             // Sauvegarde General
             await fetch('http://localhost:3000/api/settings', { 
                method: 'POST', 
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(generalSettings) 
             });
          } else if (editingPreset) {
             // Sauvegarde Preset (NOTE: Il faut une route PUT /api/presets/:id, 
             // sinon on supprime et recrée pour l'instant si tu n'as pas fait la route update)
             // Pour faire simple ici, on suppose que tu as implémenté create qui fait office d'update ou on triche :
             // L'idéal est d'ajouter une route PUT, mais pour tester vite, on peut supprimer/recréer ou juste UPDATE.
             
             // Astuce rapide : On utilise la création (si ton backend fait un UPSERT) ou on ajoute une route UPDATE.
             // Supposons qu'on ajoute une route PUT dans preset.service plus tard.
             // Pour l'instant, je te montre la logique UI.
             console.log("Sauvegarde Preset :", editingPreset);
             await fetch(`http://localhost:3000/api/presets/${editingPreset.id}`, { 
              method: 'PUT', 
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(editingPreset) 
              });
              if (onPresetsChange) onPresetsChange();
              alert("Preset sauvegardé !");
          }
      } catch (e) { alert("Erreur"); }
      setLoading(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl h-[85vh] overflow-hidden flex flex-row">
        
        {/* SIDEBAR GAUCHE (Navigation) */}
        <aside className="w-64 bg-slate-50 border-r border-slate-200 flex flex-col">
            <div className="p-6 border-b border-slate-200">
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                    <BrainCircuit className="text-indigo-600" /> Config IA
                </h2>
            </div>
            
            <nav className="flex-1 overflow-y-auto p-4 space-y-2">
                <button 
                    onClick={() => setActiveView('general')}
                    className={`w-full text-left px-4 py-3 rounded-lg flex items-center gap-3 transition-colors ${activeView === 'general' ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                    <SettingsIcon size={18} /> Général
                </button>

                <div className="pt-4 pb-2 text-xs font-bold text-slate-400 uppercase tracking-wider px-2">Mes Presets</div>
                
                {presets.map(p => (
                    <div key={p.id} 
                        onClick={() => { setActiveView(p.id); setEditingPreset(p); }}
                        className={`group flex items-center justify-between px-4 py-2.5 rounded-lg cursor-pointer transition-colors ${activeView === p.id ? 'bg-white border border-indigo-200 shadow-sm text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}
                    >
                        <div className="flex items-center gap-2 truncate">
                            <Layers size={16} />
                            <span className="truncate text-sm">{p.name}</span>
                        </div>
                        <button onClick={(e) => handleDeletePreset(p.id, e)} className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition">
                            <Trash2 size={14} />
                        </button>
                    </div>
                ))}

                {isCreating ? (
                    <div className="mt-2 p-2 bg-white border border-indigo-200 rounded-lg animate-in fade-in">
                        <input 
                            autoFocus
                            className="w-full text-sm p-1 border-b border-indigo-300 outline-none mb-2"
                            placeholder="Nom du preset..."
                            value={newPresetName}
                            onChange={e => setNewPresetName(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleCreatePreset()}
                        />
                        <div className="flex gap-2 justify-end">
                            <button onClick={() => setIsCreating(false)} className="text-xs text-slate-500">Annuler</button>
                            <button onClick={handleCreatePreset} className="text-xs bg-indigo-600 text-white px-2 py-1 rounded">OK</button>
                        </div>
                    </div>
                ) : (
                    <button onClick={() => setIsCreating(true)} className="w-full mt-2 flex items-center justify-center gap-2 py-2 border border-dashed border-slate-300 text-slate-500 rounded-lg hover:border-indigo-400 hover:text-indigo-600 transition text-sm">
                        <Plus size={16} /> Nouveau Preset
                    </button>
                )}
            </nav>
        </aside>

        {/* ZONE DROITE (Éditeur) */}
        <main className="flex-1 flex flex-col bg-white">
            <div className="flex-1 overflow-y-auto p-8">
                
                {activeView === 'general' ? (
                    /* VUE GÉNÉRALE */
                    <div className="space-y-6 max-w-2xl">
                        <h3 className="text-xl font-bold text-slate-800">Paramètres de l'Entreprise</h3>
                        <p className="text-slate-500">Ces informations servent de contexte global à l'IA si aucun preset n'est sélectionné.</p>
                        
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Nom de l'entreprise</label>
                                <input className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" 
                                    value={generalSettings.company_name} onChange={e => setGeneralSettings({...generalSettings, company_name: e.target.value})} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Activité</label>
                                <textarea className="w-full p-2.5 border rounded-lg h-24 focus:ring-2 focus:ring-indigo-500 outline-none" 
                                    value={generalSettings.activity_description} onChange={e => setGeneralSettings({...generalSettings, activity_description: e.target.value})} />
                            </div>
                        </div>
                    </div>
                ) : editingPreset ? (
                    /* VUE ÉDITEUR DE PRESET */
                    <div className="space-y-8">
                        <div className="border-b border-slate-100 pb-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                                        <FileText className="text-indigo-500" /> {editingPreset.name}
                                    </h3>
                                    <p className="text-slate-500 text-sm mt-1">Configurez ce que l'IA doit chercher pour ce type de document.</p>
                                </div>
                            </div>
                        </div>

                        {/* LISTE DES CHAMPS CUSTOM */}
                        <div className="bg-slate-50 rounded-xl p-6 border border-slate-100">
                            <h4 className="font-bold text-slate-700 mb-4 flex items-center gap-2">
                                <BrainCircuit size={18} /> Données à Extraire
                            </h4>

                            {/* Formulaire ajout champ */}
                            <div className="grid grid-cols-12 gap-3 mb-6">
                                <input type="text" placeholder="Nom du champ (ex: Salaire Net)" className="col-span-4 p-2 text-sm border rounded-lg" 
                                    value={newField.label} onChange={e => setNewField({...newField, label: e.target.value})} />
                                <select className="col-span-2 p-2 text-sm border rounded-lg"
                                    value={newField.type} onChange={e => setNewField({...newField, type: e.target.value as any})}>
                                    <option value="text">Texte</option>
                                    <option value="number">Nombre</option>
                                    <option value="date">Date</option>
                                </select>
                                <input type="text" placeholder="Description pour l'IA..." className="col-span-5 p-2 text-sm border rounded-lg" 
                                    value={newField.description} onChange={e => setNewField({...newField, description: e.target.value})} />
                                <button onClick={addFieldToPreset} className="col-span-1 bg-indigo-600 text-white rounded-lg flex items-center justify-center hover:bg-indigo-700"><Plus size={20}/></button>
                            </div>

                            {/* Liste champs existants */}
                            <div className="space-y-2">
                                {editingPreset.custom_fields.length === 0 && <p className="text-center text-slate-400 text-sm italic py-4">Aucun champ configuré. Ajoutez-en un au-dessus !</p>}
                                {editingPreset.custom_fields.map((field, idx) => (
                                    <div key={idx} className="flex items-center justify-between bg-white p-3 rounded-lg border border-slate-200 shadow-sm">
                                        <div className="flex items-center gap-4">
                                            <span className="bg-slate-100 text-slate-600 text-[10px] uppercase font-bold px-2 py-1 rounded">{field.type}</span>
                                            <div>
                                                <p className="font-bold text-sm text-slate-800">{field.label}</p>
                                                <p className="text-xs text-slate-500 italic">{field.description}</p>
                                            </div>
                                        </div>
                                        <button onClick={() => removeFieldFromPreset(field.key)} className="text-slate-300 hover:text-red-500"><Trash2 size={16}/></button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                ) : null}

            </div>

            {/* Footer Actions */}
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3 bg-white">
                <button onClick={onClose} className="px-5 py-2 text-slate-600 hover:bg-slate-50 rounded-lg transition font-medium">Fermer</button>
                <button onClick={handleSave} disabled={loading} className="px-6 py-2 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 transition flex items-center gap-2 shadow-lg shadow-indigo-200">
                    {loading ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />} Sauvegarder
                </button>
            </div>
        </main>
      </div>
    </div>
  );
}