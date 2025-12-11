import { Request, Response } from 'express';
import { db } from '../db';
import { uploadFileToR2, getPresignedDownloadUrl } from '../services/storage.service';
import { analyzeDocumentText, analyzeImageDocument, askDocumentQuestion, parseSearchQuery } from '../services/ai.service';
const mammoth = require('mammoth'); 
const pdf = require('pdf-extraction'); 
import fs from 'fs'; 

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
        const { presetId } = req.body;
        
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
            }
            // CAS 3 : Autres formats (Texte brut, Markdown...)
            else if (req.file.mimetype === 'text/plain' || req.file.mimetype === 'text/markdown') {
                rawText = req.file.buffer.toString('utf-8');
            }

            // --- BRANCHEMENT IA ---

            // A. Si c'est une IMAGE : On utilise Gemini Vision
            if (req.file.mimetype.startsWith('image/')) {
                // Création d'un fichier temporaire pour que Gemini puisse le lire
                const tempPath = `./temp_${Date.now()}_${req.file.originalname}`;
                fs.writeFileSync(tempPath, req.file.buffer);

                try {
                    aiData = await analyzeImageDocument(tempPath);
                    // On simule un rawText pour le résumé
                    rawText = `[Document Image] Type: ${aiData.type}. Marchand: ${aiData.merchant}. Total: ${aiData.total_amount} ${aiData.currency}. Résumé: ${aiData.summary}`;
                } finally {
                    // Nettoyage du fichier temporaire
                    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
                }
            }
            // B. Si c'est du TEXTE (PDF/Word) : On utilise Gemini Text
            else if (rawText) {
                const textToAnalyze = rawText.substring(0, 30000);
                // ON PASSE LE PRESET ID A LA FONCTION
                aiData = await analyzeDocumentText(textToAnalyze, presetId);
            } 
            else {
                console.log("⚠️ Format non supporté pour l'IA :", req.file.mimetype);
                aiData = { summary: "Format non analysable", category: "Inconnu" };
            }

// ... dans uploadDocument ...
            } catch (err: any) {
                console.error("Erreur Analyse IA:", err);
                // On s'assure que aiData a une structure valide même en cas d'erreur
                aiData = { 
                    category: "Non classé", 
                    summary: "Analyse impossible", 
                    extracted_data: {},
                    raw_text: rawText 
                };
            }
// ...

        // 3. Sauvegarde DB - INSERT DOCUMENT
        const docResult = await db.query(
            `INSERT INTO documents (original_filename, storage_path, mime_type, size_bytes, status)
             VALUES ($1, $2, $3, $4, 'processed') RETURNING id`,
            [req.file.originalname, storagePath, req.file.mimetype, req.file.size]
        );
        
        const newDocId = docResult.rows[0].id;

        // 4. Sauvegarde DB - INSERT ANALYSE
        if (newDocId) {
            // ✅ CORRECTION ICI : Il faut bien 5 paramètres dans le tableau pour matcher $1...$5
            await db.query(
                `INSERT INTO document_analysis (document_id, category, summary, raw_text, extracted_data)
                 VALUES ($1, $2, $3, $4, $5)`,
                [
                    newDocId,                          // $1 : L'ID du document (C'était manquant !)
                    aiData.category || 'Non classé',   // $2
                    aiData.summary || 'Aucun résumé',  // $3
                    rawText || '',                     // $4
                    aiData                             // $5
                ]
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
        await db.query('DELETE FROM document_analysis WHERE document_id = $1', [id]);
        await db.query('DELETE FROM documents WHERE id = $1', [id]);
        res.status(200).json({ success: true });
    } catch (error) {
        console.error("Erreur suppression:", error);
        res.status(500).json({ error: "Impossible de supprimer le document" });
    }
};

// GET /api/documents/:id/download
export const downloadDocument = async (req: Request, res: Response) => {
    const { id } = req.params;
    try {
        const result = await db.query('SELECT storage_path FROM documents WHERE id = $1', [id]);
        if (result.rows.length === 0) {
            res.status(404).json({ error: "Document introuvable" });
            return;
        }
        const storageKey = result.rows[0].storage_path;
        const url = await getPresignedDownloadUrl(storageKey);
        res.json({ downloadUrl: url });
    } catch (error) {
        console.error("Erreur lien:", error);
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
        const result = await db.query(
            'SELECT raw_text, extracted_data FROM document_analysis WHERE document_id = $1', 
            [id]
        );

        if (result.rows.length === 0) {
            res.status(404).json({ error: "Document introuvable ou non analysé" });
            return;
        }

        let contextText = result.rows[0].raw_text;
        if (!contextText || contextText.length < 10) {
             contextText = JSON.stringify(result.rows[0].extracted_data);
        }

        const answer = await askDocumentQuestion(contextText, question);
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

// PATCH /api/documents/:id
export const updateDocumentCategory = async (req: Request, res: Response) => {
    const { id } = req.params;
    const { category } = req.body;

    try {
        // Mise à jour de la table d'analyse
        await db.query(
            'UPDATE document_analysis SET category = $1 WHERE document_id = $2',
            [category, id]
        );
        res.json({ success: true });
    } catch (error) {
        console.error("Erreur update doc:", error);
        res.status(500).json({ error: "Impossible de mettre à jour la catégorie" });
    }
};