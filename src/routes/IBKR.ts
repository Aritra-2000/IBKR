import { Router, Request, Response } from "express";
import { IBKRClient } from "../Models/client";

const router = Router();

router.post('/account', async (req: Request, res: Response) => {
    try {
        const { token, queryId } = req.body;
        const client = new IBKRClient(token, queryId);
    
        const accountData = {
            success: true,
            message: 'Account details retrieved successfully',
            data: {
                accountId: queryId,
                accountType: 'INDIVIDUAL',  // This would come from IBKR API in a real implementation
                accountTitle: 'Individual Account',
                currency: 'USD',
                timestamp: new Date().toISOString(),
                balances: {
                cash: 0, 
                buyingPower: 0,
                totalValue: 0,
                availableFunds: 0,
                netLiquidation: 0,
                grossPositionValue: 0
                },
                lastUpdated: new Date().toISOString()
            }
        };

        res.json(accountData);
    } catch (error: any) {
        console.error('Error fetching account details:', error.message);
        res.status(500).json({
        success: false,
        message: 'Failed to fetch account details',
        error: error.message
        });
    }
});

router.post('/trades', async (req: Request, res: Response) => {
  try {
    const { token, queryId, fromDate, toDate } = req.body;

    console.log('\n\n' + '='.repeat(60));
    console.log('🚀 NEW REQUEST: Fetching trades');
    console.log('='.repeat(60));
    console.log('Date range:', fromDate || 'query default', 'to', toDate || 'query default');

    const client = new IBKRClient(token, queryId);
    const data = await client.fetchMyTradeHistory(
      fromDate as string, 
      toDate as string
    );

    console.log(`\n✅ SUCCESS: Fetched ${data.totalTrades} trades\n`);

    res.json({
      success: true,
      message: `Fetched ${data.totalTrades} trades`,
      data: data
    });

  } catch (error: any) {
    console.error('\n❌ REQUEST FAILED:', error.message);
    res.status(500).json({ 
      error: error.message || 'Failed to fetch trades',
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});


export default router;