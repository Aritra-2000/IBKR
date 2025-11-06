// src/index.ts - IBKR Trade Fetcher (YOUR ACCOUNT ONLY)
import express, { Request, Response } from 'express';
import cors from 'cors';
import validateCredentials from './Middleware/validate';
import dotenv from 'dotenv';
import ibkrroute from './routes/IBKR';

// Load environment variables
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

app.get('/health', (req: Request, res: Response) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    note: 'Multi-user IBKR Trade Fetcher API - provide token and queryId in request body'
  });
});

app.use('/api', validateCredentials, ibkrroute);

app.listen(PORT, () => {
  console.log('\n' + '='.repeat(60));
  console.log('🚀 Multi-User IBKR Trade Fetcher API');
  console.log('='.repeat(60));
  console.log(`📡 Server: http://localhost:${PORT}`);
  console.log('');
  console.log('🔒 SECURITY: Each user provides their own credentials');
  console.log('   - Users provide their own token and queryId');
  console.log('   - IBKR automatically filters by provided credentials');
  console.log('   - No shared credentials or data leakage');
  console.log('');
  console.log('📖 Available Endpoints:');
  console.log(`   GET  http://localhost:${PORT}/health`);
  console.log(`   POST http://localhost:${PORT}/api/account`);
  console.log(`   POST http://localhost:${PORT}/api/trades`);
  console.log('');
  console.log('💡 Example Request Body:');
  console.log('   {');
  console.log('     "token": "your_ibkr_flex_token",');
  console.log('     "queryId": "your_query_id",');
  console.log('     "fromDate": "20240101",  // optional');
  console.log('     "toDate": "20241224"     // optional');
  console.log('   }');
  console.log('');
  console.log('🔍 Setup Instructions for Users:');
  console.log('   1. Login to IBKR Account Management');
  console.log('   2. Go to Reports > Flex Queries > Flex Web Service Configuration');
  console.log('   3. Enable Flex Web Service and generate token');
  console.log('   4. Create Activity Flex Query or Trade Confirmation Flex Query');
  console.log('   5. Make sure "Trades" or "Executions" section is included');
  console.log('   6. Use the Query ID and Token in API requests');
  console.log('');
  console.log('='.repeat(60) + '\n');
});