# IP Geolocation Lambda Function

A simple, efficient AWS Lambda function that provides geolocation data for IP addresses with automatic private IP detection, caching, and provider fallback.

## Features

- **Smart IP Detection**: Automatically detects caller's IP or accepts custom IP parameter
- **Private IP Handling**: Short-circuits private/reserved IP ranges (RFC1918, loopback, link-local)
- **Dual Provider Support**: Primary (ip-api.com) with fallback (ipinfo.io)
- **In-Memory Caching**: Warm start optimization with configurable TTL
- **Field Filtering**: Optional response field selection for bandwidth optimization
- **Comprehensive Logging**: Request tracking, performance metrics, and error handling
- **Security Focused**: Input validation, PII protection, and secure API key management

## Architecture

```
Request → IP Validation → Private Check → Cache Lookup → Provider Query → Response Normalization
   ↓              ↓            ↓            ↓            ↓              ↓
Invalid IP    Private IP   Cache Hit   Primary API   Fallback API   Filtered Output
   ↓              ↓            ↓            ↓            ↓              ↓
400 Error    {private:true}  Cached    Success      Success        JSON Response
```

## Quick Start

### Prerequisites

- Node.js 20.x
- AWS SAM CLI
- AWS CLI configured

### Local Development

1. **Clone and setup devcontainer** (recommended):
   ```bash
   # Open in VS Code with devcontainer extension
   # Container will auto-install SAM CLI and dependencies
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Run tests**:
   ```bash
   npm test                    # Jest unit tests
   npm run test:coverage      # Coverage report
   npm run test:local         # Local function testing (no AWS needed)
   ```

4. **Local testing with SAM**:
   ```bash
   # Start local API
   npm run local
   
   # Test specific events
   npm run invoke
   sam local invoke IPGeolocationFunction --event events/private-ip.json
   ```

5. **Quick local testing (no AWS/SAM)**:
   ```bash
   # Test the function directly with mock data
   node test-local.js
   ```

### Configuration

1. **API Keys**: Update `template.yaml` with your provider API keys:
   ```yaml
   PRIMARY_PROVIDER_API_KEY: "your_ipapi_key"
   SECONDARY_PROVIDER_API_KEY: "your_ipinfo_key"
   ```

2. **Environment Variables**:
   - `ENVIRONMENT`: dev/staging/prod
   - `CACHE_TTL`: Cache duration in seconds (default: 3600)
   - `PRIMARY_PROVIDER`: Primary provider name
   - `SECONDARY_PROVIDER`: Fallback provider name

## API Usage

### Function URL Endpoint

The Lambda creates a public function URL accessible via HTTP GET/POST.

### Request Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `ip` | string | No | IP address to lookup (defaults to caller's IP) |
| `fields` | string | No | Comma-separated list of fields to return |

### Response Format

#### Public IP Response
```json
{
  "ip": "8.8.8.8",
  "private": false,
  "country": "United States",
  "city": "Mountain View",
  "lat": 37.4056,
  "lon": -122.0775,
  "asn": "AS15169",
  "ts": "2024-01-15T10:30:00.000Z"
}
```

#### Private IP Response
```json
{
  "ip": "192.168.1.1",
  "private": true,
  "ts": "2024-01-15T10:30:00.000Z"
}
```

#### Field Filtering Example
```
GET /?ip=8.8.8.8&fields=ip,country,city
```
```json
{
  "ip": "8.8.8.8",
  "country": "United States",
  "city": "Mountain View"
}
```

### Available Fields

- `ip`: IP address
- `private`: Boolean indicating private IP
- `country`: Country name
- `city`: City name
- `lat`: Latitude
- `lon`: Longitude
- `asn`: Autonomous System Number
- `ts`: Timestamp

## Deployment

### Development
```bash
npm run deploy:dev
```

### Production
```bash
npm run deploy
```

### Manual Deployment
```bash
sam build
sam deploy --guided
```

## Testing

### Unit Tests
```bash
npm test                    # Run all tests
npm run test:watch         # Watch mode
npm run test:coverage      # Coverage report
```

### Local Testing (No AWS Required)
```bash
npm run test:local         # Run local test script
node test-local.js         # Direct execution
```

**Local testing features:**
- ✅ **Mock AWS IP Geolocation** - Returns predefined responses for common IPs
- ✅ **No external dependencies** - Works offline
- ✅ **Real Lambda logic** - Tests actual function behavior
- ✅ **Multiple scenarios** - Public IPs, private IPs, field filtering, error cases

### Integration Tests
```bash
# Test with real IPs (requires internet)
curl "https://your-function-url/?ip=8.8.8.8"
curl "https://your-function-url/?ip=192.168.1.1"
```

### Test Events
- `events/event.json` - Basic public IP lookup
- `events/private-ip.json` - Private IP detection
- `events/fields-filter.json` - Field filtering

## Performance

- **Timeout**: 30 seconds (configurable)
- **Memory**: 512 MB (configurable)
- **Provider Timeout**: 300ms per provider
- **Cache TTL**: 1 hour (configurable)
- **Cold Start**: ~100-200ms typical

## Security Features

- **Input Validation**: Strict IP format validation
- **Private IP Protection**: Never queries external services for private IPs
- **API Key Management**: Secure storage in AWS Secrets Manager
- **CORS Configuration**: Configurable cross-origin access
- **Request Logging**: Masked IP logging for privacy

## Monitoring & Observability

### CloudWatch Logs
- Request ID tracking
- IP classification (public/private)
- Provider usage metrics
- Response latency
- Error details

### Metrics to Monitor
- Function duration
- Error rate
- Cache hit rate
- Private vs public IP ratio
- Provider fallback frequency

## Provider Information

### Primary: ip-api.com
- Free tier: 1000 requests/hour
- No API key required for basic usage
- Comprehensive data including ASN, ISP, timezone

### Fallback: ipinfo.io
- Free tier: 50,000 requests/month
- API key recommended for production
- Good accuracy and reliability

## Troubleshooting

### Common Issues

1. **Timeout Errors**: Check provider response times and network connectivity
2. **Invalid IP Errors**: Ensure IPv4 format (IPv6 not supported)
3. **Provider Failures**: Verify API keys and rate limits
4. **Cold Start Delays**: Consider provisioned concurrency for production

### Debug Mode
Enable detailed logging by setting log level in CloudWatch:
```bash
aws logs filter-log-events --log-group-name /aws/lambda/ip-geolocation-dev --filter-pattern "ERROR"
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Add tests for new functionality
4. Ensure all tests pass
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions:
- Check CloudWatch logs for detailed error information
- Review provider API documentation for rate limits
- Ensure proper IAM permissions for Secrets Manager access
