import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { db } from '../db';

dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY as string);

// Ton modèle fonctionnel
const MODEL_NAME = "gemini-2.5-flash"; 

// Configuration pour forcer le JSON (C'est ça l'optimisation majeure)
const generationConfig = {
  responseMimeType: "application/json",
};

export const analyzeDocumentText = async (textContent: string) => {
  try {
    const model = genAI.getGenerativeModel({ model: MODEL_NAME });
    
    // On récupère la date du jour pour aider l'IA
    const today = new Date().toISOString().split('T')[0];
    
    // On limite la taille pour éviter de saturer le token limit
    const safeText = textContent.substring(0, 30000); 

    const prompt = `
      Nous sommes le ${today}.
      Analyse ce document administratif (facture, devis, reçu, etc.).
      
      Extrais les données suivantes en JSON strict :
      - "type": Type de document (Facture, Devis, Reçu, Contrat, Autre).
      - "category": Catégorie de dépense (Alimentation, Transport, Informatique, Services, Bureau, Autre).
      - "summary": Résumé du contenu en une phrase simple et factuelle en Français.
      - "date": Date du document au format YYYY-MM-DD (si introuvable, mettre null).
      - "total_amount": Montant total TTC (nombre décimal, ex: 120.50). Si introuvable ou gratuit, mettre 0.
      - "currency": Devise (EUR, USD, etc.). Par défaut EUR.
      - "merchant_name": Nom de l'entreprise ou du vendeur.
      - "confidence_score": Ton indice de confiance sur l'extraction (0 à 100).

      TEXTE DU DOCUMENT : 
      ${safeText}
    `;

    // Appel avec la config JSON activée
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: generationConfig // <--- Force le JSON propre
    });

    const response = await result.response;
    // Plus besoin de nettoyer les balises markdown manuellement, l'API renvoie du JSON pur
    return JSON.parse(response.text());

  } catch (error: any) {
    console.error("❌ Erreur Gemini Text:", error.message);
    // Retour de secours propre
    return { summary: "Erreur analyse IA", category: "Erreur", extracted_data: {} };
  }
};

export const askDocumentQuestion = async (documentText: string, question: string) => {
  try {
    const model = genAI.getGenerativeModel({ model: MODEL_NAME });
    
    // Prompt optimisé pour le chat ("Persona")
    const prompt = `
    Tu es un assistant administratif expert.
    Voici le contenu d'un document :
    """${documentText.substring(0, 20000)}"""
    
    Question de l'utilisateur : "${question}"
    
    Consignes :
    1. Réponds uniquement en te basant sur le document fourni.
    2. Si l'information n'est pas dans le document, dis "Je ne trouve pas cette information dans le document".
    3. Sois concis et précis.
    `;
    
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error) {
    console.error("❌ Erreur Gemini Chat:", error);
    return "Service IA indisponible momentanément.";
  }
};

export const parseSearchQuery = async (query: string) => {
    try {
        const model = genAI.getGenerativeModel({ model: MODEL_NAME });
        const today = new Date().toISOString().split('T')[0];

        const prompt = `
        Nous sommes le ${today}.
        Convertis cette recherche utilisateur en filtres de base de données JSON.
        Recherche : "${query}"
        
        JSON attendu : { 
          "category": "string" ou null, 
          "startDate": "YYYY-MM-DD" ou null (début de période), 
          "endDate": "YYYY-MM-DD" ou null (fin de période), 
          "possibleKeywords": ["mot1", "mot2"] 
        }
        Exemple : "factures edf janvier 2024" -> { "category": "Energie", "startDate": "2024-01-01", "endDate": "2024-01-31", "possibleKeywords": ["EDF", "Electricité"] }
        `;
        
        const result = await model.generateContent({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: generationConfig
        });
        return JSON.parse(result.response.text());
    } catch (e) { return {}; }
};

export async function analyzeImageDocument(filePath: string) {
  try {
    const model = genAI.getGenerativeModel({ model: MODEL_NAME });
    const fileBuffer = fs.readFileSync(filePath);
    const base64Data = fileBuffer.toString("base64");
    const ext = path.extname(filePath).toLowerCase();
    
    let mimeType = "image/jpeg";
    if (ext === ".png") mimeType = "image/png";
    if (ext === ".webp") mimeType = "image/webp";

    const prompt = `
    Analyse cette image de document. Extrais les infos en JSON strict :
    { "merchant": "string", "date": "YYYY-MM-DD", "total_amount": number, "currency": "EUR", "category": "string", "summary": "string" }
    Si une info est illisible, mets null.
    `;

    const result = await model.generateContent({
        contents: [
            { role: 'user', parts: [
                { text: prompt },
                { inlineData: { data: base64Data, mimeType: mimeType } }
            ]}
        ],
        generationConfig: generationConfig
    });
    
    const data = JSON.parse(result.response.text());
    return { ...data, merchant_name: data.merchant, confidence_score: 95 };
  } catch (error) {
    console.error("❌ Erreur Gemini Vision:", error);
    return { summary: "Erreur vision", category: "Inconnu", total_amount: 0 };
  }
}