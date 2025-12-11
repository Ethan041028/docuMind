import axios from 'axios';

// L'URL de ton API (adaptée si tu changes de port)
const API_URL = 'http://localhost:3000/api/settings';

export interface Settings {
    company_context: string;
}

export const SettingsService = {
    // Récupérer le contexte actuel
    get: async (): Promise<Settings> => {
        const response = await axios.get<Settings>(API_URL);
        return response.data;
    },

    // Sauvegarder le nouveau contexte
    update: async (context: string): Promise<void> => {
        await axios.post(API_URL, { context });
    }
};