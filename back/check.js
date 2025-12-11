require('dotenv').config();
const Groq = require("groq-sdk");

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function main() {
  try {
    const list = await groq.models.list();
    // On affiche simplement la liste de tous les IDs disponibles
    console.log("--- LISTE DES MODÈLES ACTIFS ---");
    list.data.forEach(model => {
        console.log(model.id);
    });
    console.log("--------------------------------");
  } catch (error) {
    console.error("Erreur:", error);
  }
}
main();