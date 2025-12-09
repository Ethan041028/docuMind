import Groq from 'groq-sdk';
import dotenv from 'dotenv';

dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

/**
 * Analyse le TEXTE extrait d'un document
 * @param textContent Le texte brut du PDF
 */
export const analyzeDocumentText = async (textContent: string) => {
  try {
    const systemPrompt = `
      Tu es un assistant administratif expert nommé DocuMind.
      Analyse le texte de ce document ci-dessous et extrais les informations clés au format JSON strict.
      Ne réponds JAMAIS avec du texte, UNIQUEMENT le JSON.
      
      Structure attendue :
      {
        "type": "Facture" | "Devis" | "Contrat" | "Reçu" | "Autre",
        "category": "string" (ex: "Alimentation", "Transport", "Fournisseur"),
        "summary": "string" (Résumé en 1 phrase en français),
        "date": "YYYY-MM-DD" (ou null),
        "total_amount": number (ou null),
        "currency": "EUR" | "USD" (ou null),
        "merchant_name": "string" (ou null)
      }
    `;

    const chatCompletion = await groq.chat.completions.create({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: textContent }, // On envoie le texte du PDF
      ],
      // 👇 LE MODÈLE TEXTE ULTIME (Stable et Gratuit)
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