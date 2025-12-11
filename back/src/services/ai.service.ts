import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { db } from '../db';

dotenv.config();

// Récupération de la clé API
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY as string);
const MODEL_NAME = "gemini-exp-1206"; 

const generationConfig = { responseMimeType: "application/json" };

/**
 * 🧠 CERVEAU DYNAMIQUE
 * Récupère les réglages de l'entreprise depuis la BDD pour configurer l'IA.
 */
async function getCompanySettings() {
    try {
        const result = await db.query('SELECT * FROM app_settings LIMIT 1');
        if (result.rows.length > 0) {
            const settings = result.rows[0];
            
            // Parsing sécurisé des champs JSONB
            // 1. Catégories
            let categoriesList = settings.expense_categories;
            if (typeof categoriesList === 'string') {
                try { categoriesList = JSON.parse(categoriesList); } catch(e) {}
            }
            settings.expense_categories = Array.isArray(categoriesList) ? categoriesList : ["Divers"];

            // 2. Champs Personnalisés (Custom Fields) - AJOUTÉ ICI
            let customFields = settings.custom_fields;
            if (typeof customFields === 'string') {
                try { customFields = JSON.parse(customFields); } catch(e) {}
            }
            settings.custom_fields = Array.isArray(customFields) ? customFields : [];

            return settings;
        }
    } catch (error) {
        console.error("⚠️ Impossible de lire les settings, utilisation des défauts.");
    }
    
    // Valeurs par défaut si la BDD est vide (Sécurité)
    return {
        company_name: "Entreprise Standard",
        activity_description: "Activité générale",
        expense_categories: ["Fournitures", "Transport", "Services", "Divers"],
        custom_fields: [],
        default_currency: "EUR"
    };
}

// ... imports et getCompanySettings restent pareils ...

// src/services/ai.service.ts

export const analyzeDocumentText = async (textContent: string, presetId?: string) => {
  try {
    let settings: any = await getCompanySettings();
    let contextTitle = `Entreprise "${settings.company_name}"`;
    let customFields = settings.custom_fields || [];
    let isPresetActive = false;
    
    // 1. GESTION DU PRESET (Si sélectionné)
    if (presetId && presetId !== '') {
        try {
            const presetResult = await db.query('SELECT * FROM analysis_presets WHERE id = $1', [presetId]);
            if (presetResult.rows.length > 0) {
                const preset = presetResult.rows[0];
                console.log(`🤖 Mode Preset activé : ${preset.name}`);
                customFields = typeof preset.custom_fields === 'string' 
                    ? JSON.parse(preset.custom_fields) 
                    : preset.custom_fields;
                contextTitle = `Mode Spécialisé : ${preset.name}`;
                isPresetActive = true;
            }
        } catch (e) { console.error("Erreur chargement preset", e); }
    }

    // 2. CONSTRUCTION DU PROMPT
    const model = genAI.getGenerativeModel({ model: MODEL_NAME }); // "gemini-2.5-flash"
    const safeText = textContent.substring(0, 30000); 

    let instructionsData = "";

    if (isPresetActive && customFields.length > 0) {
        // --- CAS A : PRESET ACTIF (On cherche des choses précises) ---
        instructionsData = "Extrais UNIQUEMENT les champs définis ci-dessous :";
        customFields.forEach((field: any) => {
            instructionsData += `\n- "${field.key}": ${field.description} (Type: ${field.type})`;
        });
    } else {
        // --- CAS B : MODE CAMÉLÉON (IA GÉNÉRALE) ---
        // C'est ici qu'on change tout !
        instructionsData = `
        ANALYSE INTELLIGENTE AUTO-ADAPTATIVE :
        1. Identifie d'abord le type de document (ex: CV, Facture, Lettre, Contrat, Plan, etc.).
        2. En fonction de ce type, décide toi-même des 3 à 5 informations clés les plus pertinentes à extraire.
        3. Génère des clés JSON lisibles (ex: "nom_candidat", "date_signature", "montant_ht", "adresse_chantier").
        
        Exemples de comportement attendu :
        - Si CV -> Extrais "nom_complet", "competences_cles", "annees_experience".
        - Si Facture -> Extrais "montant_total", "fournisseur", "date".
        - Si Contrat -> Extrais "parties_signataires", "date_effet", "duree".
        `;
    }

    const prompt = `
      CONTEXTE : ${contextTitle}
      Nous sommes le ${new Date().toISOString().split('T')[0]}.
      
      TACHE : Analyse le document ci-dessous.
      
      ${instructionsData}

      FORMAT DE RÉPONSE ATTENDU (JSON STRICT) :
      {
        "type": "Le type précis du document (ex: Facture, CV, Bail...)",
        "category": "Une catégorie pertinente pour le classement",
        "summary": "Résumé en 1 phrase du contenu",
        "extracted_data": {
             // Ici, tu mets les clés/valeurs que tu as trouvées
             "confidence_score": 90
        }
      }

      DOCUMENT À ANALYSER : 
      ${safeText}
    `;

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json" }
    });

    const response = await result.response;
    const jsonResponse = JSON.parse(response.text());
    
    return { ...jsonResponse, extracted_data: jsonResponse.extracted_data };

  } catch (error: any) {
    console.error("❌ Erreur Gemini:", error.message);
    return { summary: "Erreur analyse", category: "Erreur", extracted_data: {} };
  }
};

export const askDocumentQuestion = async (documentText: string, question: string) => {
  try {
    const settings = await getCompanySettings();
    const model = genAI.getGenerativeModel({ model: MODEL_NAME });
    
    const prompt = `
    Contexte : Tu aides un employé de "${settings.company_name}" (${settings.activity_description}).
    Document analysé : """${documentText.substring(0, 20000)}"""
    
    Question : "${question}"
    
    Réponds de manière professionnelle et concise.
    `;
    
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error) {
    return "Service IA indisponible.";
  }
};

export const parseSearchQuery = async (query: string) => {
    try {
        const model = genAI.getGenerativeModel({ model: MODEL_NAME });
        const result = await model.generateContent({
            contents: [{ role: 'user', parts: [{ text: `Convertis en filtres JSON: "${query}" -> { "category": null, "startDate": null, "endDate": null, "possibleKeywords": [] }` }] }],
            generationConfig: generationConfig
        });
        return JSON.parse(result.response.text());
    } catch (e) { return {}; }
};

export async function analyzeImageDocument(filePath: string) {
  try {
    const settings = await getCompanySettings();
    const categoriesList = settings.expense_categories.join(", ");

    // On prépare aussi le prompt custom pour les images !
    let customFieldsPrompt = "";
    if (settings.custom_fields.length > 0) {
        settings.custom_fields.forEach((field: any) => {
            customFieldsPrompt += `- "${field.key}": ${field.description}\n`;
        });
    } else {
        customFieldsPrompt = `- "merchant": Nom du vendeur\n- "total_amount": Montant total\n- "date": Date`;
    }

    const model = genAI.getGenerativeModel({ model: MODEL_NAME });
    const fileBuffer = fs.readFileSync(filePath);
    const base64Data = fileBuffer.toString("base64");
    
    const ext = path.extname(filePath).toLowerCase();
    let mimeType = "image/jpeg";
    if (ext === ".png") mimeType = "image/png";
    if (ext === ".webp") mimeType = "image/webp";

    const prompt = `
    Analyse cette image pour l'entreprise "${settings.company_name}".
    Catégories autorisées : [ ${categoriesList} ].
    
    JSON attendu : 
    { 
        "category": "string", 
        "summary": "string",
        "extracted_data": {
            ${customFieldsPrompt},
            "currency": "${settings.default_currency}"
        }
    }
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
    return data; // Le format matchera celui de analyzeDocumentText
  } catch (error) {
    return { summary: "Erreur vision", category: "Inconnu", extracted_data: {} };
  }
}


