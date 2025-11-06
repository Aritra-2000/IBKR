import axios from 'axios';
import * as xml2js from 'xml2js';

export class IBKRClient {
  private token: string;
  private queryId: string;
  private parser: xml2js.Parser;

  constructor(token: string, queryId: string) {
    this.token = token;
    this.queryId = queryId;
    this.parser = new xml2js.Parser({ 
      explicitArray: false, 
      mergeAttrs: true,
      trim: true,
      normalize: true,
      normalizeTags: true,
      ignoreAttrs: false
    });
  }

  private async sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Fetches trade history from IBKR for the specified account
   * @param fromDate - Optional start date (YYYYMMDD) - often ignored if query has fixed dates
   * @param toDate - Optional end date (YYYYMMDD) - often ignored if query has fixed dates
   * @returns Trades for the account specified by token and queryId
   */
  async fetchMyTradeHistory(fromDate?: string, toDate?: string) {
    try {
      console.log('='.repeat(60));
      console.log('📤 STEP 1: Requesting trade report from IBKR...');
      console.log('='.repeat(60));
      
      // Step 1: Request the report
      const requestUrl = 'https://gdcdyn.interactivebrokers.com/Universal/servlet/FlexStatementService.SendRequest';
      
      const params: any = {
        t: this.token,
        q: this.queryId,
        v: '3'
      };

      const response = await axios.get(requestUrl, { 
        params,
        headers: {
          'User-Agent': 'Mozilla/5.0',
          'Accept': 'text/xml, application/xml'
        },
        timeout: 30000
      });

      console.log('\n📥 Response Status:', response.status);

      const result = await this.parser.parseStringPromise(response.data);

      // Check for errors
      if (!result.FlexStatementResponse && !result.flexstatementresponse) {
        throw new Error('Invalid response structure. Response: ' + JSON.stringify(result));
      }

      const flexResponse = result.FlexStatementResponse || result.flexstatementresponse;
      
      if (flexResponse.Status === 'Fail' || flexResponse.status === 'Fail') {
        const errorMsg = flexResponse.ErrorMessage || flexResponse.errormessage || 'Unknown error';
        const errorCode = flexResponse.ErrorCode || flexResponse.errorcode || 'N/A';
        console.error('❌ IBKR Error Code:', errorCode);
        console.error('❌ IBKR Error Message:', errorMsg);
        
        // Common error codes
        if (errorCode === '1003') {
          throw new Error(`Invalid token or query ID. Please check:\n1. Token is active (not expired)\n2. Query ID exists\n3. Flex Web Service is enabled in IBKR portal`);
        }
        if (errorCode === '1004') {
          throw new Error('Query ID not found. Please verify the Query ID in IBKR Account Management.');
        }
        
        throw new Error(`IBKR Error [${errorCode}]: ${errorMsg}`);
      }

      const referenceCode = flexResponse.ReferenceCode || flexResponse.referencecode;
      const url = flexResponse.Url || flexResponse.url;
      
      if (!referenceCode) {
        throw new Error('No reference code received. Response: ' + JSON.stringify(flexResponse));
      }

      console.log('✅ Report requested successfully');

      // Step 2: Fetch the report with retries
      return await this.fetchReport(referenceCode);

    } catch (error: any) {
      console.error('\n❌ ERROR in fetchMyTradeHistory:');
      console.error('Message:', error.message);
      if (error.response) {
        console.error('HTTP Status:', error.response.status);
        console.error('Response Data:', error.response.data);
      }
      throw error;
    }
  }

  // async fetchRawXML(fromDate?: string, toDate?: string) {
  //   try {
  //     // Step 1: Request the report
  //     const requestUrl = 'https://gdcdyn.interactivebrokers.com/Universal/servlet/FlexStatementService.SendRequest';
      
  //     const params: any = {
  //       t: this.token,
  //       q: this.queryId,
  //       v: '3'
  //     };

  //     const response = await axios.get(requestUrl, { 
  //       params,
  //       headers: {
  //         'User-Agent': 'Mozilla/5.0',
  //         'Accept': 'text/xml, application/xml'
  //       },
  //       timeout: 30000
  //     });

  //     const result = await this.parser.parseStringPromise(response.data);
  //     const flexResponse = result.FlexStatementResponse || result.flexstatementresponse;
      
  //     if (flexResponse.Status === 'Fail' || flexResponse.status === 'Fail') {
  //       const errorMsg = flexResponse.ErrorMessage || flexResponse.errormessage || 'Unknown error';
  //       throw new Error(`IBKR Error: ${errorMsg}`);
  //     }

  //     const referenceCode = flexResponse.ReferenceCode || flexResponse.referencecode;
      
  //     if (!referenceCode) {
  //       throw new Error('No reference code received');
  //     }

  //     // Step 2: Fetch the raw report
  //     return await this.fetchRawReport(referenceCode);

  //   } catch (error: any) {
  //     throw error;
  //   }
  // }

  // private async fetchRawReport(referenceCode: string, maxRetries: number = 15) {
  //   const reportUrl = 'https://gdcdyn.interactivebrokers.com/Universal/servlet/FlexStatementService.GetStatement';
    
  //   for (let attempt = 1; attempt <= maxRetries; attempt++) {
  //     try {
  //       const response = await axios.get(reportUrl, {
  //         params: {
  //           q: referenceCode,
  //           t: this.token,
  //           v: '3'
  //         },
  //         headers: {
  //           'User-Agent': 'Mozilla/5.0',
  //           'Accept': 'text/xml, application/xml'
  //         },
  //         timeout: 30000
  //       });

  //       // Check if still generating
  //       if (response.data.includes('FlexStatementResponse')) {
  //         const statusResult = await this.parser.parseStringPromise(response.data);
  //         const flexResponse = statusResult.FlexStatementResponse || statusResult.flexstatementresponse;
  //         const errorCode = flexResponse.ErrorCode || flexResponse.errorcode;
          
  //         if (errorCode === '1019') {
  //           console.log('⏳ Report still generating... waiting 3 seconds');
  //           await this.sleep(3000);
  //           continue;
  //         }
  //       }
        
  //       // Return the raw XML string
  //       return response.data;

  //     } catch (error: any) {
  //       if (attempt === maxRetries) {
  //         throw new Error(`Failed to fetch report after ${maxRetries} attempts: ${error.message}`);
  //       }
  //       await this.sleep(3000);
  //     }
  //   }

  //   throw new Error('Max retries exceeded');
  // }

  // Replace the fetchReport method in your IBKRClient class with this fixed version:

private async fetchReport(referenceCode: string, maxRetries: number = 15) {
  const reportUrl = 'https://gdcdyn.interactivebrokers.com/Universal/servlet/FlexStatementService.GetStatement';
  
  console.log('\n' + '='.repeat(60));
  console.log('📊 STEP 2: Fetching generated report...');
  console.log('='.repeat(60));
  console.log(`Using Reference Code: ${referenceCode}`);
  console.log(`Using Token: ${this.token.substring(0, 5)}...`);
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`\n🔄 Attempt ${attempt}/${maxRetries}...`);
      
      // ✅ CRITICAL FIX: Use referenceCode, NOT queryId
      const params = {
        q: referenceCode,  // ✅ CORRECT - use the reference code from step 1
        t: this.token,
        v: '3'
      };
      
      console.log('Request params:', { 
        q: referenceCode, 
        t: '*****' + this.token.slice(-4),
        v: '3'
      });
      
      const response = await axios.get(reportUrl, {
        params,
        headers: {
          'User-Agent': 'Mozilla/5.0',
          'Accept': 'text/xml, application/xml'
        },
        timeout: 30000
      });

      console.log('📥 Response Status:', response.status);
      console.log('📥 Response Length:', response.data.length, 'bytes');

      // Check if it's an error/status response first
      if (response.data.includes('FlexStatementResponse')) {
        try {
          const statusResult = await this.parser.parseStringPromise(response.data);
          const flexResponse = statusResult.FlexStatementResponse || statusResult.flexstatementresponse;
          
          const status = flexResponse.Status || flexResponse.status;
          const errorCode = flexResponse.ErrorCode || flexResponse.errorcode;
          const errorMsg = flexResponse.ErrorMessage || flexResponse.errormessage;
          
          console.log(`📋 Response Status: ${status}, Error Code: ${errorCode || 'none'}`);
          
          // Error code 1019 = still generating
          if (errorCode === '1019') {
            console.log('⏳ Report still generating... waiting 3 seconds');
            await this.sleep(3000);
            continue;
          }
          
          // Error code 1022 = problem generating statement (may be temporary)
          if (errorCode === '1022') {
            console.error(`❌ IBKR Error 1022: ${errorMsg}`);
            console.error('💡 This usually means:');
            console.error('   1. Date range is too large - try a smaller date range');
            console.error('   2. Too much data to process - reduce the query scope');
            console.error('   3. Flex Query configuration issue in IBKR portal');
            console.error('   4. Temporary IBKR server issue - you may need to wait and retry');
            
            if (attempt < maxRetries && attempt <= 3) {
              console.log(`⏳ Retrying in 5 seconds (attempt ${attempt}/3)...`);
              await this.sleep(5000);
              continue;
            }
            
            throw new Error(`Failed to generate report: ${errorMsg}. This error typically occurs when the date range is too large or the query is too complex. Please try with a smaller date range or check your Flex Query configuration in IBKR. (Code: ${errorCode})`);
          }
          
          if (status === 'Fail' || status === 'Error') {
            console.error('❌ Report Error:', errorMsg);
            console.error('📋 Full error response:', JSON.stringify(flexResponse, null, 2));
            throw new Error(`Report generation failed: ${errorMsg} (Code: ${errorCode})`);
          }
        } catch (parseError) {
          console.error('❌ Error parsing response:', parseError);
          console.error('📋 Raw response that failed to parse:', response.data);
          throw new Error('Failed to parse IBKR response');
        }
      }
      
      // Parse the actual report
      const result = await this.parser.parseStringPromise(response.data);
      
      // Try multiple possible paths to the data
      let flexStatement = 
        result?.FlexQueryResponse?.FlexStatements?.FlexStatement ||
        result?.flexqueryresponse?.flexstatements?.flexstatement ||
        result?.FlexQueryResponse?.FlexStatement ||
        result?.flexqueryresponse?.flexstatement;

      if (!flexStatement) {
        console.error('❌ Could not find FlexStatement in response');
        console.error('Available top-level keys:', Object.keys(result));
        
        if (attempt < maxRetries) {
          console.log('⏳ Waiting 3 seconds before retry...');
          await this.sleep(3000);
          continue;
        }
        
        throw new Error('No FlexStatement found in response after all retries');
      }

      console.log('\n✅ Report fetched successfully');
      
      // Extract basic info
      const accountId = flexStatement.accountId || flexStatement.AccountId || flexStatement.accountid || '';
      const fromDate = flexStatement.fromDate || flexStatement.FromDate || flexStatement.fromdate || '';
      const toDate = flexStatement.toDate || flexStatement.ToDate || flexStatement.todate || '';

      console.log('\n🔍 Looking for trades...');
      console.log('📊 Available sections in FlexStatement:', Object.keys(flexStatement));

      // Try to find all possible trade sections
      const allTrades = [];
      
      // Check all sections for trades/executions
      for (const sectionKey of Object.keys(flexStatement)) {
        const section = flexStatement[sectionKey];
        if (!section || typeof section !== 'object') continue;
        
        // Check if this is a trades section
        if (sectionKey.toLowerCase().includes('trade') || sectionKey.toLowerCase().includes('execution')) {
          console.log(`\n🔍 Found section: ${sectionKey}`);
          
          let items = [];
          if (Array.isArray(section)) {
            items = section;
            console.log(`   - Array with ${items.length} items`);
          } else if (section.Trade || section.trade || section.Execution || section.execution) {
            items = Array.isArray(section.Trade || section.trade || section.Execution || section.execution) 
              ? (section.Trade || section.trade || section.Execution || section.execution)
              : [(section.Trade || section.trade || section.Execution || section.execution)];
            console.log(`   - Object with ${items.length} items`);
          }
          
          allTrades.push(...items);
        }
      }

      // If no trades found via section scan, try direct paths
      let trades = null;
      if (allTrades.length === 0) {
        trades = 
          flexStatement.Trades?.Trade ||
          flexStatement.trades?.trade ||
          flexStatement.Trade ||
          flexStatement.trade ||
          flexStatement.Executions?.Execution ||
          flexStatement.executions?.execution ||
          flexStatement.Execution ||
          flexStatement.execution;
      } else {
        // Use the trades we found from scanning sections
        trades = allTrades.length === 1 ? allTrades[0] : allTrades;
        console.log(`\n✅ Found ${allTrades.length} trade(s) by scanning sections`);
      }

      const tradeList = [];
      
      if (trades) {
        const tradesArray = Array.isArray(trades) ? trades : [trades];
        console.log(`\n✅ Processing ${tradesArray.length} total trade(s)`);
        
        // Show sample trade structure (limited info for security)
        if (tradesArray.length > 0) {
          const sample = tradesArray[0];
          console.log('\n📋 Sample trade structure:', {
            symbol: sample.symbol || sample.Symbol,
            action: sample.buySell || sample.buysell || sample.BuySell,
            keys: Object.keys(sample).length
          });
        }
        
        for (let i = 0; i < tradesArray.length; i++) {
          const trade = tradesArray[i];
          
          // Log raw trade data for debugging
          if (i === 0) {
            console.log('\n📋 First trade raw data (sample):');
            console.log('Raw trade keys:', Object.keys(trade));
            console.log('Raw trade sample:', JSON.stringify(trade, null, 2).substring(0, 500) + '...');
          }
          
          // Parse basic trade info
          const action = (trade.buySell || trade.buysell || trade.BuySell || '').toUpperCase();
          const quantity = Math.abs(parseFloat(trade.quantity || trade.Quantity || '0'));
          const price = parseFloat(trade.tradePrice || trade.tradeprice || trade.TradePrice || trade.price || trade.Price || '0');
          const commission = Math.abs(parseFloat(trade.ibCommission || trade.ibcommission || trade.IBCommission || trade.commission || '0'));
          
          // Only skip trades that are truly empty/invalid
          const symbol = trade.symbol || trade.Symbol || '';
          const description = trade.description || trade.Description || '';
          
          // Calculate amount (trade value)
          const tradeValue = quantity * price;
          const amount = action === 'BUY' ? -(tradeValue + commission) : (tradeValue - commission);
          
          // Parse date and time - try ALL possible date fields
          const dateTime = trade.dateTime || trade.DateTime || trade.Date || trade.date || trade.reportDate || trade.ReportDate || '';
          
          let tradeDate = trade.tradeDate || trade.tradedate || trade.TradeDate || 
                         trade.settleDateTarget || trade.settledateTarget || 
                         trade.date || trade.Date || '';
          
          let tradeTime = trade.tradeTime || trade.tradetime || trade.TradeTime || 
                         trade.time || trade.Time || '';
          
          // If we have dateTime in format YYYYMMDD;HHmmss, split it
          if (dateTime && dateTime.includes(';')) {
            const [datePart, timePart] = dateTime.split(';');
            if (!tradeDate) tradeDate = datePart;
            if (!tradeTime) tradeTime = timePart || '';
          }
          
          // Log trade info for debugging (only first few)
          if (i < 3) {
            console.log(`\n📅 Trade ${i + 1} (${symbol}):`);
            console.log(`   Raw date fields: ${JSON.stringify({
              dateTime,
              tradeDate: trade.tradeDate || trade.tradedate || trade.TradeDate,
              settleDate: trade.settleDateTarget || trade.settledateTarget,
              reportDate: trade.reportDate || trade.ReportDate
            })}`);
          }
          
          // Format time to HH:MM:SS if it's just numbers
          if (tradeTime && /^\d{6}$/.test(tradeTime)) {
            tradeTime = `${tradeTime.substring(0, 2)}:${tradeTime.substring(2, 4)}:${tradeTime.substring(4, 6)}`;
          }
          
          // Try to get PNL from various possible fields
          const pnl = parseFloat(
            trade.realizedPNL || trade.realizedPnl || trade.realizedpnl || 
            trade.fifoPnlRealized || trade.fifopnlrealized || 
            trade.pnl || trade.PnL || 
            trade.realizedPnl || trade.realizedpnl ||
            trade.unrealizedPNL || trade.unrealizedPnl || trade.unrealizedpnl ||
            trade.totalPnL || trade.totalpnl ||
            '0'
          );
          
          // Log PNL fields for debugging (only first few trades)
          if (i < 3) {
            console.log(`\n💰 Trade ${i + 1} PNL fields:`);
            console.log(`   Raw PNL data: ${JSON.stringify({
              realizedPNL: trade.realizedPNL,
              realizedPnl: trade.realizedPnl,
              fifoPnlRealized: trade.fifoPnlRealized,
              pnl: trade.pnl,
              PnL: trade.PnL,
              unrealizedPNL: trade.unrealizedPNL,
              totalPnL: trade.totalPnL
            })}`);
            console.log(`   Parsed PNL: ${pnl}`);
          }
          
          // Always add trade to list (don't filter anything)
          tradeList.push({
            symbol: symbol,
            description: description,
            action: action,
            quantity: quantity,
            price: price,
            amount: amount,
            date: tradeDate,
            time: tradeTime,
            dateTime: dateTime,
            commission: -commission, // Make commission negative to show as cost
            pnl: pnl,
            orderId: trade.orderId || trade.orderid || trade.OrderID || trade.ibOrderID || '',
            execId: trade.execId || trade.execid || trade.ExecID || trade.executionID || trade.executionId || '',
            currency: trade.currency || trade.Currency || 'USD',
            exchange: trade.exchange || trade.Exchange || trade.listingExchange || '',
            assetCategory: trade.assetCategory || trade.AssetCategory || ''
          });
        }
      } else {
        console.log('\n⚠️ No trades found in YOUR account for this date range');
        console.log('📊 Available sections:', Object.keys(flexStatement));
        console.log('💡 This could mean:');
        console.log('   1. No trades in the configured date range');
        console.log('   2. Flex Query doesn\'t include "Trades" section');
        console.log('   3. Query is configured for a different report type');
        
        // Show what data IS available (limit output for security)
        for (const key of Object.keys(flexStatement)) {
          if (typeof flexStatement[key] === 'object' && flexStatement[key]) {
            const isArray = Array.isArray(flexStatement[key]);
            const itemCount = isArray ? flexStatement[key].length : 1;
            console.log(`\n📋 Section "${key}": ${isArray ? 'Array' : 'Object'} with ${itemCount} item(s)`);
          }
        }
      }

      console.log(`\n✅ Extracted ${tradeList.length} trade(s) from account`);
      console.log(`📊 Summary: ${tradeList.length} trades processed and returned`);
      
      // Log date distribution for debugging
      const tradesWithDate = tradeList.filter(t => t.date).length;
      const tradesWithoutDate = tradeList.filter(t => !t.date).length;
      console.log(`📅 Date breakdown: ${tradesWithDate} trades with date, ${tradesWithoutDate} trades without date`);
      
      // Log all fetched trades (symbol and date) for debugging
      console.log('\n📋 Fetched trades:');
      tradeList.forEach((trade, idx) => {
        console.log(`   ${idx + 1}. ${trade.symbol} - Date: ${trade.date || 'NO DATE'} - Action: ${trade.action} - Qty: ${trade.quantity}`);
      });

      return {
        accountId,
        fromDate,
        toDate,
        generated: flexStatement.whenGenerated || flexStatement.whengenerated || new Date().toISOString(),
        totalTrades: tradeList.length,
        trades: tradeList
      };

    } catch (error: any) {
      console.error(`\n❌ Error in attempt ${attempt}:`, error.message);
      
      if (attempt === maxRetries) {
        console.error('❌ Max retries exceeded');
        throw new Error(`Failed to fetch report after ${maxRetries} attempts: ${error.message}`);
      }
      
      console.log('⏳ Waiting 3 seconds before retry...');
      await this.sleep(3000);
    }
  }

  throw new Error('Max retries exceeded');
}
}