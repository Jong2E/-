// 아젠다 뷰를 관리하는 클래스
class AgendaManager {
    constructor() {
        this.currentUser = null;
        this.events = [];
        this.filterDays = 7; // 기본 7일
        
        // DOM 요소들
        this.agendaList = document.getElementById('agendaList');
        this.agendaFilter = document.getElementById('agendaFilter');
        
        this.init();
    }

    init() {
        this.setupEventListeners();
    }

    setupEventListeners() {
        // 필터 변경
        if (this.agendaFilter) {
            this.agendaFilter.addEventListener('change', (e) => {
                this.filterDays = parseInt(e.target.value);
                this.renderAgenda();
            });
        }

        // 앱 준비 이벤트
        document.addEventListener('appReady', (e) => {
            this.currentUser = e.detail.username;
            this.loadEvents();
        });

        // 이벤트 업데이트 이벤트
        document.addEventListener('eventsUpdated', (e) => {
            this.events = e.detail.events;
            this.renderAgenda();
        });
    }

    // 이벤트 로드
    async loadEvents() {
        if (!this.currentUser) return;

        try {
            const response = await api.getEvents(this.currentUser);
            if (response.success) {
                this.events = response.events || [];
                this.renderAgenda();
            }
        } catch (error) {
            console.error('Error loading events for agenda:', error);
            ErrorHandler.show('아젠다 로드 중 오류가 발생했습니다.');
        }
    }

    // 아젠다 렌더링
    renderAgenda() {
        if (!this.agendaList) return;

        const filteredEvents = this.getFilteredEvents();
        
        if (filteredEvents.length === 0) {
            this.agendaList.innerHTML = this.getEmptyState();
            return;
        }

        // 날짜별로 그룹화
        const eventsByDate = this.groupEventsByDate(filteredEvents);
        
        let html = '';
        Object.keys(eventsByDate).sort().forEach(date => {
            html += this.renderDateGroup(date, eventsByDate[date]);
        });

        this.agendaList.innerHTML = html;
    }

    // 필터된 이벤트 반환
    getFilteredEvents() {
        const today = new Date();
        const endDate = new Date();
        endDate.setDate(today.getDate() + this.filterDays);

        return this.events.filter(event => {
            const eventDate = new Date(event.date);
            return eventDate >= today && eventDate <= endDate;
        }).sort((a, b) => {
            // 날짜순, 시간순으로 정렬
            const dateCompare = new Date(a.date) - new Date(b.date);
            if (dateCompare !== 0) return dateCompare;
            
            // 같은 날짜면 시간순
            if (a.time && b.time) {
                return a.time.localeCompare(b.time);
            }
            if (a.time && !b.time) return -1;
            if (!a.time && b.time) return 1;
            
            return 0;
        });
    }

    // 날짜별로 이벤트 그룹화
    groupEventsByDate(events) {
        const groups = {};
        
        events.forEach(event => {
            const date = event.date;
            if (!groups[date]) {
                groups[date] = [];
            }
            groups[date].push(event);
        });
        
        return groups;
    }

    // 날짜 그룹 렌더링
    renderDateGroup(date, events) {
        const relativeDate = DateUtils.getRelativeDate(date);
        const weekday = new Date(date).toLocaleDateString('ko-KR', { weekday: 'short' });
        const isToday = DateUtils.isToday(date);
        
        let html = `
            <div class="agenda-date-group ${isToday ? 'today' : ''}">
                <div class="date-header">
                    <div class="date-info">
                        <span class="date-main">${relativeDate}</span>
                        <span class="date-detail">${DateUtils.formatDate(date, 'MM/DD')} (${weekday})</span>
                    </div>
                    <div class="event-count">
                        <i class="fas fa-calendar-check"></i> ${events.length}개 일정
                    </div>
                </div>
                <div class="date-events">
        `;
        
        events.forEach(event => {
            html += this.renderAgendaEvent(event);
        });
        
        html += `
                </div>
            </div>
        `;
        
        return html;
    }

    // 아젠다 이벤트 렌더링
    renderAgendaEvent(event) {
        const timeDisplay = event.time ? DateUtils.formatTime(event.time) : '하루 종일';
        const endTimeDisplay = event.endTime ? ` ~ ${DateUtils.formatTime(event.endTime)}` : '';
        
        return `
            <div class="agenda-event-item priority-${event.priority} category-${event.category}" 
                 data-event-id="${event.id}" onclick="window.agendaManager.showEventDetails('${event.id}')">
                <div class="event-time-badge">
                    <i class="fas ${this.getTimeIcon(event)}"></i>
                    <span>${timeDisplay}${endTimeDisplay}</span>
                </div>
                <div class="event-content">
                    <div class="event-header">
                        <h4 class="event-title">${event.title}</h4>
                        <div class="event-badges">
                            <span class="category-badge category-${event.category}">
                                ${this.getCategoryLabel(event.category)}
                            </span>
                            ${event.priority !== 'medium' ? 
                                `<span class="priority-badge priority-${event.priority}">
                                    ${this.getPriorityLabel(event.priority)}
                                </span>` : ''
                            }
                        </div>
                    </div>
                    ${event.description ? 
                        `<div class="event-description">${this.truncateText(event.description, 100)}</div>` : 
                        ''
                    }
                </div>
                <div class="event-actions">
                    <button class="action-btn edit-btn" onclick="event.stopPropagation(); window.agendaManager.editEvent('${event.id}')" title="수정">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="action-btn delete-btn" onclick="event.stopPropagation(); window.agendaManager.deleteEvent('${event.id}')" title="삭제">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }

    // 시간 아이콘 반환
    getTimeIcon(event) {
        if (!event.time) return 'fa-clock';
        
        const hour = parseInt(event.time.split(':')[0]);
        
        if (hour >= 6 && hour < 12) return 'fa-sun'; // 오전
        if (hour >= 12 && hour < 18) return 'fa-sun'; // 오후
        if (hour >= 18 && hour < 22) return 'fa-moon'; // 저녁
        
        return 'fa-moon'; // 밤
    }

    // 텍스트 자르기
    truncateText(text, maxLength) {
        return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
    }

    // 카테고리 라벨
    getCategoryLabel(category) {
        const labels = {
            'work': '업무',
            'personal': '개인',
            'health': '건강',
            'meeting': '회의',
            'study': '공부',
            'travel': '여행',
            'other': '기타'
        };
        return labels[category] || category;
    }

    // 우선순위 라벨
    getPriorityLabel(priority) {
        const labels = {
            'high': '높음',
            'medium': '보통',
            'low': '낮음'
        };
        return labels[priority] || priority;
    }

    // 빈 상태 표시
    getEmptyState() {
        const periodText = this.filterDays === 7 ? '다음 7일' : 
                          this.filterDays === 14 ? '다음 2주' : 
                          '다음 30일';
        
        return `
            <div class="agenda-empty">
                <div class="empty-icon">
                    <i class="fas fa-calendar-times"></i>
                </div>
                <div class="empty-text">
                    <h3>${periodText} 동안 예정된 일정이 없습니다</h3>
                    <p>AI에게 말해서 새로운 일정을 추가해보세요!</p>
                </div>
                <div class="empty-actions">
                    <button class="btn btn-primary" onclick="window.agendaManager.focusAIInput()">
                        <i class="fas fa-plus"></i> 일정 추가하기
                    </button>
                </div>
            </div>
        `;
    }

    // AI 입력에 포커스
    focusAIInput() {
        if (window.aiManager && window.aiManager.aiInput) {
            window.aiManager.aiInput.focus();
            
            // AI 입력 섹션으로 스크롤
            const aiSection = document.querySelector('.ai-input-section');
            if (aiSection) {
                aiSection.scrollIntoView({ behavior: 'smooth' });
            }
        }
    }

    // 이벤트 상세 보기
    showEventDetails(eventId) {
        const event = this.events.find(e => e.id === eventId);
        if (!event) {
            ErrorHandler.show('이벤트를 찾을 수 없습니다.');
            return;
        }

        // 캘린더 매니저의 상세 보기 재사용
        if (window.calendarManager) {
            window.calendarManager.showEventDetails(event);
        }
    }

    // 이벤트 수정
    editEvent(eventId) {
        const event = this.events.find(e => e.id === eventId);
        if (!event) {
            ErrorHandler.show('이벤트를 찾을 수 없습니다.');
            return;
        }

        // AI 입력에 수정 명령어 미리 입력
        if (window.aiManager && window.aiManager.aiInput) {
            window.aiManager.aiInput.value = `"${event.title}" 일정을 `;
            window.aiManager.aiInput.focus();
            
            // 커서를 끝으로 이동
            const input = window.aiManager.aiInput;
            input.setSelectionRange(input.value.length, input.value.length);
        }
        
        this.focusAIInput();
    }

    // 이벤트 삭제
    async deleteEvent(eventId) {
        const event = this.events.find(e => e.id === eventId);
        if (!event) {
            ErrorHandler.show('이벤트를 찾을 수 없습니다.');
            return;
        }
        
        if (!confirm(`"${event.title}" 일정을 삭제하시겠습니까?`)) {
            return;
        }
        
        try {
            const response = await api.deleteEvent(this.currentUser, eventId);
            if (response.success) {
                ErrorHandler.success('일정이 삭제되었습니다.');
                this.loadEvents(); // 새로고침
            } else {
                ErrorHandler.show(response.message || '일정 삭제에 실패했습니다.');
            }
        } catch (error) {
            ErrorHandler.show('일정 삭제 중 오류가 발생했습니다.');
        }
    }

    // 특정 날짜로 이동 (캘린더 뷰로)
    goToDate(date) {
        // 캘린더 뷰로 전환
        document.querySelector('[data-view="calendar"]').click();
        
        // 캘린더에서 해당 날짜 선택
        if (window.calendarManager) {
            window.calendarManager.currentDate = new Date(date);
            window.calendarManager.renderCalendar();
            setTimeout(() => {
                window.calendarManager.selectDate(date);
            }, 100);
        }
    }

    // 필터 업데이트
    updateFilter(days) {
        this.filterDays = days;
        if (this.agendaFilter) {
            this.agendaFilter.value = days.toString();
        }
        this.renderAgenda();
    }

    // 오늘 일정만 표시
    showTodayOnly() {
        this.updateFilter(1);
    }

    // 이번 주 일정만 표시
    showThisWeek() {
        this.updateFilter(7);
    }

    // 다음 달 일정까지 표시
    showNextMonth() {
        this.updateFilter(30);
    }
}

// 아젠다 관련 CSS 스타일
const agendaStyles = `
    .agenda-date-group {
        margin-bottom: 25px;
        border-radius: 12px;
        overflow: hidden;
        background: white;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }
    
    .agenda-date-group.today {
        border: 2px solid #667eea;
        box-shadow: 0 4px 16px rgba(102, 126, 234, 0.15);
    }
    
    .date-header {
        background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
        padding: 15px 20px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 1px solid #dee2e6;
    }
    
    .agenda-date-group.today .date-header {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
    }
    
    .date-info {
        display: flex;
        align-items: center;
        gap: 12px;
    }
    
    .date-main {
        font-size: 18px;
        font-weight: 700;
    }
    
    .date-detail {
        font-size: 14px;
        opacity: 0.8;
    }
    
    .event-count {
        font-size: 14px;
        opacity: 0.9;
        display: flex;
        align-items: center;
        gap: 6px;
    }
    
    .date-events {
        padding: 0;
    }
    
    .agenda-event-item {
        display: flex;
        align-items: center;
        padding: 20px;
        border-bottom: 1px solid #f1f3f4;
        cursor: pointer;
        transition: all 0.3s ease;
        position: relative;
    }
    
    .agenda-event-item:last-child {
        border-bottom: none;
    }
    
    .agenda-event-item:hover {
        background: #f8f9fa;
        transform: translateX(5px);
    }
    
    .agenda-event-item.priority-high {
        border-left: 4px solid #dc3545;
    }
    
    .agenda-event-item.priority-low {
        border-left: 4px solid #28a745;
    }
    
    .event-time-badge {
        min-width: 120px;
        padding: 8px 12px;
        background: rgba(102, 126, 234, 0.1);
        border-radius: 8px;
        text-align: center;
        margin-right: 20px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
    }
    
    .event-time-badge i {
        color: #667eea;
        font-size: 16px;
    }
    
    .event-time-badge span {
        font-size: 12px;
        font-weight: 600;
        color: #333;
    }
    
    .event-content {
        flex: 1;
        min-width: 0;
    }
    
    .event-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 8px;
    }
    
    .event-title {
        font-size: 16px;
        font-weight: 600;
        color: #333;
        margin: 0;
        margin-right: 15px;
    }
    
    .event-badges {
        display: flex;
        gap: 6px;
        flex-shrink: 0;
    }
    
    .category-badge, .priority-badge {
        font-size: 10px;
        padding: 3px 8px;
        border-radius: 12px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }
    
    .event-description {
        color: #666;
        font-size: 14px;
        line-height: 1.4;
        margin-top: 8px;
    }
    
    .event-actions {
        display: flex;
        gap: 8px;
        opacity: 0;
        transition: opacity 0.3s ease;
    }
    
    .agenda-event-item:hover .event-actions {
        opacity: 1;
    }
    
    .action-btn {
        background: none;
        border: none;
        padding: 8px;
        border-radius: 6px;
        cursor: pointer;
        color: #666;
        transition: all 0.3s ease;
    }
    
    .action-btn:hover {
        background: rgba(102, 126, 234, 0.1);
        color: #667eea;
    }
    
    .action-btn.delete-btn:hover {
        background: rgba(220, 53, 69, 0.1);
        color: #dc3545;
    }
    
    .agenda-empty {
        text-align: center;
        padding: 60px 20px;
        color: #666;
    }
    
    .empty-icon {
        font-size: 64px;
        margin-bottom: 20px;
        opacity: 0.5;
    }
    
    .empty-text h3 {
        margin-bottom: 10px;
        color: #333;
    }
    
    .empty-text p {
        margin-bottom: 30px;
        font-size: 16px;
    }
    
    /* 카테고리별 색상 */
    .category-work { background: #e3f2fd; color: #1565c0; }
    .category-personal { background: #f3e5f5; color: #7b1fa2; }
    .category-health { background: #e8f5e8; color: #2e7d32; }
    .category-meeting { background: #fff3e0; color: #ef6c00; }
    .category-study { background: #fce4ec; color: #c2185b; }
    .category-travel { background: #e0f2f1; color: #00695c; }
    .category-other { background: #f5f5f5; color: #616161; }
    
    /* 우선순위별 색상 */
    .priority-high { background: #ffebee; color: #d32f2f; }
    .priority-medium { background: #fff8e1; color: #f57c00; }
    .priority-low { background: #e8f5e8; color: #388e3c; }
    
    /* 반응형 */
    @media (max-width: 768px) {
        .agenda-event-item {
            flex-direction: column;
            align-items: flex-start;
            gap: 15px;
        }
        
        .event-time-badge {
            margin-right: 0;
            align-self: stretch;
            min-width: auto;
        }
        
        .event-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 8px;
        }
        
        .event-badges {
            align-self: flex-start;
        }
        
        .event-actions {
            position: absolute;
            top: 15px;
            right: 15px;
            opacity: 1;
        }
    }
`;

// 아젠다 스타일 주입
if (!document.getElementById('agendaStyles')) {
    const style = document.createElement('style');
    style.id = 'agendaStyles';
    style.textContent = agendaStyles;
    document.head.appendChild(style);
}

// 전역 아젠다 매니저 인스턴스 생성
document.addEventListener('DOMContentLoaded', () => {
    window.agendaManager = new AgendaManager();
});