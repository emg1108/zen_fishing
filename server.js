const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'data', 'users.json');

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('.')); // Serve static files from current directory

// Ensure data directory exists
if (!fs.existsSync(path.join(__dirname, 'data'))) {
    fs.mkdirSync(path.join(__dirname, 'data'));
}

// Ensure data file exists
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({}));
}

// Helper to read data
function readData() {
    try {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        return {};
    }
}

// Helper to write data
function writeData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// API Endpoints

// GET /api/progress/:userId
app.get('/api/progress/:userId', (req, res) => {
    const userId = req.params.userId;
    const data = readData();

    if (data[userId]) {
        res.json(data[userId]);
    } else {
        // Return default data if user doesn't exist
        res.json(null);
    }
});

// POST /api/progress/:userId
app.post('/api/progress/:userId', (req, res) => {
    const userId = req.params.userId;
    const userData = req.body;

    const data = readData();
    data[userId] = userData;
    writeData(data);

    res.json({ success: true, message: 'Progress saved' });
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
