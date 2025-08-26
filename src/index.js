const net = require('net');

// In-memory cache for warm starts
const cache = new Map();
const CACHE_TTL = parseInt(process.env.CACHE_TTL || '3600') * 1000;

// Private IP ranges (RFC1918, loopback, link-local, etc.)
const PRIVATE_RANGES = [
  { start: '10.0.0.0', end: '10.255.255.255' },
  { start: '172.16.0.0', end: '172.31.255.255' },
  { start: '192.168.0.0', end: '192.168.255.255' },
  { start: '127.0.0.0', end: '127.255.255.255' },
  { start: '169.254.0.0', end: '169.254.255.255' },
  { start: '224.0.0.0', end: '239.255.255.255' },
  { start: '240.0.0.0', end: '255.255.255.255' }
];

/**
 * Convert IP address to numeric value for range checking
 */
function ipToNumber(ip) {
  return ip.split('.').reduce((acc, octet) => (acc << 8) + parseInt(octet), 0) >>> 0;
}

/**
 * Check if IP is in private/reserved range
 */
function isPrivateIP(ip) {
  const ipNum = ipToNumber(ip);
  return PRIVATE_RANGES.some(range => {
    const startNum = ipToNumber(range.start);
    const endNum = ipToNumber(range.end);
    return ipNum >= startNum && ipNum <= endNum;
  });
}

/**
 * Validate IP address format
 */
function isValidIP(ip) {
  return net.isIP(ip) === 4;
}

/**
 * Get caller's IP from request context
 */
function getCallerIP(event) {
  // Check for IP in query parameters first
  if (event.queryStringParameters?.ip) {
    return event.queryStringParameters.ip;
  }
  
  // Check for IP in request headers
  const headers = event.headers || {};
  const forwardedFor = headers['x-forwarded-for'];
  const realIP = headers['x-real-ip'];
  const cfConnectingIP = headers['cf-connecting-ip'];
  
  if (cfConnectingIP) return cfConnectingIP.split(',')[0].trim();
  if (realIP) return realIP.split(',')[0].trim();
  if (forwardedFor) return forwardedFor.split(',')[0].trim();
  
  // Default to localhost if no IP found
  return '127.0.0.1';
}

/**
 * Query AWS IP Geolocation service
 */
async function queryIPGeolocation(ip) {
  try {
    // Check if running locally (for testing)
    if (process.env.NODE_ENV === 'test' || process.env.LOCAL_TEST === 'true') {
      // Mock response for local testing
      return mockGeolocationResponse(ip);
    }
    
    // Use AWS SDK v3 for Location Service
    const { LocationClient, GetGeolocationCommand } = require('@aws-sdk/client-location');
    
    const client = new LocationClient({ region: process.env.AWS_REGION || 'us-east-1' });
    const command = new GetGeolocationCommand({
      IpAddress: ip
    });
    
    const response = await client.send(command);
    
    return {
      country: response.Country,
      countryCode: response.CountryCode,
      region: response.Region,
      city: response.City,
      lat: response.Position?.[0] || null,
      lon: response.Position?.[1] || null,
      timezone: null, // AWS Location doesn't provide timezone
      isp: null,      // AWS Location doesn't provide ISP
      org: null,      // AWS Location doesn't provide organization
      asn: null       // AWS Location doesn't provide ASN
    };
  } catch (error) {
    console.error('AWS IP Geolocation error:', error.message);
    throw error;
  }
}

/**
 * Mock geolocation response for local testing
 */
function mockGeolocationResponse(ip) {
  // Simple mock based on IP patterns for testing
  const mockData = {
    '8.8.8.8': {
      country: 'United States',
      countryCode: 'US',
      region: 'California',
      city: 'Mountain View',
      lat: 37.4056,
      lon: -122.0775,
      asn: 'AS15169'
    },
    '1.1.1.1': {
      country: 'United States',
      countryCode: 'US',
      region: 'California',
      city: 'Los Angeles',
      lat: 34.0522,
      lon: -118.2437
    },
    '208.67.222.222': {
      country: 'United States',
      countryCode: 'US',
      region: 'California',
      city: 'San Jose',
      lat: 37.3382,
      lon: -121.8863
    }
  };
  
  // Return mock data if available, otherwise generic response
  return mockData[ip] || {
    country: 'Unknown',
    countryCode: 'XX',
    region: 'Unknown',
    city: 'Unknown',
    lat: null,
    lon: null
  };
}

/**
 * Normalize and filter response fields
 */
function normalizeResponse(data, requestedFields) {
  const baseResponse = {
    ip: data.ip,
    private: false,
    country: data.country,
    city: data.city,
    lat: data.lat,
    lon: data.lon,
    asn: data.asn,
    ts: new Date().toISOString()
  };
  
  if (requestedFields && requestedFields.length > 0) {
    const filtered = {};
    requestedFields.forEach(field => {
      if (baseResponse.hasOwnProperty(field)) {
        filtered[field] = baseResponse[field];
      }
    });
    return filtered;
  }
  
  return baseResponse;
}

/**
 * Main Lambda handler
 */
exports.handler = async (event, context) => {
  const startTime = Date.now();
  const requestId = context.awsRequestId;
  
  try {
    console.log(`[${requestId}] Processing request`, { 
      method: event.httpMethod,
      path: event.path,
      queryParams: event.queryStringParameters 
    });
    
    // Get IP address
    const ip = getCallerIP(event);
    console.log(`[${requestId}] IP address: ${ip}`);
    
    // Validate IP format
    if (!isValidIP(ip)) {
      console.log(`[${requestId}] Invalid IP format: ${ip}`);
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          error: 'Invalid IP address format',
          ip: ip
        })
      };
    }
    
    // Check if IP is private/reserved
    if (isPrivateIP(ip)) {
      console.log(`[${requestId}] Private IP detected: ${ip}`);
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ip: ip,
          private: true,
          ts: new Date().toISOString()
        })
      };
    }
    
    // Check cache
    const cacheKey = ip;
    const cached = cache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp) < CACHE_TTL) {
      console.log(`[${requestId}] Cache hit for IP: ${ip}`);
      const response = normalizeResponse(cached.data, event.queryStringParameters?.fields?.split(','));
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(response)
      };
    }
    
    // Query AWS IP Geolocation service
    let geolocationData;
    try {
      console.log(`[${requestId}] Querying AWS IP Geolocation for IP: ${ip}`);
      geolocationData = await queryIPGeolocation(ip);
    } catch (error) {
      console.error(`[${requestId}] AWS IP Geolocation failed:`, error.message);
      return {
        statusCode: 503,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          error: 'Geolocation service temporarily unavailable',
          ip: ip
        })
      };
    }
    
    // Add IP to data and cache
    geolocationData.ip = ip;
    cache.set(cacheKey, {
      data: geolocationData,
      timestamp: Date.now()
    });
    
    // Normalize and return response
    const response = normalizeResponse(geolocationData, event.queryStringParameters?.fields?.split(','));
    
    const latency = Date.now() - startTime;
    console.log(`[${requestId}] Request completed successfully`, {
      ip: ip,
      ip_class: 'public',
      provider_used: 'aws-location',
      latency: latency
    });
    
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(response)
    };
    
  } catch (error) {
    const latency = Date.now() - startTime;
    console.error(`[${requestId}] Unexpected error:`, error);
    
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        error: 'Internal server error',
        requestId: requestId
      })
    };
  }
};

// Export helper functions for testing
module.exports = {
  handler: exports.handler,
  isValidIP,
  isPrivateIP,
  getCallerIP,
  queryIPGeolocation,
  normalizeResponse
};
