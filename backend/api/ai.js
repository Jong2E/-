const express = require('express');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// Gemini AI 초기화
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// AI 프롬프트 템플릿
const SYSTEM_PROMPT = `당신은 한국어 일정 관리 AI 어시스턴트입니다. 
사용자의 자연어 요청을 분석하여 다음과 같은 JSON 형식으로 응답해주세요:

{
  "action": "add|edit|delete|view|search",
  "success": true/false,
  "message": "사용자에게 보여줄 친근한 메시지",
  "event": {
    "id": "고유ID (편집/삭제시에만)",
    "title": "일정 제목",
    "date": "YYYY-MM-DD",
    "time": "HH:MM",
    "endTime": "HH:MM (선택사항)",
    "description": "상세 설명 (선택사항)",
    "category": "work|personal|health|meeting|etc",
    "priority": "high|medium|low",
    "reminder": "15분전|30분전|1시간전|1일전"
  },
  "query": "검색/조회 요청시 필터 조건"
}

예시:
- "내일 오후 3시에 치과 예약" → add 액션으로 일정 추가
- "다음 주 화요일 회의 취소해줘" → delete 액션
- "이번 주 일정 보여줘" → view 액션
- "회의 시간 4시로 변경해줘" → edit 액션

오늘 날짜: ${new Date().toISOString().split('T')[0]}
현재 시간: ${new Date().toLocaleTimeString('ko-KR')}

상대적 날짜 표현 처리:
- "오늘" = 현재 날짜
- "내일" = 현재 날짜 + 1일
- "모레" = 현재 날짜 + 2일  
- "다음 주 월요일" = 다음 주 첫 번째 월요일
- "이번 주" = 현재 주 (월~일)

항상 친근하고 도움이 되는 톤으로 응답하세요.`;

// 사용자 데이터 파일 경로 생성
const getUserDataPath = (username) => {
    return path.join(__dirname, '../data', `${username}_events.json`);
};

// 사용자 이벤트 로드
const loadUserEvents = async (username) => {
    try {
        const filePath = getUserDataPath(username);
        const data = await fs.readFile(filePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        // 파일이 없으면 빈 배열 반환
        return [];
    }
};

// 사용자 이벤트 저장
const saveUserEvents = async (username, events) => {
    try {
        const filePath = getUserDataPath(username);
        await fs.writeFile(filePath, JSON.stringify(events, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error('Error saving events:', error);
        return false;
    }
};

// 날짜 유틸리티 함수들
const getRelativeDate = (dateString) => {
    const today = new Date();
    const date = new Date(dateString);
    
    if (dateString === '오늘') {
        return today.toISOString().split('T')[0];
    } else if (dateString === '내일') {
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);
        return tomorrow.toISOString().split('T')[0];
    } else if (dateString === '모레') {
        const dayAfterTomorrow = new Date(today);
        dayAfterTomorrow.setDate(today.getDate() + 2);
        return dayAfterTomorrow.toISOString().split('T')[0];
    }
    
    return dateString;
};

// AI 요청 처리
router.post('/process', async (req, res) => {
    try {
        const { message, username } = req.body;
        
        if (!message || !username) {
            return res.status(400).json({
                success: false,
                message: '메시지와 사용자명이 필요합니다.'
            });
        }

        if (!process.env.GEMINI_API_KEY) {
            return res.status(500).json({
                success: false,
                message: 'Gemini API 키가 설정되지 않았습니다.'
            });
        }

        // 현재 사용자의 이벤트 로드
        const currentEvents = await loadUserEvents(username);
        
        // AI 모델에 컨텍스트 제공
        const contextualPrompt = `${SYSTEM_PROMPT}

현재 사용자(${username})의 기존 일정들:
${JSON.stringify(currentEvents, null, 2)}

사용자 요청: "${message}"

위의 요청을 분석하여 적절한 JSON 응답을 생성해주세요.`;

        const model = genAI.getGenerativeModel({ model: "gemini-pro" });
        const result = await model.generateContent(contextualPrompt);
        const response = await result.response;
        const aiResponseText = response.text();
        
        // JSON 응답 파싱
        let aiResponse;
        try {
            // ```json 태그 제거
            const cleanResponse = aiResponseText.replace(/```json\n?|\n?```/g, '').trim();
            aiResponse = JSON.parse(cleanResponse);
        } catch (parseError) {
            console.error('AI Response parsing error:', parseError);
            return res.status(500).json({
                success: false,
                message: 'AI 응답을 처리하는 중 오류가 발생했습니다.',
                debug: aiResponseText
            });
        }

        // 액션에 따른 처리
        let updatedEvents = [...currentEvents];
        
        switch (aiResponse.action) {
            case 'add':
                if (aiResponse.event) {
                    const newEvent = {
                        ...aiResponse.event,
                        id: uuidv4(),
                        createdAt: new Date().toISOString(),
                        updatedAt: new Date().toISOString()
                    };
                    
                    // 상대적 날짜 처리
                    if (newEvent.date) {
                        newEvent.date = getRelativeDate(newEvent.date);
                    }
                    
                    updatedEvents.push(newEvent);
                    await saveUserEvents(username, updatedEvents);
                    aiResponse.success = true;
                }
                break;
                
            case 'edit':
                if (aiResponse.event && aiResponse.event.id) {
                    const eventIndex = updatedEvents.findIndex(e => e.id === aiResponse.event.id);
                    if (eventIndex > -1) {
                        updatedEvents[eventIndex] = {
                            ...updatedEvents[eventIndex],
                            ...aiResponse.event,
                            updatedAt: new Date().toISOString()
                        };
                        await saveUserEvents(username, updatedEvents);
                        aiResponse.success = true;
                    }
                } else {
                    // ID가 없는 경우 제목으로 검색
                    const eventToEdit = updatedEvents.find(e => 
                        e.title.toLowerCase().includes(aiResponse.event?.title?.toLowerCase() || '')
                    );
                    if (eventToEdit) {
                        Object.assign(eventToEdit, aiResponse.event, { 
                            updatedAt: new Date().toISOString() 
                        });
                        await saveUserEvents(username, updatedEvents);
                        aiResponse.success = true;
                    }
                }
                break;
                
            case 'delete':
                if (aiResponse.event && aiResponse.event.id) {
                    updatedEvents = updatedEvents.filter(e => e.id !== aiResponse.event.id);
                } else if (aiResponse.event && aiResponse.event.title) {
                    // 제목으로 검색해서 삭제
                    updatedEvents = updatedEvents.filter(e => 
                        !e.title.toLowerCase().includes(aiResponse.event.title.toLowerCase())
                    );
                }
                await saveUserEvents(username, updatedEvents);
                aiResponse.success = true;
                break;
                
            case 'view':
            case 'search':
                // 조회/검색은 별도 처리 불필요 (프론트엔드에서 처리)
                aiResponse.events = updatedEvents;
                aiResponse.success = true;
                break;
        }

        res.json({
            success: true,
            aiResponse,
            events: updatedEvents
        });

    } catch (error) {
        console.error('AI Processing Error:', error);
        res.status(500).json({
            success: false,
            message: 'AI 처리 중 오류가 발생했습니다.',
            error: error.message
        });
    }
});

// AI 기능 테스트 엔드포인트
router.get('/test', async (req, res) => {
    try {
        if (!process.env.GEMINI_API_KEY) {
            return res.json({
                success: false,
                message: 'Gemini API key not configured'
            });
        }

        const model = genAI.getGenerativeModel({ model: "gemini-pro" });
        const result = await model.generateContent("안녕하세요! 간단한 테스트 메시지입니다.");
        const response = await result.response;
        
        res.json({
            success: true,
            message: 'Gemini AI connection successful',
            response: response.text()
        });
    } catch (error) {
        res.json({
            success: false,
            message: 'Gemini AI connection failed',
            error: error.message
        });
    }
});

module.exports = router;