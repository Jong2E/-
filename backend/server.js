const express = require('express');
const cors = require('cors');
const path = require('path');
const bodyParser = require('body-parser');
require('dotenv').config();

// API 라우터들
const authRoutes = require('./api/auth');
const eventsRoutes = require('./api/events');
const aiRoutes = require('./api/ai');

const app = express();
const PORT = process.env.PORT || 3000;

// 미들웨어 설정
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// 정적 파일 서빙 (프론트엔드)
app.use(express.static(path.join(__dirname, '../frontend')));

// API 라우트
app.use('/api/auth', authRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/ai', aiRoutes);

// 기본 라우트 - SPA를 위해 모든 경로를 index.html로
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// 에러 핸들링 미들웨어
app.use((err, req, res, next) => {
    console.error('Server Error:', err);
    res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
    });
});

// 404 핸들링
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found'
    });
});

// 서버 시작
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Smart Calendar Server running on port ${PORT}`);
    console.log(`📱 Access the app at: http://localhost:${PORT}`);
    console.log(`🤖 Gemini AI integration: ${process.env.GEMINI_API_KEY ? '✅ Enabled' : '❌ Disabled (API key missing)'}`);
});

module.exports = app;