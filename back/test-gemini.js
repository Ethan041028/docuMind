// Lance ça avec : node test-gemini.js
require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

async function test() {
  const genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  
  console.log("🔍 Test de connexion...");
  try {
    // On essaie le modèle flash standard
    const model = "gemini-1.5-flash";
    console.log(`Tentative avec ${model}...`);
    
    const result = await genai.models.generateContent({
      model: model,
      contents: [{ role: 'user', parts: [{ text: "Bonjour, réponds 'OK' si tu me reçois." }] }]
    });
    
    console.log("✅ SUCCÈS ! Réponse :", result.candidates[0].content.parts[0].text);
  } catch (e) {
    console.error("❌ ECHEC :", e.message);
    
    // Si ça échoue, on liste les modèles disponibles pour ton compte
    /* Note: Le listModels n'est pas toujours simple en v1beta node, 
       mais l'erreur ci-dessus nous suffira pour comprendre. */
  }
}

test();