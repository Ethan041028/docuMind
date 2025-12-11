import axios from 'axios';
import type { CustomFieldDefinition } from './document.service';

const API_URL = 'http://localhost:3000/api/presets';

export interface Preset {
    id: string;
    name: string;
    description: string;
    custom_fields: CustomFieldDefinition[];
}

export const PresetService = {
    getAll: async (): Promise<Preset[]> => {
        const response = await axios.get<Preset[]>(API_URL);
        return response.data;
    },

    create: async (preset: { name: string; description: string; custom_fields: CustomFieldDefinition[] }) => {
        const response = await axios.post(API_URL, preset);
        return response.data;
    },

    delete: async (id: string) => {
        await axios.delete(`${API_URL}/${id}`);
    }
};