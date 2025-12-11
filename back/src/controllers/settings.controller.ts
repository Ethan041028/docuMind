import { Request, Response } from 'express';
import { db } from '../db';

// GET /api/settings
export const getSettings = async (req: Request, res: Response) => {
    try {
        // On récupère la première ligne de configuration
        const result = await db.query('SELECT company_context FROM app_settings LIMIT 1');
        // Si vide, on renvoie une string vide
        res.json(result.rows[0] || { company_context: '' });
    } catch (error) {
        console.error("Erreur récupération settings:", error);
        res.status(500).json({ error: "Erreur serveur lors de la récupération des paramètres." });
    }
};

// POST /api/settings
export const updateSettings = async (req: Request, res: Response) => {
    const { context } = req.body; // Le texte envoyé par le frontend

    try {
        // UPSERT : On met à jour si ça existe, sinon on ne fait rien (car on a déjà inséré une ligne par défaut)
        // Mais pour être plus robuste, on fait un UPDATE simple car on sait que la ligne existe (grâce au script SQL)
        await db.query('UPDATE app_settings SET company_context = $1', [context]);
        
        res.json({ success: true, message: "Contexte entreprise mis à jour", context });
    } catch (error) {
        console.error("Erreur sauvegarde settings:", error);
        res.status(500).json({ error: "Impossible de sauvegarder le contexte." });
    }
};