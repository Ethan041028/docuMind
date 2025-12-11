import { Request, Response } from 'express';
import { db } from '../db';

export const getAllPresets = async (req: Request, res: Response) => {
    try {
        const result = await db.query('SELECT * FROM analysis_presets ORDER BY created_at DESC');
        res.json(result.rows);
    } catch (error) {
        res.status(500).json({ error: "Erreur récupération presets" });
    }
};

export const createPreset = async (req: Request, res: Response) => {
    const { name, description, custom_fields } = req.body;
    try {
        const result = await db.query(
            'INSERT INTO analysis_presets (name, description, custom_fields) VALUES ($1, $2, $3) RETURNING *',
            [name, description, JSON.stringify(custom_fields)]
        );
        res.json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ error: "Erreur création preset" });
    }
};

export const deletePreset = async (req: Request, res: Response) => {
    try {
        await db.query('DELETE FROM analysis_presets WHERE id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: "Erreur suppression preset" });
    }
};

export const updatePreset = async (req: Request, res: Response) => {
    const { id } = req.params;
    const { name, description, custom_fields } = req.body;
    try {
        await db.query(
            'UPDATE analysis_presets SET name = $1, description = $2, custom_fields = $3 WHERE id = $4',
            [name, description, JSON.stringify(custom_fields), id]
        );
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: "Erreur update preset" });
    }
};