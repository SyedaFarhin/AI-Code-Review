const aiService = require("../services/ai.service")

module.exports.getReview = async (req, res) => {
    try {
        const code = req.body.code;

        if (!code) {
            return res.status(400).json({
                success: false,
                message: "Code is required for review"
            });
        }

        const response = await aiService(code);
        
        res.json({
            success: true,
            review: response
        });
        
    } catch (error) {
        console.error('Controller Error:', error);
        
        res.status(500).json({
            success: false,
            message: "Internal server error",
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// New endpoint to check service status
module.exports.getStatus = async (req, res) => {
    try {
        // This would require importing the circuit breaker state
        // For now, return basic status
        res.json({
            success: true,
            status: "operational",
            message: "AI service is running",
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            status: "error",
            message: "Unable to check service status"
        });
    }
};