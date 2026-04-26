import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const API_KEY = process.env.API_KEY;
if (!API_KEY) {
  throw new Error("❌ API_KEY is NOT set in .env");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

export async function chatWithData(userMessage, transactions, currency = 'USD') {
  try {
    // Convert transactions to a readable format
    const transactionContext = formatTransactionsForAI(transactions, currency);
    
    // Create the AI prompt
    const prompt = `
You are a helpful financial assistant analyzing bank statement data. 

**IMPORTANT: Keep responses SHORT and CONCISE (2-3 sentences max).**

You can:
1. Answer questions about transactions
2. Find specific transactions
3. Calculate totals and statistics
4. Identify transactions to delete based on user requests
5. Provide insights and analysis

**Current Bank Statement Data:**
Currency: ${currency}
Total Transactions: ${transactions.length}

**Transactions:**
${transactionContext}

**User Question/Request:**
${userMessage}

**Instructions:**
- Keep your response BRIEF and to the point (maximum 2-3 sentences)
- If the user asks to delete/remove a transaction, respond with a JSON object containing:
  {
    "action": "delete",
    "transactionIndex": [array of indices to delete],
    "message": "brief explanation of what will be deleted"
  }
- For all other queries, provide a SHORT natural language response
- Be specific and reference actual transaction data
- Format currency amounts properly
- NO long explanations or lists unless specifically asked

**Response (keep it SHORT):**
`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [{ text: prompt }],
      },
    });

    const rawText = response.output_text || response.text || "";
    
    if (!rawText) {
      throw new Error("Empty response from AI");
    }

    // Try to parse as JSON (for delete actions)
    try {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.action === 'delete') {
          return {
            response: parsed.message,
            action: 'delete',
            transactionIndices: parsed.transactionIndex
          };
        }
      }
    } catch (e) {
      // Not JSON, treat as regular text response
    }

    return {
      response: rawText.trim(),
      action: 'none'
    };

  } catch (error) {
    console.error("❌ Chatbot Error:", error);
    throw new Error("Failed to process chat request");
  }
}

function formatTransactionsForAI(transactions, currency) {
  return transactions.map((t, index) => {
    return `[${index}] Date: ${t.Date}, Description: ${t.Description}, Amount: ${currency}${t.Amount}, Category: ${t.Category}, Notes: ${t.Notes}`;
  }).join('\n');
}