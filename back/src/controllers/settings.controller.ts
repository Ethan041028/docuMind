import { Request, Response } from 'express';
import { db } from '../db';



// GET /api/settings
export const getSettings = async (req: Request, res: Response) => {
    try {
        // ✅ ON AJOUTE custom_fields DANS LE SELECT
        const result = await db.query('SELECT company_name, activity_description, expense_categories, default_currency, custom_fields FROM app_settings LIMIT 1');
        
        if (result.rows.length === 0) {
            return res.json({
                company_name: '',
                activity_description: '',
                expense_categories: [],
                custom_fields: [], // Défaut
                default_currency: 'EUR'
            });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error("Erreur récupération settings:", error);
        res.status(500).json({ error: "Erreur serveur" });
    }
};

// POST /api/settings
export const updateSettings = async (req: Request, res: Response) => {
    // 1. On récupère TOUS les champs, y compris custom_fields
    const { company_name, activity_description, expense_categories, default_currency, custom_fields } = req.body;


    try {
        const check = await db.query('SELECT id FROM app_settings LIMIT 1');

        if (check.rows.length === 0) {
            // INSERT (Si la table est vide)
            await db.query(
                `INSERT INTO app_settings (company_name, activity_description, expense_categories, default_currency, custom_fields)
                 VALUES ($1, $2, $3, $4, $5)`,
                [
                    company_name, 
                    activity_description, 
                    JSON.stringify(expense_categories), 
                    default_currency,
                    JSON.stringify(custom_fields || []) // ✅ On insère les champs custom
                ]
            );
        } else {
            // UPDATE (Le cas normal)
            // ⚠️ C'est ici que ton ancien code devait échouer, il manquait le $5
            await db.query(
                `UPDATE app_settings 
                 SET company_name = $1, 
                     activity_description = $2, 
                     expense_categories = $3, 
                     default_currency = $4,
                     custom_fields = $5 
                 WHERE id = $6`,
                [
                    company_name, 
                    activity_description, 
                    JSON.stringify(expense_categories), 
                    default_currency,
                    JSON.stringify(custom_fields || []), // ✅ On met à jour la colonne
                    check.rows[0].id // $6 correspond à l'ID
                ]
            );
        }
        
        console.log("✅ Sauvegarde réussie !");
        res.json({ success: true, message: "Configuration mise à jour" });

    } catch (error) {
        console.error("❌ Erreur sauvegarde settings:", error);
        res.status(500).json({ error: "Impossible de sauvegarder." });
    }
};


// POST /api/settings/learn
export const learnCategory = async (req: Request, res: Response) => {
    const { category } = req.body;
    if (!category) return res.status(400).json({ error: "Catégorie requise" });

    try {
        // 1. Récupérer la config actuelle
        const result = await db.query('SELECT id, expense_categories FROM app_settings LIMIT 1');
        
        if (result.rows.length === 0) {
            // Pas de config ? On ne fait rien (ou on initie)
            return res.json({ success: false });
        }

        const settings = result.rows[0];
        let currentCategories: string[] = [];

        // Parsing sécurisé du JSONB
        if (typeof settings.expense_categories === 'string') {
            currentCategories = JSON.parse(settings.expense_categories);
        } else if (Array.isArray(settings.expense_categories)) {
            currentCategories = settings.expense_categories;
        }

        // 2. Vérifier si la catégorie existe déjà (insensible à la casse)
        const exists = currentCategories.some(c => c.toLowerCase() === category.toLowerCase());

        if (!exists) {
            // 3. Ajouter la nouvelle catégorie
            currentCategories.push(category);

            // 4. Sauvegarder en DB
            await db.query(
                'UPDATE app_settings SET expense_categories = $1 WHERE id = $2',
                [JSON.stringify(currentCategories), settings.id]
            );
            console.log(`🧠 IA a appris une nouvelle catégorie : ${category}`);
        }

        res.json({ success: true });
    } catch (error) {
        console.error("Erreur apprentissage:", error);
        res.status(500).json({ error: "Erreur apprentissage" });
    }
};