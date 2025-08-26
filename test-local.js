#!/usr/bin/env node

/**
 * Local test script for IP Geolocation Lambda
 * Run with: node test-local.js
 */

// Set environment for local testing
process.env.LOCAL_TEST = 'true';
process.env.NODE_ENV = 'test';

const { handler } = require('./src/index');

// Mock Lambda context
const mockContext = {
  awsRequestId: 'local-test-' + Date.now()
};

// Test cases
const testCases = [
  {
    name: 'Public IP (8.8.8.8)',
    event: {
      httpMethod: 'GET',
      path: '/',
      queryStringParameters: { ip: '8.8.8.8' }
    }
  },
  {
    name: 'Private IP (192.168.1.1)',
    event: {
      httpMethod: 'GET',
      path: '/',
      queryStringParameters: { ip: '192.168.1.1' }
    }
  },
  {
    name: 'Field Filtering',
    event: {
      httpMethod: 'GET',
      path: '/',
      queryStringParameters: { 
        ip: '1.1.1.1',
        fields: 'ip,country,city'
      }
    }
  },
  {
    name: 'IP from Headers',
    event: {
      httpMethod: 'GET',
      path: '/',
      headers: {
        'x-forwarded-for': '208.67.222.222'
      }
    }
  },
  {
    name: 'Invalid IP',
    event: {
      httpMethod: 'GET',
      path: '/',
      queryStringParameters: { ip: 'invalid-ip' }
    }
  }
];

async function runTests() {
  console.log('🧪 Running Local IP Geolocation Tests\n');
  
  for (const testCase of testCases) {
    try {
      console.log(`📋 Testing: ${testCase.name}`);
      const result = await handler(testCase.event, mockContext);
      
      console.log(`   Status: ${result.statusCode}`);
      console.log(`   Response: ${result.body}`);
      console.log('');
      
    } catch (error) {
      console.error(`   ❌ Error: ${error.message}`);
      console.log('');
    }
  }
  
  console.log('✅ Local testing completed!');
}

// Run tests
runTests().catch(console.error);



