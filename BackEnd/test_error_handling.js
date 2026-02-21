// Test script for AI service error handling
const aiService = require('./src/services/ai.service');

async function testErrorHandling() {
    console.log('Testing AI Service Error Handling...\n');
    
    // Test 1: Normal operation (if quota allows)
    console.log('=== Test 1: Normal Request ===');
    try {
        const testCode = `
function test() {
    console.log('Hello World');
    return true;
}
        `.trim();
        
        const result = await aiService(testCode);
        console.log('✅ Success: Response received');
        console.log('Response length:', result.length, 'characters');
    } catch (error) {
        console.log('❌ Error:', error.message);
    }
    
    // Test 2: Empty code (validation)
    console.log('\n=== Test 2: Empty Code Validation ===');
    try {
        const result = await aiService('');
        console.log('Result:', result ? 'Received' : 'Null');
    } catch (error) {
        console.log('❌ Error:', error.message);
    }
    
    // Test 3: Multiple rapid requests (rate limiting)
    console.log('\n=== Test 3: Rate Limiting Test ===');
    for (let i = 1; i <= 12; i++) {
        try {
            const testCode = `function test${i}() { return ${i}; }`;
            const result = await aiService(testCode);
            console.log(`Request ${i}: ✅ Success (${result.length} chars)`);
        } catch (error) {
            console.log(`Request ${i}: ❌ Error - ${error.message}`);
        }
        
        // Small delay between requests
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    console.log('\n=== Test Complete ===');
    console.log('Check the logs above for rate limiting and fallback behavior.');
}

testErrorHandling().catch(console.error);
