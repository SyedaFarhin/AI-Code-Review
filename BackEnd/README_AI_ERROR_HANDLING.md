# AI Code Review - Error Handling & Rate Limiting

This implementation addresses Google Generative AI quota exceeded errors with comprehensive error handling and rate limiting.

## Features

### 🛡️ Rate Limiting
- **In-memory rate limiting** to prevent hitting API quotas
- **Configurable limits** (default: 10 requests per minute)
- **Automatic cleanup** of old request records

### 🔄 Exponential Backoff Retry
- **Smart retry mechanism** with exponential backoff
- **Jitter addition** to prevent thundering herd problems
- **Google API retry delay parsing** from error responses
- **Configurable retry attempts** (default: 3)

### 📋 Fallback Responses
- **Helpful code review checklist** when API is unavailable
- **Clear error messages** with next steps
- **User-friendly guidance** for API quota issues

### ⚙️ Configuration
All settings are configurable via `src/config/ai.config.js`:

```javascript
module.exports = {
    RATE_LIMIT_WINDOW: 60000,        // 1 minute
    MAX_REQUESTS_PER_WINDOW: 10,     // Conservative limit
    MAX_RETRIES: 3,                  // Retry attempts
    BASE_RETRY_DELAY: 1000,          // 1 second base delay
    DEFAULT_MODEL: "gemini-2.0-flash",
    ENABLE_FALLBACK: true            // Enable fallback responses
};
```

## Error Types Handled

### 1. **Rate Limit Errors (429)**
- Detects quota exceeded errors
- Implements exponential backoff retry
- Returns fallback response if retries fail

### 2. **API Errors**
- Handles network failures
- Catches API configuration issues
- Provides meaningful error messages

### 3. **Validation Errors**
- Validates input code presence
- Returns structured JSON responses

## API Response Format

### Success Response
```json
{
    "success": true,
    "review": "AI-generated code review..."
}
```

### Error Response
```json
{
    "success": false,
    "message": "Error description",
    "error": "Detailed error (development only)"
}
```

## Usage

The service automatically handles rate limiting and retries. No changes needed in client code.

## Monitoring

Check console logs for:
- Rate limit warnings
- Retry attempts
- API errors
- Fallback responses

## Production Recommendations

1. **Redis for Rate Limiting**: Replace in-memory store with Redis for distributed systems
2. **Monitoring**: Add metrics for rate limit hits and API failures
3. **Alerting**: Set up alerts for high error rates
4. **API Key Management**: Consider multiple API keys for higher throughput

## Troubleshooting

### Still Getting 429 Errors?
- Reduce `MAX_REQUESTS_PER_WINDOW` in config
- Increase `RATE_LIMIT_WINDOW`
- Upgrade to paid Google AI plan

### High Latency?
- Reduce `MAX_RETRIES` 
- Lower `BASE_RETRY_DELAY`
- Consider faster model alternatives

### Fallback Responses?
- Check `ENABLE_FALLBACK` is true
- Verify API key is valid
- Review rate limit settings
