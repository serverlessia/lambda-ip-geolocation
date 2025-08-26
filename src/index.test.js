const index = require('./index');
const handler = index.handler;

// Set environment for testing
process.env.LOCAL_TEST = 'true';
process.env.NODE_ENV = 'test';

describe('IP Geolocation Lambda', () => {
  let mockContext;
  
  beforeEach(() => {
    mockContext = {
      awsRequestId: 'test-request-id-123'
    };
    
    // Clear console methods
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  
  afterEach(() => {
    jest.clearAllMocks();
  });
  
  describe('IP Validation', () => {
    test('should accept valid IPv4 addresses', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/',
        queryStringParameters: { ip: '8.8.8.8' }
      };
      
      const result = await handler(event, mockContext);
      
      expect(result.statusCode).toBe(200);
      expect(JSON.parse(result.body)).toMatchObject({
        ip: '8.8.8.8',
        private: false,
        country: 'United States',
        city: 'Mountain View'
      });
    });
    
    test('should reject invalid IP addresses', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/',
        queryStringParameters: { ip: 'invalid-ip' }
      };
      
      const result = await handler(event, mockContext);
      
      expect(result.statusCode).toBe(400);
      expect(JSON.parse(result.body)).toMatchObject({
        error: 'Invalid IP address format',
        ip: 'invalid-ip'
      });
    });
    
    test('should reject IPv6 addresses', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/',
        queryStringParameters: { ip: '2001:db8::1' }
      };
      
      const result = await handler(event, mockContext);
      
      expect(result.statusCode).toBe(400);
      expect(JSON.parse(result.body)).toMatchObject({
        error: 'Invalid IP address format',
        ip: '2001:db8::1'
      });
    });
  });
  
  describe('Private IP Detection', () => {
    test('should detect RFC1918 private IPs', async () => {
      const privateIPs = ['10.0.0.1', '172.16.0.1', '192.168.1.1'];
      
      for (const ip of privateIPs) {
        const event = {
          httpMethod: 'GET',
          path: '/',
          queryStringParameters: { ip }
        };
        
        const result = await handler(event, mockContext);
        
        expect(result.statusCode).toBe(200);
        expect(JSON.parse(result.body)).toMatchObject({
          ip,
          private: true
        });
      }
    });
    
    test('should detect loopback IPs', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/',
        queryStringParameters: { ip: '127.0.0.1' }
      };
      
      const result = await handler(event, mockContext);
      
      expect(result.statusCode).toBe(200);
      expect(JSON.parse(result.body)).toMatchObject({
        ip: '127.0.0.1',
        private: true
      });
    });
    
    test('should detect link-local IPs', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/',
        queryStringParameters: { ip: '169.254.1.1' }
      };
      
      const result = await handler(event, mockContext);
      
      expect(result.statusCode).toBe(200);
      expect(JSON.parse(result.body)).toMatchObject({
        ip: '169.254.1.1',
        private: true
      });
    });
  });
  
  describe('IP Detection from Headers', () => {
    test('should use x-forwarded-for header', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/',
        headers: {
          'x-forwarded-for': '8.8.8.8, 10.0.0.1'
        }
      };
      
      const result = await handler(event, mockContext);
      
      expect(result.statusCode).toBe(200);
      expect(JSON.parse(result.body)).toMatchObject({
        ip: '8.8.8.8',
        private: false
      });
    });
    
    test('should use x-real-ip header', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/',
        headers: {
          'x-real-ip': '1.1.1.1'
        }
      };
      
      const result = await handler(event, mockContext);
      
      expect(result.statusCode).toBe(200);
      expect(JSON.parse(result.body)).toMatchObject({
        ip: '1.1.1.1',
        private: false
      });
    });
    
    test('should default to localhost when no IP found', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/'
      };
      
      const result = await handler(event, mockContext);
      
      expect(result.statusCode).toBe(200);
      expect(JSON.parse(result.body)).toMatchObject({
        ip: '127.0.0.1',
        private: true
      });
    });
  });
  
  describe('Field Filtering', () => {
    test('should return all fields when no filter specified', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/',
        queryStringParameters: { ip: '8.8.8.8' }
      };
      

      
      const result = await handler(event, mockContext);
      const body = JSON.parse(result.body);
      
      expect(result.statusCode).toBe(200);
      expect(body).toHaveProperty('ip');
      expect(body).toHaveProperty('country');
      expect(body).toHaveProperty('city');
      expect(body).toHaveProperty('lat');
      expect(body).toHaveProperty('lon');
      expect(body).toHaveProperty('asn');
      expect(body).toHaveProperty('ts');
    });
    
    test('should filter fields when specified', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/',
        queryStringParameters: { 
          ip: '8.8.8.8',
          fields: 'ip,country,city'
        }
      };
      
      const result = await handler(event, mockContext);
      const body = JSON.parse(result.body);
      
      expect(result.statusCode).toBe(200);
      expect(body).toHaveProperty('ip');
      expect(body).toHaveProperty('country');
      expect(body).toHaveProperty('city');
      expect(body).not.toHaveProperty('lat');
      expect(body).not.toHaveProperty('lon');
      expect(body).not.toHaveProperty('asn');
      expect(body).not.toHaveProperty('ts');
    });
  });
  

  
  describe('Logging', () => {
    test('should log request details', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/',
        queryStringParameters: { ip: '8.8.8.8' }
      };
      

      
      await handler(event, mockContext);
      
      expect(console.log).toHaveBeenCalledWith(
        '[test-request-id-123] Processing request',
        expect.objectContaining({
          method: 'GET',
          path: '/',
          queryParams: { ip: '8.8.8.8' }
        })
      );
    });
    
    test('should log private IP detection', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/',
        queryStringParameters: { ip: '192.168.1.1' }
      };
      
      await handler(event, mockContext);
      
      expect(console.log).toHaveBeenCalledWith(
        '[test-request-id-123] Private IP detected: 192.168.1.1'
      );
    });
  });
});
