const express = require('express');
const aiRoutes = require('./routes/ai.routes')
const cors = require('cors')
const path = require('path')

const app = express()

app.use(cors())

app.use(express.json())

// Serve static files from public directory
app.use(express.static(path.join(__dirname, '../public')))

app.get('/', (req, res) => {
    res.send('AI Code Review API - Status: <a href="/status.html">View Status Dashboard</a>')
})

app.use('/ai', aiRoutes)

module.exports = app