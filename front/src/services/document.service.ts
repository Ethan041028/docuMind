import axios from 'axios';

// On définit l'URL de base
const API_URL = 'http://localhost:3000/api/documents';
const SETTINGS_URL = 'http://localhost:3000/api/settings';

// Type pour un Document (Liste)
export interface Document {
    id: string;
    original_filename: string;
    created_at: string;
    category: string;
    summary: string;
    size_bytes: number;
}

// Type complet pour la réponse d'upload (avec les données pour la modale)
export interface UploadResponse {
    success: boolean;
    file: { id: string; name: string };
    ai_analysis: { 
        category: string; 
        summary: string;
        // On remplace extracted_data par un objet flexible
        extracted_data: Record<string, any>; 
    };
}


// définition d'un champ personnalisé
export interface CustomFieldDefinition {
    key: string;        // ex: "nom_locataire" (pour le JSON)
    label: string;      // ex: "Nom du Locataire" (pour l'affichage)
    description: string;// ex: "Le nom complet de la personne qui loue" (pour l'IA)
    type: 'text' | 'number' | 'date';
}

// Type pour les filtres IA
export interface AiFilter {
  category?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  possibleKeywords?: string[];
}

// Type pour les messages du chat
export interface ChatMessage {
    role: 'user' | 'ai';
    content: string;
    created_at?: string;
}

export const DocumentService = {
    // 1. Récupérer la liste des documents
    getAll: async (): Promise<Document[]> => {
        const response = await axios.get<Document[]>(API_URL);
        return response.data;
    },

    // 2. Uploader un fichier
    upload: async (file: File, presetId?: string): Promise<UploadResponse> => {
        const formData = new FormData();
        formData.append('file', file);
        if (presetId) formData.append('presetId', presetId); // <--- AJOUT
        
        const response = await axios.post<UploadResponse>(API_URL, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        return response.data;
    },

    // 3. Mettre à jour la catégorie (Validation Modale)
    updateCategory: async (id: string, category: string): Promise<void> => {
        await axios.patch(`${API_URL}/${id}`, { category });
    },

    // 4. APPRENTISSAGE : Ajouter une nouvelle catégorie aux settings IA
    learnNewCategory: async (newCategory: string): Promise<void> => {
        try {
            await axios.post(`${SETTINGS_URL}/learn`, { category: newCategory });
        } catch (error) {
            console.error("Erreur lors de l'apprentissage IA:", error);
            // On ne bloque pas l'app si l'apprentissage échoue, c'est un bonus
        }
    },

    // 5. Supprimer un document
    delete: async (id: string): Promise<void> => {
        await axios.delete(`${API_URL}/${id}`);
    },

    // 6. Récupérer l'URL de téléchargement
    getDownloadUrl: async (id: string): Promise<string> => {
        const response = await axios.get<{ downloadUrl: string }>(`${API_URL}/${id}/download`);
        return response.data.downloadUrl;
    },

    // 7. Analyser la recherche (Barre intelligente)
    parseSearch: async (query: string): Promise<AiFilter> => {
        const response = await axios.post<AiFilter>(`${API_URL}/search-intent`, { query });
        return response.data;
    },

    // 8. Historique Chat
    getChatHistory: async (id: string): Promise<ChatMessage[]> => {
        try {
            const response = await axios.get<ChatMessage[]>(`${API_URL}/${id}/chat`);
            return response.data;
        } catch (e) { return []; }
    },

    // 9. Envoyer un message au Chat
    chat: async (id: string, question: string): Promise<string> => {
        const response = await axios.post<{ answer: string }>(`${API_URL}/${id}/chat`, { question });
        return response.data.answer;
    }
};