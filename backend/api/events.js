const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// 사용자 데이터 파일 경로 생성
const getUserEventsPath = (username) => {
    return path.join(__dirname, '../data', `${username}_events.json`);
};

// 사용자 이벤트 로드
const loadUserEvents = async (username) => {
    try {
        const filePath = getUserEventsPath(username);
        const data = await fs.readFile(filePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        return [];
    }
};

// 사용자 이벤트 저장
const saveUserEvents = async (username, events) => {
    try {
        const filePath = getUserEventsPath(username);
        await fs.writeFile(filePath, JSON.stringify(events, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error('Error saving events:', error);
        return false;
    }
};

// 이벤트 검증 함수
const validateEvent = (event) => {
    const errors = [];
    
    if (!event.title || event.title.trim().length === 0) {
        errors.push('제목은 필수입니다.');
    }
    
    if (!event.date) {
        errors.push('날짜는 필수입니다.');
    } else {
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(event.date)) {
            errors.push('날짜 형식이 올바르지 않습니다. (YYYY-MM-DD)');
        }
    }
    
    if (event.time) {
        const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
        if (!timeRegex.test(event.time)) {
            errors.push('시간 형식이 올바르지 않습니다. (HH:MM)');
        }
    }
    
    if (event.endTime) {
        const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
        if (!timeRegex.test(event.endTime)) {
            errors.push('종료 시간 형식이 올바르지 않습니다. (HH:MM)');
        }
        
        if (event.time && event.endTime <= event.time) {
            errors.push('종료 시간은 시작 시간보다 늦어야 합니다.');
        }
    }
    
    const validCategories = ['work', 'personal', 'health', 'meeting', 'study', 'travel', 'other'];
    if (event.category && !validCategories.includes(event.category)) {
        errors.push('유효하지 않은 카테고리입니다.');
    }
    
    const validPriorities = ['high', 'medium', 'low'];
    if (event.priority && !validPriorities.includes(event.priority)) {
        errors.push('유효하지 않은 우선순위입니다.');
    }
    
    return errors;
};

// 날짜 범위 필터 함수
const filterEventsByDateRange = (events, startDate, endDate) => {
    return events.filter(event => {
        const eventDate = new Date(event.date);
        const start = startDate ? new Date(startDate) : new Date('1900-01-01');
        const end = endDate ? new Date(endDate) : new Date('2100-12-31');
        
        return eventDate >= start && eventDate <= end;
    });
};

// 검색 필터 함수
const searchEvents = (events, query) => {
    if (!query) return events;
    
    const searchTerm = query.toLowerCase();
    return events.filter(event => 
        event.title.toLowerCase().includes(searchTerm) ||
        (event.description && event.description.toLowerCase().includes(searchTerm)) ||
        event.category.toLowerCase().includes(searchTerm)
    );
};

// 모든 이벤트 조회
router.get('/:username', async (req, res) => {
    try {
        const { username } = req.params;
        const { startDate, endDate, category, priority, search } = req.query;
        
        let events = await loadUserEvents(username);
        
        // 날짜 범위 필터
        if (startDate || endDate) {
            events = filterEventsByDateRange(events, startDate, endDate);
        }
        
        // 카테고리 필터
        if (category) {
            events = events.filter(event => event.category === category);
        }
        
        // 우선순위 필터
        if (priority) {
            events = events.filter(event => event.priority === priority);
        }
        
        // 검색 필터
        if (search) {
            events = searchEvents(events, search);
        }
        
        // 날짜 및 시간순 정렬
        events.sort((a, b) => {
            const dateA = new Date(`${a.date} ${a.time || '00:00'}`);
            const dateB = new Date(`${b.date} ${b.time || '00:00'}`);
            return dateA - dateB;
        });
        
        res.json({
            success: true,
            events,
            total: events.length,
            filters: {
                startDate,
                endDate,
                category,
                priority,
                search
            }
        });
        
    } catch (error) {
        console.error('Error loading events:', error);
        res.status(500).json({
            success: false,
            message: '이벤트 조회 중 오류가 발생했습니다.'
        });
    }
});

// 특정 이벤트 조회
router.get('/:username/:eventId', async (req, res) => {
    try {
        const { username, eventId } = req.params;
        
        const events = await loadUserEvents(username);
        const event = events.find(e => e.id === eventId);
        
        if (!event) {
            return res.status(404).json({
                success: false,
                message: '이벤트를 찾을 수 없습니다.'
            });
        }
        
        res.json({
            success: true,
            event
        });
        
    } catch (error) {
        console.error('Error loading event:', error);
        res.status(500).json({
            success: false,
            message: '이벤트 조회 중 오류가 발생했습니다.'
        });
    }
});

// 새 이벤트 추가
router.post('/:username', async (req, res) => {
    try {
        const { username } = req.params;
        const eventData = req.body;
        
        // 이벤트 데이터 검증
        const validationErrors = validateEvent(eventData);
        if (validationErrors.length > 0) {
            return res.status(400).json({
                success: false,
                message: '이벤트 데이터가 유효하지 않습니다.',
                errors: validationErrors
            });
        }
        
        // 새 이벤트 생성
        const newEvent = {
            id: uuidv4(),
            title: eventData.title.trim(),
            date: eventData.date,
            time: eventData.time || null,
            endTime: eventData.endTime || null,
            description: eventData.description?.trim() || null,
            category: eventData.category || 'other',
            priority: eventData.priority || 'medium',
            reminder: eventData.reminder || null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        // 기존 이벤트 로드 및 새 이벤트 추가
        const events = await loadUserEvents(username);
        events.push(newEvent);
        
        // 저장
        const saved = await saveUserEvents(username, events);
        if (!saved) {
            return res.status(500).json({
                success: false,
                message: '이벤트 저장 중 오류가 발생했습니다.'
            });
        }
        
        res.status(201).json({
            success: true,
            message: '이벤트가 성공적으로 추가되었습니다.',
            event: newEvent
        });
        
    } catch (error) {
        console.error('Error creating event:', error);
        res.status(500).json({
            success: false,
            message: '이벤트 생성 중 오류가 발생했습니다.'
        });
    }
});

// 이벤트 수정
router.put('/:username/:eventId', async (req, res) => {
    try {
        const { username, eventId } = req.params;
        const updateData = req.body;
        
        // 기존 이벤트 로드
        const events = await loadUserEvents(username);
        const eventIndex = events.findIndex(e => e.id === eventId);
        
        if (eventIndex === -1) {
            return res.status(404).json({
                success: false,
                message: '이벤트를 찾을 수 없습니다.'
            });
        }
        
        // 업데이트 데이터 병합
        const updatedEvent = {
            ...events[eventIndex],
            ...updateData,
            id: eventId, // ID는 변경 불가
            updatedAt: new Date().toISOString()
        };
        
        // 업데이트된 이벤트 검증
        const validationErrors = validateEvent(updatedEvent);
        if (validationErrors.length > 0) {
            return res.status(400).json({
                success: false,
                message: '수정된 이벤트 데이터가 유효하지 않습니다.',
                errors: validationErrors
            });
        }
        
        // 이벤트 교체
        events[eventIndex] = updatedEvent;
        
        // 저장
        const saved = await saveUserEvents(username, events);
        if (!saved) {
            return res.status(500).json({
                success: false,
                message: '이벤트 수정 저장 중 오류가 발생했습니다.'
            });
        }
        
        res.json({
            success: true,
            message: '이벤트가 성공적으로 수정되었습니다.',
            event: updatedEvent
        });
        
    } catch (error) {
        console.error('Error updating event:', error);
        res.status(500).json({
            success: false,
            message: '이벤트 수정 중 오류가 발생했습니다.'
        });
    }
});

// 이벤트 삭제
router.delete('/:username/:eventId', async (req, res) => {
    try {
        const { username, eventId } = req.params;
        
        // 기존 이벤트 로드
        const events = await loadUserEvents(username);
        const eventIndex = events.findIndex(e => e.id === eventId);
        
        if (eventIndex === -1) {
            return res.status(404).json({
                success: false,
                message: '이벤트를 찾을 수 없습니다.'
            });
        }
        
        const deletedEvent = events[eventIndex];
        
        // 이벤트 제거
        events.splice(eventIndex, 1);
        
        // 저장
        const saved = await saveUserEvents(username, events);
        if (!saved) {
            return res.status(500).json({
                success: false,
                message: '이벤트 삭제 저장 중 오류가 발생했습니다.'
            });
        }
        
        res.json({
            success: true,
            message: '이벤트가 성공적으로 삭제되었습니다.',
            deletedEvent
        });
        
    } catch (error) {
        console.error('Error deleting event:', error);
        res.status(500).json({
            success: false,
            message: '이벤트 삭제 중 오류가 발생했습니다.'
        });
    }
});

// 이벤트 통계
router.get('/:username/stats/summary', async (req, res) => {
    try {
        const { username } = req.params;
        const events = await loadUserEvents(username);
        
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        const thisWeekStart = new Date(now.setDate(now.getDate() - now.getDay()));
        const thisWeekEnd = new Date(thisWeekStart);
        thisWeekEnd.setDate(thisWeekStart.getDate() + 6);
        
        const stats = {
            total: events.length,
            today: events.filter(e => e.date === today).length,
            thisWeek: events.filter(e => {
                const eventDate = new Date(e.date);
                return eventDate >= thisWeekStart && eventDate <= thisWeekEnd;
            }).length,
            upcoming: events.filter(e => new Date(e.date) > new Date(today)).length,
            byCategory: {},
            byPriority: {},
            past: events.filter(e => new Date(e.date) < new Date(today)).length
        };
        
        // 카테고리별 통계
        events.forEach(event => {
            stats.byCategory[event.category] = (stats.byCategory[event.category] || 0) + 1;
        });
        
        // 우선순위별 통계
        events.forEach(event => {
            stats.byPriority[event.priority] = (stats.byPriority[event.priority] || 0) + 1;
        });
        
        res.json({
            success: true,
            stats
        });
        
    } catch (error) {
        console.error('Error generating stats:', error);
        res.status(500).json({
            success: false,
            message: '통계 생성 중 오류가 발생했습니다.'
        });
    }
});

module.exports = router;