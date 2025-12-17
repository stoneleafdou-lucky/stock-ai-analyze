import axios from 'axios';

async function testEastmoney() {
  const code = '600519';
  const secid = '1.600519'; // SH
  const cbName = `eastmoney_${Date.now()}`;
  // Add lmt (limit) and end date
  const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56&klt=101&fqt=1&secid=${secid}&cb=${cbName}&lmt=120&end=20500101`;

  console.log(`Testing URL: ${url}`);

  try {
    const response = await axios.get(url, {
      headers: {
        'Referer': 'https://quote.eastmoney.com/',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });

    console.log('Status:', response.status);
    console.log('Data Preview:', response.data.substring(0, 200));
    
    if (response.data.includes(cbName)) {
        console.log('SUCCESS: Received valid JSONP response');
    } else {
        console.log('FAILURE: Response does not contain callback name');
    }

  } catch (error) {
    console.error('Error fetching data:', error);
  }
}

testEastmoney();