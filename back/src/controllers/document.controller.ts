import { Request, Response } from 'express';
import { db } from '../db';
import { uploadFileToR2, getPresignedDownloadUrl } from '../services/storage.service';
import { analyzeDocumentText, analyzeImageDocument, askDocumentQuestion, parseSearchQuery } from '../services/ai.service';
const mammoth = require('mammoth'); 
const pdf = require('pdf-extraction'); 

// GET /api/documents
export const getDocuments = async (req: Request, res: Response) => {
    try {
        const query = `
            SELECT d.id, d.original_filename, d.created_at, d.size_bytes, da.category, da.summary
            FROM documents d
            LEFT JOIN document_analysis da ON d.id = da.document_id
            ORDER BY d.created_at DESC
        `;
        const result = await db.query(query);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error("Erreur récupération documents:", error);
        res.status(500).json({ error: "Erreur serveur lors de la récupération." });
    }
};

// POST /api/documents
export const uploadDocument = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.file) {
            res.status(400).json({ error: 'Aucun fichier fourni' });
            return;
        }

        console.log(`📂 Réception : ${req.file.originalname}`);

        // 1. Upload R2
        const storagePath = await uploadFileToR2(req.file);
        
        // 2. Logique IA
        let aiData: any = {};
        let rawText = "";

        try {
            // CAS 1 : C'est un PDF
            if (req.file.mimetype === 'application/pdf') {
                const data = await pdf(req.file.buffer);
                rawText = data.text;
            } 
            // CAS 2 : C'est un WORD (.docx)
            else if (req.file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
                const result = await mammoth.extractRawText({ buffer: req.file.buffer });
                rawText = result.value;
                console.log("📝 Texte extrait du Word :", rawText.substring(0, 100) + "...");
            }
            // CAS 3 : Autres formats (Texte brut, Markdown...)
            else if (req.file.mimetype === 'text/plain' || req.file.mimetype === 'text/markdown') {
                rawText = req.file.buffer.toString('utf-8');
            }

            // CAS 4 : C'est une IMAGE (JPG, PNG, WEBP)
            else if (req.file.mimetype.startsWith('image/')) {
                console.log("📸 Image détectée, envoi au modèle Vision...");
                
                // 1. Convertir le buffer en Base64
                const base64Image = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
                
                // 2. Appel Spécial Vision
                aiData = await analyzeImageDocument(base64Image);
                
                // Note : On n'a pas de "texte brut" pour les images (sauf si on faisait de l'OCR avant).
                // Pour l'instant, on stockera juste le résumé dans raw_text pour le chat.
                rawText = `[Analyse Vision] ${aiData.summary} - Montant : ${aiData.total_amount}`;
            }

            // Si on a réussi à extraire du texte
            if (rawText) {
                // On tronque pour éviter de faire exploser le prompt (max 15k caractères)
                const textToAnalyze = rawText.substring(0, 15000);
                // On lance l'analyse IA (avec le contexte "Cerveau" qu'on a codé avant)
                aiData = await analyzeDocumentText(textToAnalyze);
            } else {
                console.log("⚠️ Format non supporté pour l'extraction texte :", req.file.mimetype);
                aiData = { summary: "Format non lu par l'IA (Image ou inconnu)", category: "Non classé" };
            }

        } catch (err: any) {
            console.error("Erreur Extraction/IA:", err);
            aiData = { error: "Échec analyse", details: err.message };
        }

        // 3. Sauvegarde DB
        const docResult = await db.query(
            `INSERT INTO documents (original_filename, storage_path, mime_type, size_bytes, status)
             VALUES ($1, $2, $3, $4, 'pending') RETURNING id`,
            [req.file.originalname, storagePath, req.file.mimetype, req.file.size]
        );
        
        const newDocId = docResult.rows[0].id;

        if (newDocId && rawText) {
            await db.query(
                `INSERT INTO document_analysis (document_id, category, summary, raw_text, extracted_data)
                 VALUES ($1, $2, $3, $4, $5)`,
                [newDocId, aiData.category || 'Non classé', aiData.summary || 'Aucun résumé', rawText, aiData]
            );
        }

        res.status(201).json({
            success: true,
            file: { id: newDocId, name: req.file.originalname },
            ai_analysis: aiData
        });

    } catch (error) {
        console.error("Erreur upload:", error);
        res.status(500).json({ error: "Erreur serveur lors de l'upload." });
    }
};

// DELETE /api/documents/:id
export const deleteDocument = async (req: Request, res: Response) => {
    const { id } = req.params;
    try {
        // 1. Supprimer l'analyse liée (Foreign Key)
        await db.query('DELETE FROM document_analysis WHERE document_id = $1', [id]);
        
        // 2. Supprimer le document
        // (Note: Dans un vrai SaaS, on supprimerait aussi le fichier sur R2 ici)
        await db.query('DELETE FROM documents WHERE id = $1', [id]);

        res.status(200).json({ success: true });
    } catch (error) {
        console.error("Erreur suppression:", error);
        res.status(500).json({ error: "Impossible de supprimer le document" });
    }
};

export const downloadDocument = async (req: Request, res: Response) => {
    const { id } = req.params;
    try {
        // 1. On récupère le chemin de stockage (storage_path) dans la BDD
        const result = await db.query('SELECT storage_path FROM documents WHERE id = $1', [id]);
        
        if (result.rows.length === 0) {
            res.status(404).json({ error: "Document introuvable" });
            return;
        }

        const storageKey = result.rows[0].storage_path;

        // 2. On génère le lien sécurisé R2
        const url = await getPresignedDownloadUrl(storageKey);

        // 3. On renvoie l'URL au frontend (on ne télécharge pas le fichier ici, on donne juste le lien)
        res.json({ downloadUrl: url });

    } catch (error) {
        console.error("Erreur génération lien:", error);
        res.status(500).json({ error: "Impossible de générer le lien" });
    }
};

// POST /api/documents/:id/chat
export const chatWithDocument = async (req: Request, res: Response) => {
    const { id } = req.params;
    const { question } = req.body;

    if (!question) {
        res.status(400).json({ error: "La question est requise" });
        return;
    }

    try {
        // 1. On récupère le texte brut du document depuis la BDD
        const result = await db.query(
            'SELECT raw_text FROM document_analysis WHERE document_id = $1', 
            [id]
        );

        if (result.rows.length === 0 || !result.rows[0].raw_text) {
            res.status(404).json({ error: "Analyse du document introuvable" });
            return;
        }

        const rawText = result.rows[0].raw_text;

        // 2. On interroge l'IA
        const answer = await askDocumentQuestion(rawText, question);

        res.json({ answer });

    } catch (error) {
        console.error("Erreur Chat:", error);
        res.status(500).json({ error: "Erreur serveur lors du chat" });
    }
};

// POST /api/documents/search-intent
export const searchDocumentsSmart = async (req: Request, res: Response) => {
    const { query } = req.body;
    try {
        const filters = await parseSearchQuery(query);
        res.json(filters);
    } catch (error) {
        res.status(500).json({ error: "Erreur analyse recherche" });
    }
};

