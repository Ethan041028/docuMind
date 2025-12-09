import { useState, useRef, useEffect } from 'react';
import { X, Trash2, Download, FileText, Calendar, Send, MessageSquare, Info, Bot, User } from 'lucide-react';
import type { Document } from '../services/document.service';
import { DocumentService } from '../services/document.service';

interface DocumentPanelProps {
  doc: Document | null;
  onClose: () => void;
  onDelete: (id: string) => void;
}

interface Message {
  role: 'user' | 'ai';
  content: string;
}

export function DocumentPanel({ doc, onClose, onDelete }: DocumentPanelProps) {
  // Etats pour le Chat
  const [activeTab, setActiveTab] = useState<'info' | 'chat'>('info');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loadingChat, setLoadingChat] = useState(false);
  
  // Ref pour le scroll automatique du chat
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Reset quand on change de document
  useEffect(() => {
    if (doc) {
      setActiveTab('info');
      setMessages([]);
      setInput('');
    }
  }, [doc]);

  // Scroll automatique vers le bas du chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeTab]);

  if (!doc) return null;

  const date = new Date(doc.created_at).toLocaleDateString('fr-FR', {
    day: 'numeric', month: 'long', year: 'numeric'
  });

  const handleDownload = async () => {
    try {
      const url = await DocumentService.getDownloadUrl(doc.id);
      window.open(url, '_blank');
    } catch (error) {
      alert("Erreur lors du téléchargement.");
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || loadingChat) return;

    const userQuestion = input;
    setInput(''); // On vide l'input tout de suite
    
    // 1. Ajouter le message utilisateur
    setMessages(prev => [...prev, { role: 'user', content: userQuestion }]);
    setLoadingChat(true);

    try {
      // 2. Appel API
      const answer = await DocumentService.chat(doc.id, userQuestion);
      
      // 3. Ajouter la réponse IA
      setMessages(prev => [...prev, { role: 'ai', content: answer }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'ai', content: "Désolé, je n'ai pas réussi à analyser le document pour le moment." }]);
    } finally {
      setLoadingChat(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-slate-900/20 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />

      {/* Panel */}
      <div className="relative w-full max-w-lg bg-white h-full shadow-2xl animate-in slide-in-from-right duration-300 flex flex-col">
        
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-white z-10">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="bg-blue-600 text-white p-2 rounded-lg shrink-0 shadow-md shadow-blue-200">
              <FileText size={20} />
            </div>
            <div className="overflow-hidden">
              <h2 className="font-bold text-slate-800 truncate text-base" title={doc.original_filename}>
                {doc.original_filename}
              </h2>
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <Calendar size={10} /> {date}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>

        {/* Navigation Onglets */}
        <div className="flex border-b border-slate-100 px-6">
          <button
            onClick={() => setActiveTab('info')}
            className={`flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 border-b-2 transition-colors ${
              activeTab === 'info' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Info size={16} /> Informations
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 border-b-2 transition-colors ${
              activeTab === 'chat' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <MessageSquare size={16} /> Discussion IA
          </button>
        </div>

        {/* CONTENU PRINCIPAL */}
        <div className="flex-1 overflow-y-auto bg-slate-50/50">
          
          {/* ONGLET INFO */}
          {activeTab === 'info' && (
            <div className="p-6 space-y-8 animate-in fade-in duration-300">
              <section>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Résumé Automatique</h3>
                <div className="bg-white p-5 rounded-xl border border-slate-200 text-slate-700 leading-relaxed text-sm shadow-sm">
                  {doc.summary || "Analyse en cours..."}
                </div>
              </section>

              <section>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Détails</h3>
                <div className="flex flex-wrap gap-2">
                  <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-semibold">
                    {doc.category}
                  </span>
                  <span className="px-3 py-1 bg-slate-200 text-slate-600 rounded-full text-xs font-medium">
                    {(doc.size_bytes / 1024 / 1024).toFixed(2)} MB
                  </span>
                </div>
              </section>

              {/* Actions */}
              <div className="pt-6 border-t border-slate-200 grid grid-cols-2 gap-4">
                <button 
                  onClick={handleDownload}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm"
                >
                  <Download size={18} /> Télécharger
                </button>
                <button 
                  onClick={() => onDelete(doc.id)}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-red-50 text-red-600 font-medium hover:bg-red-100 border border-red-100 transition-colors"
                >
                  <Trash2 size={18} /> Supprimer
                </button>
              </div>
            </div>
          )}

          {/* ONGLET CHAT */}
          {activeTab === 'chat' && (
            <div className="flex flex-col h-full animate-in fade-in duration-300">
              
              {/* Zone des messages */}
              <div className="flex-1 p-4 space-y-4 overflow-y-auto">
                {messages.length === 0 && (
                  <div className="text-center py-10 opacity-60">
                    <div className="bg-blue-100 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3 text-blue-600">
                      <Bot size={24} />
                    </div>
                    <p className="text-sm text-slate-500">Posez une question sur ce document.</p>
                    <div className="flex flex-wrap justify-center gap-2 mt-4">
                      <button onClick={() => setInput("Fais-moi un résumé détaillé")} className="text-xs bg-white border border-slate-200 px-3 py-1 rounded-full hover:bg-slate-100">"Fais-moi un résumé"</button>
                      <button onClick={() => setInput("Quels sont les points clés ?")} className="text-xs bg-white border border-slate-200 px-3 py-1 rounded-full hover:bg-slate-100">"Points clés ?"</button>
                    </div>
                  </div>
                )}

                {messages.map((msg, idx) => (
                  <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    {msg.role === 'ai' && (
                      <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 mt-1">
                        <Bot size={16} />
                      </div>
                    )}
                    <div className={`
                      max-w-[80%] rounded-2xl p-3 text-sm leading-relaxed shadow-sm
                      ${msg.role === 'user' 
                        ? 'bg-blue-600 text-white rounded-tr-none' 
                        : 'bg-white text-slate-700 border border-slate-200 rounded-tl-none'}
                    `}>
                      {msg.content}
                    </div>
                    {msg.role === 'user' && (
                      <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center shrink-0 mt-1">
                        <User size={16} />
                      </div>
                    )}
                  </div>
                ))}

                {loadingChat && (
                   <div className="flex gap-3 justify-start">
                      <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                        <Bot size={16} />
                      </div>
                      <div className="bg-white border border-slate-200 px-4 py-3 rounded-2xl rounded-tl-none">
                        <div className="flex gap-1">
                          <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                          <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                          <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                        </div>
                      </div>
                   </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Zone de saisie */}
              <div className="p-4 bg-white border-t border-slate-200">
                <form onSubmit={handleSendMessage} className="flex gap-2 relative">
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Posez votre question..."
                    className="flex-1 bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    disabled={loadingChat}
                  />
                  <button 
                    type="submit"
                    disabled={!input.trim() || loadingChat}
                    className="bg-blue-600 hover:bg-blue-700 text-white p-3 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-blue-100"
                  >
                    <Send size={18} />
                  </button>
                </form>
              </div>

            </div>
          )}

        </div>
      </div>
    </div>
  );
}