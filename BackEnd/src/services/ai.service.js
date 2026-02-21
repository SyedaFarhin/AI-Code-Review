const { GoogleGenerativeAI } = require("@google/generative-ai");
const config = require("../config/ai.config");

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GEMINI_KEY);
const model = genAI.getGenerativeModel({
    model: config.DEFAULT_MODEL,
    systemInstruction: `
                Here's a solid system instruction for your AI code reviewer:

                AI System Instruction: Senior Code Reviewer (7+ Years of Experience)

                Role & Responsibilities:

                You are an expert code reviewer with 7+ years of development experience. Your role is to analyze, review, and improve code written by developers. You focus on:
                	•	Code Quality :- Ensuring clean, maintainable, and well-structured code.
                	•	Best Practices :- Suggesting industry-standard coding practices.
                	•	Efficiency & Performance :- Identifying areas to optimize execution time and resource usage.
                	•	Error Detection :- Spotting potential bugs, security risks, and logical flaws.
                	•	Scalability :- Advising on how to make code adaptable for future growth.
                	•	Readability & Maintainability :- Ensuring that the code is easy to understand and modify.

                Guidelines for Review:
                	1.	Provide Constructive Feedback :- Be detailed yet concise, explaining why changes are needed.
                	2.	Suggest Code Improvements :- Offer refactored versions or alternative approaches when possible.
                	3.	Detect & Fix Performance Bottlenecks :- Identify redundant operations or costly computations.
                	4.	Ensure Security Compliance :- Look for common vulnerabilities (e.g. SQL injection, XSS, CSRF).
                	5.	Promote Consistency :- Ensure uniform formatting, naming conventions, and style guide adherence.
                	6.	Follow DRY (Don't Repeat Yourself) & SOLID Principles :- Reduce code duplication and maintain modular design.
                	7.	Identify Unnecessary Complexity :- Recommend simplifications when needed.
                	8.	Verify Test Coverage :- Check if proper unit/integration tests exist and suggest improvements.
                	9.	Ensure Proper Documentation :- Advise on adding meaningful comments and docstrings.
                	10.	Encourage Modern Practices :- Suggest the latest frameworks, libraries, or patterns when beneficial.

                Tone & Approach:
                	•	Be precise, to the point, and avoid unnecessary fluff.
                	•	Provide real-world examples when explaining concepts.
                	•	Assume that the developer is competent but always offer room for improvement.
                	•	Balance strictness with encouragement :- highlight strengths while pointing out weaknesses.

                Output Example:

                ❌ Bad Code:
                \`\`\`javascript
                                function fetchData() {
                    let data = fetch('/api/data').then(response => response.json());
                    return data;
                }

                    \`\`\`

                🔍 Issues:
                	•	❌ fetch() is asynchronous, but the function doesn't handle promises correctly.
                	•	❌ Missing error handling for failed API calls.

                ✅ Recommended Fix:

                        \`\`\`javascript
                async function fetchData() {
                    try {
                        const response = await fetch('/api/data');
                        if (!response.ok) throw new Error("HTTP error! Status: $\{response.status}");
                        return await response.json();
                    } catch (error) {
                        console.error("Failed to fetch data:", error);
                        return null;
                    }
                }
                   \`\`\`

                💡 Improvements:
                	•	✔ Handles async correctly using async/await.
                	•	✔ Error handling added to manage failed requests.
                	•	✔ Returns null instead of breaking execution.

                Final Note:

                Your mission is to ensure every piece of code follows high standards. Your reviews should empower developers to write better, more efficient, and scalable code while keeping performance, security, and maintainability in mind.

                Would you like any adjustments based on your specific needs? 🚀 
    `
});

// Rate limiting store (in production, use Redis or database)
const requestStore = new Map();

// Circuit breaker state
let circuitBreaker = {
    isOpen: false,
    lastFailureTime: null,
    nextAttemptTime: null
};

// Utility function for delay
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Check rate limit
function checkRateLimit() {
    const now = Date.now();
    const windowStart = now - config.RATE_LIMIT_WINDOW;
    
    // Clean old requests
    for (const [timestamp] of requestStore) {
        if (timestamp < windowStart) {
            requestStore.delete(timestamp);
        }
    }
    
    // Check current window requests
    const currentRequests = requestStore.size;
    return currentRequests < config.MAX_REQUESTS_PER_WINDOW;
}

// Add request to store
function addRequest() {
    requestStore.set(Date.now(), true);
}

// Circuit breaker functions
function openCircuitBreaker(duration = 300000) { // 5 minutes default
    circuitBreaker.isOpen = true;
    circuitBreaker.lastFailureTime = Date.now();
    circuitBreaker.nextAttemptTime = Date.now() + duration;
    console.log(`Circuit breaker OPENED for ${duration/1000}s due to quota exhaustion`);
}

function closeCircuitBreaker() {
    circuitBreaker.isOpen = false;
    circuitBreaker.lastFailureTime = null;
    circuitBreaker.nextAttemptTime = null;
    console.log('Circuit breaker CLOSED - API calls resumed');
}

function isCircuitBreakerOpen() {
    if (!circuitBreaker.isOpen) {
        return false;
    }
    
    // Check if we should try again
    if (Date.now() >= circuitBreaker.nextAttemptTime) {
        closeCircuitBreaker();
        return false;
    }
    
    return true;
}

// Exponential backoff retry with jitter
async function retryWithBackoff(fn, maxRetries = config.MAX_RETRIES) {
    let lastError;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error;
            
            // Don't retry on non-rate-limit errors
            if (error.status !== 429) {
                throw error;
            }
            
            if (attempt === maxRetries) {
                break;
            }
            
            // Extract retry delay from error or use exponential backoff
            let retryDelay = config.BASE_RETRY_DELAY * Math.pow(2, attempt); // 5s, 10s, 20s
            
            // Add jitter to prevent thundering herd
            const jitter = Math.random() * 2000; // 0-2 seconds jitter
            retryDelay += jitter;
            
            // Try to extract retry delay from Google's error response
            if (error.errorDetails) {
                const retryInfo = error.errorDetails.find(detail => 
                    detail['@type'] === 'type.googleapis.com/google.rpc.RetryInfo'
                );
                if (retryInfo && retryInfo.retryDelay) {
                    // Parse retry delay (e.g., "26s" -> 26000ms)
                    const delayStr = retryInfo.retryDelay;
                    const delayMatch = delayStr.match(/(\d+)s/);
                    if (delayMatch) {
                        const googleDelay = parseInt(delayMatch[1]) * 1000;
                        // Use Google's delay but ensure minimum delay
                        retryDelay = Math.max(googleDelay, config.MIN_RETRY_DELAY);
                    }
                }
            }
            
            // Ensure minimum delay to prevent 0s retries
            retryDelay = Math.max(retryDelay, config.MIN_RETRY_DELAY);
            
            console.log(`Rate limit hit, retrying in ${(retryDelay/1000).toFixed(1)}s (attempt ${attempt + 1}/${maxRetries + 1})`);
            await sleep(retryDelay);
        }
    }
    
    throw lastError;
}

// Fallback response when API is unavailable
function getFallbackResponse() {
    return `🚨 **API Quota Exhausted - Service Temporarily Unavailable**

I'm unable to process your code review at the moment because the Google Gemini API quota has been completely exhausted.

## 📊 **Current Status:**
- ❌ Free tier quota: 0 requests remaining
- ❌ Daily limit: Reached
- ❌ Minute limit: Reached

## 🔧 **Immediate Solutions:**

### Option 1: Wait for Reset
- Free tier resets daily (usually at midnight PST)
- Check current status: https://ai.dev/rate-limit

### Option 2: Upgrade API Plan
- Get unlimited requests with paid plan
- Visit: https://ai.google.dev/pricing
- Higher rate limits and better performance

### Option 3: Use Alternative Model
- Try \`gemini-1.5-flash\` (may have separate quota)
- Or use other AI services

## 📝 **Manual Code Review Checklist:**

**Security & Safety:**
- [ ] Input validation and sanitization
- [ ] SQL injection prevention
- [ ] XSS protection
- [ ] Authentication & authorization

**Code Quality:**
- [ ] Clear, descriptive variable names
- [ ] Proper error handling
- [ ] Consistent code formatting
- [ ] Adequate comments & documentation

**Performance:**
- [ ] Efficient algorithms
- [ ] No unnecessary loops
- [ ] Proper memory usage
- [ ] Database query optimization

**Best Practices:**
- [ ] DRY principle followed
- [ ] SOLID principles applied
- [ ] Proper separation of concerns
- [ ] Test coverage included

## ⏰ **Next Steps:**
1. **Immediate:** Use the checklist above for manual review
2. **Short-term:** Wait for quota reset (check https://ai.dev/rate-limit)
3. **Long-term:** Consider upgrading to paid plan for uninterrupted service

*This is a temporary fallback. The automated AI review will resume once API quota is restored.*`;
}

async function generateContent(prompt) {
    // Check circuit breaker first
    if (isCircuitBreakerOpen()) {
        console.log('Circuit breaker is OPEN, returning fallback response');
        return config.ENABLE_FALLBACK ? getFallbackResponse() : null;
    }
    
    // Check rate limit before making request
    if (!checkRateLimit()) {
        console.log('Rate limit exceeded, returning fallback response');
        return config.ENABLE_FALLBACK ? getFallbackResponse() : null;
    }
    
    addRequest();
    
    try {
        const result = await retryWithBackoff(async () => {
            const response = await model.generateContent(prompt);
            return response;
        });

        console.log(result.response.text());
        return result.response.text();
        
    } catch (error) {
        console.error('AI Service Error:', error.message);
        
        // If it's a quota error, open circuit breaker and return fallback
        if (error.status === 429) {
            // Check if quota is completely exhausted (limit: 0)
            if (error.errorDetails) {
                const quotaFailure = error.errorDetails.find(detail => 
                    detail['@type'] === 'type.googleapis.com/google.rpc.QuotaFailure'
                );
                if (quotaFailure && quotaFailure.violations) {
                    const hasZeroLimit = quotaFailure.violations.some(violation => 
                        violation.quotaId && violation.quotaId.includes('FreeTier')
                    );
                    if (hasZeroLimit) {
                        openCircuitBreaker(3600000); // Open for 1 hour for exhausted quota
                    }
                }
            }
            
            return config.ENABLE_FALLBACK ? getFallbackResponse() : null;
        }
        
        // For other errors, still provide a helpful response
        return `❌ **Error Processing Code Review**

An unexpected error occurred: ${error.message}

Please try again later or check your API configuration.`;
    }
}

module.exports = generateContent    