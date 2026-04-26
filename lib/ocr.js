import { GoogleGenAI } from "@google/genai";
import fs from "fs";
import path from "path";
import url from "url";
import dotenv from "dotenv";

// Always load .env from project root (NO MATTER WHERE code runs)
const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

console.log("Loaded API_KEY?", process.env.API_KEY ? "YES" : "NO");

const API_KEY = process.env.API_KEY;
if (!API_KEY) {
  throw new Error("❌ API_KEY is NOT set in .env — please create Bank-statement-OCR-main/.env");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

// ↙ FULL PROMPT (RESTORED)
const PROMPT = `
You are an expert in OCR data extraction and financial data processing.
Your task is to extract structured transaction data from the provided bank statement image or PDF.

**Instructions:**

1.  **Identify Currency:** First, analyze the document to identify the primary currency (e.g., USD, CAD, EUR, INR).
2.  **Extract Transactions:** Process the bank statement to extract all transaction rows.
3.  **Ignore Non-Transaction Data:** Discard any headers, footers, summary lines, page numbers, or opening balance statements.
4.  **Generate CSV Output:** Create CSV data with the following fixed columns in this exact order: \`Date\`, \`Description\`, \`Amount\`, \`Category\`, \`Notes\`.
5.  **Formatting Rules:**
    *   **Date:** Format as \`YYYY-MM-DD\`.
    *   **Amount:** Use a \`+\` prefix for credits/deposits and a \`-\` prefix for debits/withdrawals.
    *   **Category:** Automatically detect a relevant category (e.g., 'Transfer', 'Groceries', 'Dining', 'Salary', 'Bills', 'Investment') based on the transaction description.
    *   **Notes:** From the transaction 'Description', extract a short, 1-3 word note for context.
    *   **Do NOT include commas in numeric Amount fields**

**Output Format:**

CURRENCY: XXX
---CSV-START---
<CSV>
`;

function fileToBase64(filePath) {
  return fs.readFileSync(filePath).toString("base64");
}

export async function analyzeStatement(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mimeType = ext === ".pdf" ? "application/pdf" : "image/jpeg";

  const base64 = fileToBase64(filePath);

  const imagePart = {
    inlineData: {
      mimeType,
      data: base64,
    },
  };

  const textPart = { text: PROMPT };

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [imagePart, textPart],
      },
    });

    // ---------------------------
    // FIX: UNIVERSAL RESPONSE TEXT EXTRACTION
    // ---------------------------
    const rawText =
      response.output_text ||
      response.text ||
      response?.output?.[0]?.content?.[0]?.text ||
      "";

    if (!rawText) {
      throw new Error("❌ Gemini returned an empty response.");
    }

    const currencySeparator = "CURRENCY: ";
    const csvSeparator = "---CSV-START---";

    const currencyLineEnd = rawText.indexOf("\n");
    const currencyLine = rawText
      .substring(0, currencyLineEnd !== -1 ? currencyLineEnd : rawText.length)
      .trim();

    const currency = currencyLine.startsWith(currencySeparator)
      ? currencyLine.substring(currencySeparator.length).trim()
      : "USD";

    const csvStartIndex = rawText.indexOf(csvSeparator);

    if (csvStartIndex === -1) {
      return {
        currency: "USD",
        csv: rawText.substring(currencyLineEnd).trim(),
      };
    }

    const csv = rawText
      .substring(csvStartIndex + csvSeparator.length)
      .trim();

    return { currency, csv };
  } catch (error) {
    console.error("❌ Gemini API Error:", error);
    throw new Error("Failed to extract OCR data.");
  }
}