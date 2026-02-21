module.exports = {
    // Rate limiting configuration
    RATE_LIMIT_WINDOW: 60000, // 1 minute in milliseconds
    MAX_REQUESTS_PER_WINDOW: 2, // Very conservative limit for exhausted quota
    
    // Retry configuration
    MAX_RETRIES: 2, // Reduced retries to avoid spam
    BASE_RETRY_DELAY: 5000, // 5 seconds base delay
    MIN_RETRY_DELAY: 1000, // Minimum 1 second delay
    
    // API configuration
    DEFAULT_MODEL: "gemini-2.0-flash",
    
    // Fallback responses
    ENABLE_FALLBACK: true,
    
    // Logging
    LOG_LEVEL: process.env.LOG_LEVEL || 'info'
};
