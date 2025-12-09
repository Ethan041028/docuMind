import axios from 'axios';

// On définit l'URL de base
const API_URL = 'http://localhost:3000/api/documents';

// Type pour un Document
export interface Document {
    id: string;
    original_filename: string;
    created_at: string;
    category: string;
    summary: string;
    size_bytes: number;
}

// Type pour la réponse d'upload
export interface UploadResponse {
    success: boolean;
    file: { id: string; original_name: string };
    ai_analysis: { category: string; summary: string };
}

// Type pour les filtres IA (C'est ici que ça bloquait)
export interface AiFilter {
  category?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  possibleKeywords?: string[]; // <--- On a remplacé 'keyword' par ce tableau
}

// Type pour les messages du chat
export interface ChatMessage {
    role: 'user' | 'ai';
    content: string;
    created_at?: string;
}

export const DocumentService = {
    // Récupérer la liste
    getAll: async (): Promise<Document[]> => {
        const response = await axios.get<Document[]>(API_URL);
        return response.data;
    },

    // Uploader un fichier
    upload: async (file: File): Promise<UploadResponse> => {
        const formData = new FormData();
        formData.append('file', file);
        
        const response = await axios.post<UploadResponse>(API_URL, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        return response.data;
    },

    // Supprimer un document
    delete: async (id: string): Promise<void> => {
        await axios.delete(`${API_URL}/${id}`);
    },

    // Récupérer l'URL de téléchargement
    getDownloadUrl: async (id: string): Promise<string> => {
        const response = await axios.get<{ downloadUrl: string }>(`${API_URL}/${id}/download`);
        return response.data.downloadUrl;
    },

    // Demander à l'IA de comprendre la recherche
    parseSearch: async (query: string): Promise<AiFilter> => {
        const response = await axios.post<AiFilter>(`${API_URL}/search-intent`, { query });
        return response.data;
    },

    // Récupérer l'historique de chat
    getChatHistory: async (id: string): Promise<ChatMessage[]> => {
        const response = await axios.get<ChatMessage[]>(`${API_URL}/${id}/chat`);
        return response.data;
    },

    // Chatter avec le document
    chat: async (id: string, question: string): Promise<string> => {
        const response = await axios.post<{ answer: string }>(`${API_URL}/${id}/chat`, { question });
        return response.data.answer;
    }
};