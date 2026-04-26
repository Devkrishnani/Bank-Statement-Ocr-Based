import express from 'express';
import multer from 'multer';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { analyzeStatement } from './lib/ocr.js';
import { chatWithData } from './lib/chatbot.js';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = 3000;

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF and images are allowed.'));
    }
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// API endpoint to analyze bank statement
app.post('/api/analyze', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    console.log('📁 Processing file:', req.file.originalname);

    const result = await analyzeStatement(req.file.path);

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    console.log('✅ Analysis complete');
    
    res.json({
      currency: result.currency,
      csv: result.csv
    });

  } catch (error) {
    console.error('❌ Error processing file:', error);
    
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.status(500).json({ 
      error: 'Failed to process file',
      message: error.message 
    });
  }
});

// Chatbot endpoint
app.post('/api/chat', async (req, res) => {
  try {
    const { message, transactions, currency } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    if (!transactions || transactions.length === 0) {
      return res.status(400).json({ 
        error: 'No transaction data available',
        response: 'Please upload and analyze a bank statement first.'
      });
    }

    console.log('💬 Chat request:', message);

    const result = await chatWithData(message, transactions, currency);

    console.log('✅ Chat response generated');
    
    res.json(result);

  } catch (error) {
    console.error('❌ Error in chat:', error);
    res.status(500).json({ 
      error: 'Failed to process chat request',
      message: error.message 
    });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════╗
║   🚀 Bank Statement OCR Server Running   ║
║                                           ║
║   🌐 Frontend: http://localhost:${PORT}      ║
║   📡 API: http://localhost:${PORT}/api       ║
║   🤖 Chatbot: Enabled                    ║
║                                           ║
╚═══════════════════════════════════════════╝
  `);
});

// Error handling
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: err.message 
  });
});