import { Request, Response } from 'express';

function validateCredentials(req: Request, res: Response, next: any) {
  const { token, queryId } = req.body;
  
  if (!token || !queryId) {
    return res.status(400).json({ 
      error: 'Missing credentials',
      message: 'Please provide both token and queryId in request body',
      example: {
        token: 'your_ibkr_flex_token',
        queryId: 'your_query_id'
      },
      instructions: {
        step1: 'Login to IBKR Account Management',
        step2: 'Go to Reports > Flex Queries > Flex Web Service Configuration',
        step3: 'Enable Flex Web Service and generate token',
        step4: 'Create Activity Flex Query or Trade Confirmation Flex Query',
        step5: 'Make sure "Trades" or "Executions" section is included',
        step6: 'Use the Query ID and Token in your API requests'
      }
    });
  }
  
  // Basic validation
  if (typeof token !== 'string' || token.length < 10) {
    return res.status(400).json({ 
      error: 'Invalid token format',
      message: 'Token should be a string with at least 10 characters'
    });
  }
  
  if (typeof queryId !== 'string' || queryId.length < 5) {
    return res.status(400).json({ 
      error: 'Invalid queryId format',
      message: 'QueryId should be a string with at least 5 characters'
    });
  }
  
  next();
}

export default validateCredentials;