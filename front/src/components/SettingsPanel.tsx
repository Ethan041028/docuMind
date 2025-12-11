import { useState, useEffect } from 'react';
import { X, Save, BrainCircuit, Loader2 } from 'lucide-react';
import { SettingsService } from '../services/settings.service';

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SettingsPanel({ isOpen, onClose }: SettingsPanelProps) {
  const [context, setContext] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Charger le contexte à l'ouverture
  useEffect(() => {
    if (isOpen) {
      loadSettings();
    }
  }, [isOpen]);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const data = await SettingsService.get();
      setContext(data.company_context || '');
    } catch (error) {
      console.error("Erreur chargement settings", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await SettingsService.update(context);
      onClose(); // On ferme après sauvegarde
      alert("Cerveau mis à jour ! 🧠");
    } catch (error) {
      alert("Erreur lors de la sauvegarde.");
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Fond sombre cliquable */}
      <div 
        className="absolute inset-0 bg-slate-900/20 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />

      {/* Panneau Latéral */}
      <div className="relative w-full max-w-md bg-white h-full shadow-2xl animate-in slide-in-from-right duration-300 flex flex-col">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-violet-600 to-purple-600 text-white">
          <div className="flex items-center gap-3">
            <BrainCircuit size={24} className="text-purple-200" />
            <div>
              <h2 className="font-bold text-lg">Cerveau de l'Entreprise</h2>
              <p className="text-xs text-purple-200">Apprenez à l'IA qui vous êtes.</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Contenu */}
        <div className="flex-1 p-6 overflow-y-auto bg-slate-50">
          
          <div className="bg-white p-5 rounded-xl border border-purple-100 shadow-sm mb-6">
            <h3 className="font-semibold text-slate-800 mb-2 flex items-center gap-2">
              <span className="bg-purple-100 text-purple-700 w-6 h-6 flex items-center justify-center rounded-full text-xs">1</span>
              Décrivez votre activité
            </h3>
            <p className="text-sm text-slate-500 mb-4">
              Plus vous êtes précis, mieux l'IA classera vos documents automatiquement.
            </p>
            
            {loading ? (
              <div className="flex justify-center py-8 text-purple-600">
                <Loader2 className="animate-spin" />
              </div>
            ) : (
              <textarea
                value={context}
                onChange={(e) => setContext(e.target.value)}
                placeholder="Exemple : Nous sommes une boulangerie artisanale à Lyon. Nos fournisseurs principaux sont 'Farines du Sud' et 'Metro'. Nous avons 3 employés..."
                className="w-full h-64 p-4 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none resize-none leading-relaxed"
              />
            )}
          </div>

          <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 text-xs text-blue-700">
            💡 <strong>Astuce :</strong> Mentionnez vos noms de fournisseurs récurrents, vos types de clients et vos codes comptables si vous en avez.
          </div>

        </div>

        {/* Footer Actions */}
        <div className="p-6 border-t border-slate-100 bg-white">
          <button
            onClick={handleSave}
            disabled={saving || loading}
            className="w-full bg-purple-600 hover:bg-purple-700 text-white font-semibold py-3 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-purple-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? <Loader2 className="animate-spin" /> : <Save size={18} />}
            {saving ? "Enregistrement..." : "Sauvegarder le contexte"}
          </button>
        </div>

      </div>
    </div>
  );
}