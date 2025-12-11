import Groq from 'groq-sdk';
import dotenv from 'dotenv';
import { db } from '../db'; // Assure-toi d'importer ta DB pour lire les settings
import Tesseract from 'tesseract.js';

dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

/**
 * Analyse le TEXTE extrait d'un document
 * @param textContent Le texte brut du PDF
 */
export const analyzeDocumentText = async (textContent: string) => {
  try {
    // 1. Récupérer le contexte de l'entreprise (Le Cerveau)
    // On prend la première ligne de la table settings
    const settingsResult = await db.query('SELECT company_context FROM app_settings LIMIT 1');
    const companyContext = settingsResult.rows[0]?.company_context || "Une entreprise standard.";

    console.log("🧠 Contexte utilisé pour l'IA :", companyContext);

    // 2. Construire le Prompt enrichi
    const systemPrompt = `
      Tu es un assistant administratif expert nommé DocuMind.
      
      CONTEXTE DE L'ENTREPRISE (Très important) :
      "${companyContext}"
      Utilise ce contexte pour catégoriser le document plus précisément.
      
      Analyse le texte de ce document ci-dessous et extrais les informations clés au format JSON strict.
      Ne réponds JAMAIS avec du texte, UNIQUEMENT le JSON.
      
      Structure attendue :
      {
        "type": "Facture" | "Devis" | "Contrat" | "Reçu" | "Autre",
        "category": "string" (Choisis une catégorie pertinente pour le métier décrit dans le contexte),
        "summary": "string" (Résumé en 1 phrase en français),
        "date": "YYYY-MM-DD" (ou null),
        "total_amount": number (ou null),
        "currency": "EUR" | "USD" (ou null),
        "merchant_name": "string" (ou null),
        "confidence_score": number (0 à 100, es-tu sûr de ton analyse ?)
      }
    `;

    const chatCompletion = await groq.chat.completions.create({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: textContent },
      ],
      model: 'llama-3.3-70b-versatile', 
      temperature: 0,
      response_format: { type: 'json_object' },
    });

    const content = chatCompletion.choices[0]?.message?.content;
    if (!content) throw new Error("L'IA n'a rien répondu");

    return JSON.parse(content);

  } catch (error) {
    console.error("❌ Erreur IA:", error);
    return { type: "Erreur", summary: "Analyse impossible" };
  }
};

// ... (imports existants)

// Nouvelle fonction pour le Chat
export const askDocumentQuestion = async (documentText: string, question: string) => {
  try {
    const completion = await groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content: `Tu es un assistant expert chargé d'analyser un document. 
          Voici le contenu du document : "${documentText.substring(0, 25000)}..." 
          (Le texte est peut-être tronqué).
          
          Instructions :
          1. Réponds à la question de l'utilisateur en te basant UNIQUEMENT sur le texte ci-dessus.
          2. Si la réponse n'est pas dans le texte, dis "Je ne trouve pas cette information dans le document".
          3. Sois précis, concis et professionnel.
          4. Réponds toujours dans la même langue que la question.`
        },
        {
          role: "user",
          content: question
        }
      ],
      model: "llama-3.3-70b-versatile",
      temperature: 0.5, // Plus bas pour être plus factuel
    });

    return completion.choices[0]?.message?.content || "Je n'ai pas pu générer de réponse.";
  } catch (error) {
    console.error("Erreur Groq Chat:", error);
    throw new Error("Erreur lors de la génération de la réponse");
  }
};

// ... imports existants

export const parseSearchQuery = async (query: string) => {
  const currentDate = new Date().toISOString().split('T')[0];

  try {
    const completion = await groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content: `Tu es un assistant de recherche documentaire intelligent.
          Date actuelle : ${currentDate}.
          
          MISSION : Analyser la demande de l'utilisateur pour filtrer une base de documents.
          
          IMPORTANT : L'utilisateur utilise le langage naturel ("mes bulletins", "le jus", "la compta"). 
          Tu dois traduire cela en mots-clés techniques probables trouvables dans des noms de fichiers ou des résumés.

          Si l'utilisateur demande "Bulletin de salaire", les fichiers se nomment souvent "paie", "salaire", "bulletin", "mensuel".
          
          Format JSON attendu :
          {
            "category": string | null, // 'Finance', 'Éducation', 'Santé', 'Juridique', 'Tech', 'Autre'
            "startDate": string | null, // YYYY-MM-DD
            "endDate": string | null,   // YYYY-MM-DD
            "possibleKeywords": string[] // Liste de mots-clés synonymes (ex: ["paie", "salaire", "bulletin"])
          }
          `
        },
        { role: "user", content: query }
      ],
      model: "llama-3.3-70b-versatile",
      temperature: 0,
      response_format: { type: "json_object" }
    });

    return JSON.parse(completion.choices[0]?.message?.content || "{}");
  } catch (error) {
    console.error("Erreur Parsing IA:", error);
    return {};
  }
};

/**
 * Analyse une IMAGE (Ticket de caisse, Photo...)
 * @param base64Image L'image encodée en base64
 * @param context Le contexte de l'entreprise (Le Cerveau)
 */
export async function analyzeImageDocument(filePath: string) {
  try {
    console.log("🔍 Étape 1 : Lecture du texte avec Tesseract (OCR)...");
    
    // 1. On extrait le texte brut de l'image
    const { data: { text } } = await Tesseract.recognize(filePath, 'fra');
    console.log("✅ Texte brut extrait :", text.substring(0, 50) + "...");

    // 2. On envoie le TEXTE à Groq (Llama 3.3 est excellent pour ça)
    console.log("🧠 Étape 2 : Analyse du texte par Groq...");
    
    const chatCompletion = await groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content: `Tu es un assistant comptable expert. 
          Ta tâche est d'extraire les informations d'un ticket de caisse à partir du texte brut fourni (qui peut contenir des erreurs OCR).
          
          Réponds UNIQUEMENT avec un objet JSON valide, sans balises markdown, suivant cette structure :
          {
            "merchant": "Nom du magasin",
            "date": "YYYY-MM-DD",
            "total_amount": 0.00,
            "currency": "EUR",
            "category": "Catégorie probable (Alimentation, Transport, etc.)"
          }
          Si une info est introuvable, mets null.`
        },
        {
          role: "user",
          content: `Voici le texte brut du ticket :\n\n${text}`
        }
      ],
      model: "llama-3.3-70b-versatile", // ✅ On utilise ce modèle texte très puissant disponible dans votre liste
      temperature: 0.1,
      response_format: { type: "json_object" } // Force le JSON propre
    });

    const result = chatCompletion.choices[0]?.message?.content;
    return JSON.parse(result || "{}");

  } catch (error) {
    console.error("❌ Erreur analyse :", error);
    throw error;
  }
}