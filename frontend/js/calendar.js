// 캘린더 뷰를 관리하는 클래스
class CalendarManager {
    constructor() {
        this.currentDate = new Date();
        this.currentUser = null;
        this.events = [];
        
        // DOM 요소들
        this.calendarGrid = document.getElementById('calendar');
        this.currentMonthElement = document.getElementById('currentMonth');
        this.prevMonthBtn = document.getElementById('prevMonth');
        this.nextMonthBtn = document.getElementById('nextMonth');
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.createCalendarHeader();
    }

    setupEventListeners() {
        // 이전/다음 달 버튼
        if (this.prevMonthBtn) {
            this.prevMonthBtn.addEventListener('click', () => this.previousMonth());
        }
        
        if (this.nextMonthBtn) {
            this.nextMonthBtn.addEventListener('click', () => this.nextMonth());
        }

        // 앱 준비 이벤트
        document.addEventListener('appReady', (e) => {
            this.currentUser = e.detail.username;
            this.loadEvents();
        });

        // 이벤트 업데이트 이벤트
        document.addEventListener('eventsUpdated', (e) => {
            this.events = e.detail.events;
            this.renderCalendar();
        });

        // 키보드 단축키
        document.addEventListener('keydown', (e) => {
            if (e.target.tagName.toLowerCase() !== 'input' && e.target.tagName.toLowerCase() !== 'textarea') {
                if (e.key === 'ArrowLeft' && e.ctrlKey) {
                    e.preventDefault();
                    this.previousMonth();
                } else if (e.key === 'ArrowRight' && e.ctrlKey) {
                    e.preventDefault();
                    this.nextMonth();
                } else if (e.key === 'Home' && e.ctrlKey) {
                    e.preventDefault();
                    this.goToToday();
                }
            }
        });
    }

    // 캘린더 헤더 생성 (요일)
    createCalendarHeader() {
        if (!this.calendarGrid) return;
        
        const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
        
        // 기존 헤더 제거
        const existingHeader = this.calendarGrid.querySelector('.calendar-header-row');
        if (existingHeader) {
            existingHeader.remove();
        }
        
        const headerRow = document.createElement('div');
        headerRow.className = 'calendar-header-row';
        
        weekdays.forEach((day, index) => {
            const headerCell = document.createElement('div');
            headerCell.className = `calendar-header-cell ${index === 0 ? 'sunday' : ''} ${index === 6 ? 'saturday' : ''}`;
            headerCell.textContent = day;
            headerRow.appendChild(headerCell);
        });
        
        this.calendarGrid.appendChild(headerRow);
    }

    // 이벤트 로드
    async loadEvents() {
        if (!this.currentUser) return;

        try {
            const response = await api.getEvents(this.currentUser);
            if (response.success) {
                this.events = response.events || [];
                this.renderCalendar();
            }
        } catch (error) {
            console.error('Error loading events:', error);
            ErrorHandler.show('이벤트 로드 중 오류가 발생했습니다.');
        }
    }

    // 캘린더 렌더링
    renderCalendar() {
        if (!this.calendarGrid) return;

        // 현재 월 표시 업데이트
        this.updateCurrentMonthDisplay();

        // 기존 날짜 셀들 제거 (헤더는 유지)
        const existingCells = this.calendarGrid.querySelectorAll('.calendar-day');
        existingCells.forEach(cell => cell.remove());

        // 달력 생성
        const year = this.currentDate.getFullYear();
        const month = this.currentDate.getMonth();
        
        // 이번 달 첫 날과 마지막 날
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        
        // 첫 주 시작 날짜 (일요일부터 시작)
        const startDate = new Date(firstDay);
        startDate.setDate(startDate.getDate() - firstDay.getDay());
        
        // 마지막 주 끝 날짜
        const endDate = new Date(lastDay);
        endDate.setDate(endDate.getDate() + (6 - lastDay.getDay()));

        // 날짜 셀 생성
        const currentDate = new Date(startDate);
        while (currentDate <= endDate) {
            const dayCell = this.createDayCell(currentDate, month);
            this.calendarGrid.appendChild(dayCell);
            currentDate.setDate(currentDate.getDate() + 1);
        }
    }

    // 날짜 셀 생성
    createDayCell(date, currentMonth) {
        const dayCell = document.createElement('div');
        dayCell.className = 'calendar-day';
        
        const dateStr = DateUtils.formatDate(date);
        const isCurrentMonth = date.getMonth() === currentMonth;
        const isToday = DateUtils.isToday(dateStr);
        
        // CSS 클래스 추가
        if (!isCurrentMonth) {
            dayCell.classList.add('other-month');
        }
        if (isToday) {
            dayCell.classList.add('today');
        }
        
        // 날짜 번호
        const dayNumber = document.createElement('div');
        dayNumber.className = 'day-number';
        dayNumber.textContent = date.getDate();
        dayCell.appendChild(dayNumber);
        
        // 해당 날짜의 이벤트들
        const dayEvents = this.getEventsForDate(dateStr);
        const eventsContainer = document.createElement('div');
        eventsContainer.className = 'day-events';
        
        // 최대 3개의 이벤트만 표시
        const maxEvents = 3;
        dayEvents.slice(0, maxEvents).forEach(event => {
            const eventElement = this.createEventElement(event);
            eventsContainer.appendChild(eventElement);
        });
        
        // 더 많은 이벤트가 있으면 표시
        if (dayEvents.length > maxEvents) {
            const moreElement = document.createElement('div');
            moreElement.className = 'more-events';
            moreElement.textContent = `+${dayEvents.length - maxEvents} 더`;
            moreElement.addEventListener('click', (e) => {
                e.stopPropagation();
                this.showDayEvents(dateStr, dayEvents);
            });
            eventsContainer.appendChild(moreElement);
        }
        
        dayCell.appendChild(eventsContainer);
        
        // 날짜 셀 클릭 이벤트
        dayCell.addEventListener('click', () => {
            this.selectDate(dateStr);
        });
        
        // 데이터 속성 추가
        dayCell.dataset.date = dateStr;
        
        return dayCell;
    }

    // 이벤트 요소 생성
    createEventElement(event) {
        const eventElement = document.createElement('div');
        eventElement.className = `event-item priority-${event.priority} category-${event.category}`;
        
        // 시간 표시
        let timeText = '';
        if (event.time) {
            timeText = event.time.substring(0, 5); // HH:MM 형식
        }
        
        eventElement.innerHTML = `
            ${timeText ? `<span class="event-time">${timeText}</span>` : ''}
            <span class="event-title">${this.truncateText(event.title, 15)}</span>
        `;
        
        // 이벤트 클릭 처리
        eventElement.addEventListener('click', (e) => {
            e.stopPropagation();
            this.showEventDetails(event);
        });
        
        // 툴팁
        eventElement.title = `${event.title}${event.time ? ` (${DateUtils.formatTime(event.time)})` : ''}`;
        
        return eventElement;
    }

    // 특정 날짜의 이벤트들 반환
    getEventsForDate(date) {
        return this.events.filter(event => event.date === date)
                          .sort((a, b) => {
                              // 시간이 있는 이벤트를 먼저 정렬
                              if (a.time && !b.time) return -1;
                              if (!a.time && b.time) return 1;
                              if (a.time && b.time) {
                                  return a.time.localeCompare(b.time);
                              }
                              return 0;
                          });
    }

    // 텍스트 자르기
    truncateText(text, maxLength) {
        return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
    }

    // 현재 월 표시 업데이트
    updateCurrentMonthDisplay() {
        if (this.currentMonthElement) {
            const year = this.currentDate.getFullYear();
            const month = this.currentDate.getMonth();
            const monthNames = ['1월', '2월', '3월', '4월', '5월', '6월',
                              '7월', '8월', '9월', '10월', '11월', '12월'];
            this.currentMonthElement.textContent = `${year}년 ${monthNames[month]}`;
        }
    }

    // 이전 달로 이동
    previousMonth() {
        this.currentDate.setMonth(this.currentDate.getMonth() - 1);
        this.renderCalendar();
    }

    // 다음 달로 이동
    nextMonth() {
        this.currentDate.setMonth(this.currentDate.getMonth() + 1);
        this.renderCalendar();
    }

    // 오늘로 이동
    goToToday() {
        this.currentDate = new Date();
        this.renderCalendar();
        
        // 오늘 날짜 하이라이트
        setTimeout(() => {
            const todayCell = this.calendarGrid.querySelector('.today');
            if (todayCell) {
                todayCell.scrollIntoView({ behavior: 'smooth', block: 'center' });
                todayCell.style.animation = 'pulse 1s ease-in-out';
                setTimeout(() => {
                    todayCell.style.animation = '';
                }, 1000);
            }
        }, 100);
    }

    // 날짜 선택
    selectDate(date) {
        // 기존 선택 제거
        const previousSelected = this.calendarGrid.querySelector('.selected');
        if (previousSelected) {
            previousSelected.classList.remove('selected');
        }
        
        // 새로운 날짜 선택
        const selectedCell = this.calendarGrid.querySelector(`[data-date="${date}"]`);
        if (selectedCell) {
            selectedCell.classList.add('selected');
        }
        
        // 해당 날짜의 이벤트들 표시
        const dayEvents = this.getEventsForDate(date);
        this.showDayEvents(date, dayEvents);
    }

    // 특정 날의 이벤트들 모달로 표시
    showDayEvents(date, events) {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content day-events-modal">
                <div class="modal-header">
                    <h3><i class="fas fa-calendar-day"></i> ${DateUtils.formatDate(date, 'YYYY년 MM월 DD일')} (${DateUtils.getRelativeDate(date)})</h3>
                    <span class="close" onclick="this.closest('.modal').remove()">&times;</span>
                </div>
                <div class="modal-body">
                    ${events.length === 0 ? 
                        '<div class="no-events"><i class="fas fa-calendar-times"></i> 이 날에는 일정이 없습니다.</div>' :
                        this.formatDayEventsList(events)
                    }
                </div>
                <div class="modal-footer">
                    <button class="btn btn-primary" onclick="window.calendarManager.addEventToDate('${date}')">
                        <i class="fas fa-plus"></i> 이 날에 일정 추가
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // 모달 외부 클릭시 닫기
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    // 특정 날의 이벤트 리스트 포맷팅
    formatDayEventsList(events) {
        let html = '<div class="day-events-list">';
        
        events.forEach(event => {
            html += `
                <div class="day-event-item" data-event-id="${event.id}">
                    <div class="event-header">
                        <div class="event-main">
                            <span class="event-title">${event.title}</span>
                            ${event.time ? `<span class="event-time">${DateUtils.formatTime(event.time)}</span>` : ''}
                        </div>
                        <div class="event-actions">
                            <button class="btn-icon" onclick="window.calendarManager.editEvent('${event.id}')" title="수정">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn-icon delete" onclick="window.calendarManager.deleteEvent('${event.id}')" title="삭제">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                    <div class="event-details">
                        <span class="event-category category-${event.category}">${this.getCategoryLabel(event.category)}</span>
                        ${event.priority !== 'medium' ? `<span class="event-priority priority-${event.priority}">${this.getPriorityLabel(event.priority)}</span>` : ''}
                        ${event.endTime ? `<span class="event-duration">~${DateUtils.formatTime(event.endTime)}</span>` : ''}
                    </div>
                    ${event.description ? `<div class="event-description">${event.description}</div>` : ''}
                </div>
            `;
        });
        
        html += '</div>';
        return html;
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

    // 이벤트 상세 보기
    showEventDetails(event) {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content event-details-modal">
                <div class="modal-header">
                    <h3><i class="fas fa-calendar-check"></i> 일정 상세</h3>
                    <span class="close" onclick="this.closest('.modal').remove()">&times;</span>
                </div>
                <div class="modal-body">
                    <div class="event-detail-grid">
                        <div class="detail-item">
                            <label>제목</label>
                            <span class="event-title">${event.title}</span>
                        </div>
                        <div class="detail-item">
                            <label>날짜</label>
                            <span>${DateUtils.formatDate(event.date, 'YYYY년 MM월 DD일')} (${DateUtils.getRelativeDate(event.date)})</span>
                        </div>
                        ${event.time ? `
                            <div class="detail-item">
                                <label>시간</label>
                                <span>${DateUtils.formatTime(event.time)}${event.endTime ? ` ~ ${DateUtils.formatTime(event.endTime)}` : ''}</span>
                            </div>
                        ` : ''}
                        <div class="detail-item">
                            <label>카테고리</label>
                            <span class="category category-${event.category}">${this.getCategoryLabel(event.category)}</span>
                        </div>
                        <div class="detail-item">
                            <label>우선순위</label>
                            <span class="priority priority-${event.priority}">${this.getPriorityLabel(event.priority)}</span>
                        </div>
                        ${event.description ? `
                            <div class="detail-item full-width">
                                <label>설명</label>
                                <span class="event-description">${event.description}</span>
                            </div>
                        ` : ''}
                        <div class="detail-item">
                            <label>생성일</label>
                            <span>${DateUtils.formatDate(event.createdAt, 'YYYY년 MM월 DD일')}</span>
                        </div>
                        ${event.updatedAt !== event.createdAt ? `
                            <div class="detail-item">
                                <label>수정일</label>
                                <span>${DateUtils.formatDate(event.updatedAt, 'YYYY년 MM월 DD일')}</span>
                            </div>
                        ` : ''}
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary" onclick="window.calendarManager.editEvent('${event.id}')">
                        <i class="fas fa-edit"></i> 수정
                    </button>
                    <button class="btn btn-danger" onclick="window.calendarManager.deleteEvent('${event.id}')">
                        <i class="fas fa-trash"></i> 삭제
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
    }

    // 특정 날짜에 이벤트 추가
    addEventToDate(date) {
        // 모든 모달 닫기
        document.querySelectorAll('.modal').forEach(modal => modal.remove());
        
        // AI 입력에 날짜 정보 미리 입력
        if (window.aiManager && window.aiManager.aiInput) {
            const formattedDate = DateUtils.formatDate(date, 'YYYY년 MM월 DD일');
            window.aiManager.aiInput.value = `${formattedDate}에 `;
            window.aiManager.aiInput.focus();
            
            // 커서를 끝으로 이동
            const input = window.aiManager.aiInput;
            input.setSelectionRange(input.value.length, input.value.length);
        }
        
        // AI 입력 섹션으로 스크롤
        const aiSection = document.querySelector('.ai-input-section');
        if (aiSection) {
            aiSection.scrollIntoView({ behavior: 'smooth' });
        }
    }

    // 이벤트 수정
    async editEvent(eventId) {
        const event = this.events.find(e => e.id === eventId);
        if (!event) {
            ErrorHandler.show('이벤트를 찾을 수 없습니다.');
            return;
        }
        
        // 모든 모달 닫기
        document.querySelectorAll('.modal').forEach(modal => modal.remove());
        
        // AI 입력에 수정 명령어 미리 입력
        if (window.aiManager && window.aiManager.aiInput) {
            window.aiManager.aiInput.value = `"${event.title}" 일정을 `;
            window.aiManager.aiInput.focus();
            
            // 커서를 끝으로 이동
            const input = window.aiManager.aiInput;
            input.setSelectionRange(input.value.length, input.value.length);
        }
        
        // AI 입력 섹션으로 스크롤
        const aiSection = document.querySelector('.ai-input-section');
        if (aiSection) {
            aiSection.scrollIntoView({ behavior: 'smooth' });
        }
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
                
                // 모든 모달 닫기
                document.querySelectorAll('.modal').forEach(modal => modal.remove());
            } else {
                ErrorHandler.show(response.message || '일정 삭제에 실패했습니다.');
            }
        } catch (error) {
            ErrorHandler.show('일정 삭제 중 오류가 발생했습니다.');
        }
    }
}

// 캘린더 관련 CSS 스타일
const calendarStyles = `
    .calendar-header-row {
        display: contents;
    }
    
    .calendar-header-cell {
        background: #f8f9fa;
        font-weight: 600;
        color: #495057;
        padding: 15px 10px;
        text-align: center;
        border-bottom: 2px solid #dee2e6;
        font-size: 14px;
    }
    
    .calendar-header-cell.sunday {
        color: #dc3545;
    }
    
    .calendar-header-cell.saturday {
        color: #007bff;
    }
    
    .calendar-day.selected {
        background: rgba(102, 126, 234, 0.15) !important;
        border: 2px solid #667eea;
    }
    
    .event-time {
        font-size: 10px;
        opacity: 0.8;
        margin-right: 4px;
    }
    
    .more-events {
        font-size: 11px;
        color: #667eea;
        cursor: pointer;
        padding: 2px 4px;
        border-radius: 4px;
        background: rgba(102, 126, 234, 0.1);
        text-align: center;
        margin-top: 2px;
    }
    
    .more-events:hover {
        background: rgba(102, 126, 234, 0.2);
    }
    
    .day-events-modal .modal-content {
        max-width: 600px;
        width: 90%;
    }
    
    .day-events-list {
        max-height: 400px;
        overflow-y: auto;
    }
    
    .day-event-item {
        background: #f8f9fa;
        border-radius: 8px;
        padding: 15px;
        margin-bottom: 10px;
        border-left: 4px solid #667eea;
    }
    
    .event-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 8px;
    }
    
    .event-main {
        flex: 1;
    }
    
    .event-title {
        font-weight: 600;
        color: #333;
        display: block;
        margin-bottom: 4px;
    }
    
    .event-actions {
        display: flex;
        gap: 8px;
    }
    
    .btn-icon {
        background: none;
        border: none;
        padding: 4px 8px;
        border-radius: 4px;
        cursor: pointer;
        color: #666;
        transition: all 0.3s;
    }
    
    .btn-icon:hover {
        background: rgba(102, 126, 234, 0.1);
        color: #667eea;
    }
    
    .btn-icon.delete:hover {
        background: rgba(220, 53, 69, 0.1);
        color: #dc3545;
    }
    
    .event-details {
        display: flex;
        gap: 8px;
        align-items: center;
        flex-wrap: wrap;
        margin-bottom: 8px;
    }
    
    .event-duration {
        font-size: 12px;
        color: #666;
        background: rgba(0, 0, 0, 0.05);
        padding: 2px 6px;
        border-radius: 4px;
    }
    
    .no-events {
        text-align: center;
        padding: 40px 20px;
        color: #666;
        font-style: italic;
    }
    
    .event-details-modal .event-detail-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
        gap: 15px;
    }
    
    .detail-item {
        display: flex;
        flex-direction: column;
        gap: 5px;
    }
    
    .detail-item.full-width {
        grid-column: 1 / -1;
    }
    
    .detail-item label {
        font-size: 12px;
        font-weight: 600;
        color: #666;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }
    
    .detail-item span {
        color: #333;
        font-size: 14px;
    }
    
    .modal-footer {
        display: flex;
        gap: 10px;
        justify-content: flex-end;
        padding-top: 20px;
        border-top: 1px solid #dee2e6;
    }
    
    .btn-danger {
        background: #dc3545;
        color: white;
    }
    
    .btn-danger:hover {
        background: #c82333;
    }
    
    @keyframes pulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.05); }
    }
`;

// 캘린더 스타일 주입
if (!document.getElementById('calendarStyles')) {
    const style = document.createElement('style');
    style.id = 'calendarStyles';
    style.textContent = calendarStyles;
    document.head.appendChild(style);
}

// 전역 캘린더 매니저 인스턴스 생성
document.addEventListener('DOMContentLoaded', () => {
    window.calendarManager = new CalendarManager();
});