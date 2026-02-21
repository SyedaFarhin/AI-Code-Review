// Test the frontend-backend integration
const axios = require('axios');

async function testIntegration() {
    console.log('Testing Frontend-Backend Integration...\n');
    
    try {
        // Test the API endpoint
        const testCode = `
function testFunction() {
    console.log('Hello World');
    return true;
}
        `.trim();
        
        console.log('Sending request to backend...');
        const response = await axios.post('http://localhost:3000/ai/get-review', { code: testCode });
        
        console.log('Response structure:', {
            status: response.status,
            hasData: !!response.data,
            dataType: typeof response.data,
            isObject: typeof response.data === 'object',
            hasSuccess: response.data && 'success' in response.data,
            hasReview: response.data && 'review' in response.data
        });
        
        if (response.data && response.data.success && response.data.review) {
            console.log('✅ Success: Structured JSON response working');
            console.log('Review length:', response.data.review.length, 'characters');
            console.log('Review preview:', response.data.review.substring(0, 100) + '...');
        } else if (typeof response.data === 'string') {
            console.log('✅ Success: String response (backward compatibility)');
            console.log('Response length:', response.data.length, 'characters');
        } else {
            console.log('❌ Unexpected response format:', response.data);
        }
        
    } catch (error) {
        console.log('❌ Error:', error.message);
        if (error.response) {
            console.log('Status:', error.response.status);
            console.log('Data:', error.response.data);
        }
    }
}

testIntegration();
