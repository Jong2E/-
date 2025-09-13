// 대시보드를 관리하는 클래스
class DashboardManager {
    constructor() {
        this.currentUser = null;
        this.events = [];
        this.stats = {};
        
        // DOM 요소들
        this.todayEvents = document.getElementById('todayEvents');
        this.weekEvents = document.getElementById('weekEvents');
        this.upcomingEvents = document.getElementById('upcomingEvents');
        this.eventStats = document.getElementById('eventStats');
        
        this.init();
    }

    init() {
        this.setupEventListeners();
    }

    setupEventListeners() {
        // 앱 준비 이벤트
        document.addEventListener('appReady', (e) => {
            this.currentUser = e.detail.username;
            this.loadData();
        });

        // 이벤트 업데이트 이벤트
        document.addEventListener('eventsUpdated', (e) => {
            this.events = e.detail.events;
            this.renderDashboard();
        });

        // 대시보드가 활성화될 때 데이터 새로고침
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-view="dashboard"]')) {
                setTimeout(() => this.loadData(), 100);
            }
        });
    }

    // 데이터 로드
    async loadData() {
        if (!this.currentUser) return;

        try {
            // 이벤트와 통계를 병렬로 로드
            const [eventsResponse, statsResponse] = await Promise.all([
                api.getEvents(this.currentUser),
                api.getEventStats(this.currentUser)
            ]);

            if (eventsResponse.success) {
                this.events = eventsResponse.events || [];
            }

            if (statsResponse.success) {
                this.stats = statsResponse.stats || {};
            }

            this.renderDashboard();
        } catch (error) {
            console.error('Error loading dashboard data:', error);
            ErrorHandler.show('대시보드 데이터 로드 중 오류가 발생했습니다.');
        }
    }

    // 대시보드 렌더링
    renderDashboard() {
        this.renderTodayEvents();
        this.renderWeekEvents();
        this.renderUpcomingEvents();
        this.renderEventStats();
    }

    // 오늘 일정 렌더링
    renderTodayEvents() {
        if (!this.todayEvents) return;

        const today = DateUtils.getToday();
        const todayEventsList = this.events.filter(event => event.date === today)
                                          .sort((a, b) => {
                                              if (a.time && b.time) return a.time.localeCompare(b.time);
                                              if (a.time && !b.time) return -1;
                                              if (!a.time && b.time) return 1;
                                              return 0;
                                          });

        if (todayEventsList.length === 0) {
            this.todayEvents.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-calendar-check"></i>
                    <p>오늘은 일정이 없습니다</p>
                    <small>여유로운 하루를 보내세요!</small>
                </div>
            `;
            return;
        }

        let html = '<div class="event-list">';
        todayEventsList.forEach(event => {
            html += this.renderCompactEvent(event, true);
        });
        html += '</div>';

        this.todayEvents.innerHTML = html;
    }

    // 이번 주 일정 렌더링
    renderWeekEvents() {
        if (!this.weekEvents) return;

        const today = new Date();
        const weekStart = DateUtils.getWeekStart(today);
        const weekEnd = DateUtils.getWeekEnd(today);

        const weekEventsList = this.events.filter(event => {
            const eventDate = new Date(event.date);
            return eventDate >= weekStart && eventDate <= weekEnd && event.date !== DateUtils.getToday();
        }).sort((a, b) => {
            const dateCompare = new Date(a.date) - new Date(b.date);
            if (dateCompare !== 0) return dateCompare;
            if (a.time && b.time) return a.time.localeCompare(b.time);
            return 0;
        });

        if (weekEventsList.length === 0) {
            this.weekEvents.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-calendar-week"></i>
                    <p>이번 주에 남은 일정이 없습니다</p>
                </div>
            `;
            return;
        }

        let html = '<div class="event-list">';
        weekEventsList.slice(0, 5).forEach(event => { // 최대 5개만 표시
            html += this.renderCompactEvent(event);
        });
        
        if (weekEventsList.length > 5) {
            html += `<div class="more-events" onclick="window.dashboardManager.showAllWeekEvents()">
                        +${weekEventsList.length - 5}개 더 보기
                     </div>`;
        }
        
        html += '</div>';

        this.weekEvents.innerHTML = html;
    }

    // 임박한 일정 렌더링 (중요도 높은 것들)
    renderUpcomingEvents() {
        if (!this.upcomingEvents) return;

        const today = new Date();
        const nextWeek = new Date();
        nextWeek.setDate(today.getDate() + 7);

        const upcomingList = this.events.filter(event => {
            const eventDate = new Date(event.date);
            return eventDate >= today && eventDate <= nextWeek && 
                   (event.priority === 'high' || event.category === 'meeting');
        }).sort((a, b) => {
            // 우선순위와 날짜로 정렬
            const priorityOrder = { 'high': 0, 'medium': 1, 'low': 2 };
            const priorityCompare = priorityOrder[a.priority] - priorityOrder[b.priority];
            if (priorityCompare !== 0) return priorityCompare;
            
            return new Date(a.date) - new Date(b.date);
        });

        if (upcomingList.length === 0) {
            this.upcomingEvents.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-triangle"></i>
                    <p>임박한 중요 일정이 없습니다</p>
                </div>
            `;
            return;
        }

        let html = '<div class="event-list">';
        upcomingList.slice(0, 4).forEach(event => { // 최대 4개만 표시
            html += this.renderUrgentEvent(event);
        });
        html += '</div>';

        this.upcomingEvents.innerHTML = html;
    }

    // 통계 렌더링
    renderEventStats() {
        if (!this.eventStats || !this.stats) return;

        const stats = this.stats;
        
        let html = `
            <div class="stats-grid">
                <div class="stat-item primary">
                    <div class="stat-icon">
                        <i class="fas fa-calendar"></i>
                    </div>
                    <div class="stat-content">
                        <div class="stat-number">${stats.total || 0}</div>
                        <div class="stat-label">전체 일정</div>
                    </div>
                </div>
                
                <div class="stat-item success">
                    <div class="stat-icon">
                        <i class="fas fa-calendar-day"></i>
                    </div>
                    <div class="stat-content">
                        <div class="stat-number">${stats.today || 0}</div>
                        <div class="stat-label">오늘 일정</div>
                    </div>
                </div>
                
                <div class="stat-item info">
                    <div class="stat-icon">
                        <i class="fas fa-calendar-week"></i>
                    </div>
                    <div class="stat-content">
                        <div class="stat-number">${stats.thisWeek || 0}</div>
                        <div class="stat-label">이번 주</div>
                    </div>
                </div>
                
                <div class="stat-item warning">
                    <div class="stat-icon">
                        <i class="fas fa-clock"></i>
                    </div>
                    <div class="stat-content">
                        <div class="stat-number">${stats.upcoming || 0}</div>
                        <div class="stat-label">예정된 일정</div>
                    </div>
                </div>
            </div>
        `;

        // 카테고리별 통계
        if (stats.byCategory && Object.keys(stats.byCategory).length > 0) {
            html += `
                <div class="category-stats">
                    <h4><i class="fas fa-chart-pie"></i> 카테고리별 통계</h4>
                    <div class="category-list">
            `;
            
            Object.entries(stats.byCategory).forEach(([category, count]) => {
                html += `
                    <div class="category-stat">
                        <span class="category-badge category-${category}">
                            ${this.getCategoryLabel(category)}
                        </span>
                        <span class="category-count">${count}개</span>
                    </div>
                `;
            });
            
            html += '</div></div>';
        }

        // 우선순위별 통계
        if (stats.byPriority && Object.keys(stats.byPriority).length > 0) {
            html += `
                <div class="priority-stats">
                    <h4><i class="fas fa-exclamation-circle"></i> 우선순위별 통계</h4>
                    <div class="priority-list">
            `;
            
            Object.entries(stats.byPriority).forEach(([priority, count]) => {
                html += `
                    <div class="priority-stat">
                        <span class="priority-badge priority-${priority}">
                            ${this.getPriorityLabel(priority)}
                        </span>
                        <span class="priority-count">${count}개</span>
                    </div>
                `;
            });
            
            html += '</div></div>';
        }

        this.eventStats.innerHTML = html;
    }

    // 컴팩트 이벤트 렌더링
    renderCompactEvent(event, showToday = false) {
        const timeText = event.time ? DateUtils.formatTime(event.time) : '하루 종일';
        const dateText = showToday ? '' : DateUtils.getRelativeDate(event.date);
        
        return `
            <div class="compact-event priority-${event.priority} category-${event.category}" 
                 onclick="window.dashboardManager.showEventDetails('${event.id}')">
                <div class="event-time">
                    ${showToday ? timeText : dateText}
                </div>
                <div class="event-content">
                    <div class="event-title">${event.title}</div>
                    ${!showToday && event.time ? `<div class="event-subtitle">${timeText}</div>` : ''}
                </div>
                <div class="event-indicator">
                    <span class="priority-dot priority-${event.priority}"></span>
                </div>
            </div>
        `;
    }

    // 긴급 이벤트 렌더링
    renderUrgentEvent(event) {
        const daysUntil = Math.ceil((new Date(event.date) - new Date()) / (1000 * 60 * 60 * 24));
        let urgencyText = '';
        
        if (daysUntil === 0) urgencyText = '오늘';
        else if (daysUntil === 1) urgencyText = '내일';
        else urgencyText = `${daysUntil}일 후`;

        return `
            <div class="urgent-event priority-${event.priority}" 
                 onclick="window.dashboardManager.showEventDetails('${event.id}')">
                <div class="urgency-badge">
                    <i class="fas fa-exclamation-triangle"></i>
                    ${urgencyText}
                </div>
                <div class="event-info">
                    <div class="event-title">${event.title}</div>
                    <div class="event-meta">
                        ${event.time ? DateUtils.formatTime(event.time) : ''} 
                        <span class="category-badge category-${event.category}">
                            ${this.getCategoryLabel(event.category)}
                        </span>
                    </div>
                </div>
            </div>
        `;
    }

    // 이벤트 상세 보기
    showEventDetails(eventId) {
        const event = this.events.find(e => e.id === eventId);
        if (!event) {
            ErrorHandler.show('이벤트를 찾을 수 없습니다.');
            return;
        }

        if (window.calendarManager) {
            window.calendarManager.showEventDetails(event);
        }
    }

    // 이번 주 전체 일정 보기
    showAllWeekEvents() {
        // 아젠다 뷰로 전환하고 이번 주 필터 적용
        document.querySelector('[data-view="agenda"]').click();
        
        setTimeout(() => {
            if (window.agendaManager) {
                window.agendaManager.showThisWeek();
            }
        }, 100);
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

    // 빠른 액션들
    quickAddEvent() {
        if (window.aiManager && window.aiManager.aiInput) {
            window.aiManager.aiInput.focus();
            
            const aiSection = document.querySelector('.ai-input-section');
            if (aiSection) {
                aiSection.scrollIntoView({ behavior: 'smooth' });
            }
        }
    }

    goToToday() {
        document.querySelector('[data-view="calendar"]').click();
        
        setTimeout(() => {
            if (window.calendarManager) {
                window.calendarManager.goToToday();
            }
        }, 100);
    }

    viewAllEvents() {
        document.querySelector('[data-view="agenda"]').click();
        
        setTimeout(() => {
            if (window.agendaManager) {
                window.agendaManager.showNextMonth();
            }
        }, 100);
    }
}

// 대시보드 관련 CSS 스타일
const dashboardStyles = `
    .empty-state {
        text-align: center;
        padding: 30px 20px;
        color: #666;
    }
    
    .empty-state i {
        font-size: 32px;
        margin-bottom: 10px;
        opacity: 0.5;
    }
    
    .empty-state p {
        margin-bottom: 5px;
        font-weight: 500;
    }
    
    .empty-state small {
        opacity: 0.8;
    }
    
    .event-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
    
    .compact-event {
        display: flex;
        align-items: center;
        padding: 12px;
        background: rgba(255, 255, 255, 0.8);
        border-radius: 8px;
        cursor: pointer;
        transition: all 0.3s ease;
        border-left: 3px solid transparent;
    }
    
    .compact-event:hover {
        background: rgba(255, 255, 255, 1);
        transform: translateX(5px);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }
    
    .compact-event.priority-high {
        border-left-color: #dc3545;
    }
    
    .compact-event.priority-medium {
        border-left-color: #ffc107;
    }
    
    .compact-event.priority-low {
        border-left-color: #28a745;
    }
    
    .event-time {
        min-width: 70px;
        font-size: 12px;
        font-weight: 600;
        color: #667eea;
        margin-right: 15px;
    }
    
    .event-content {
        flex: 1;
        min-width: 0;
    }
    
    .event-title {
        font-weight: 600;
        color: #333;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        font-size: 14px;
    }
    
    .event-subtitle {
        font-size: 12px;
        color: #666;
        margin-top: 2px;
    }
    
    .event-indicator {
        display: flex;
        align-items: center;
    }
    
    .priority-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        margin-left: 10px;
    }
    
    .priority-dot.priority-high { background: #dc3545; }
    .priority-dot.priority-medium { background: #ffc107; }
    .priority-dot.priority-low { background: #28a745; }
    
    .more-events {
        text-align: center;
        padding: 10px;
        color: #667eea;
        cursor: pointer;
        font-size: 13px;
        border-radius: 6px;
        background: rgba(102, 126, 234, 0.1);
        transition: background 0.3s;
    }
    
    .more-events:hover {
        background: rgba(102, 126, 234, 0.2);
    }
    
    .urgent-event {
        display: flex;
        align-items: center;
        padding: 15px;
        background: rgba(220, 53, 69, 0.1);
        border-radius: 8px;
        border: 1px solid rgba(220, 53, 69, 0.2);
        cursor: pointer;
        transition: all 0.3s ease;
        margin-bottom: 8px;
    }
    
    .urgent-event:hover {
        background: rgba(220, 53, 69, 0.15);
        transform: translateX(5px);
    }
    
    .urgency-badge {
        background: #dc3545;
        color: white;
        padding: 4px 8px;
        border-radius: 12px;
        font-size: 11px;
        font-weight: 600;
        margin-right: 12px;
        display: flex;
        align-items: center;
        gap: 4px;
        white-space: nowrap;
    }
    
    .event-info {
        flex: 1;
        min-width: 0;
    }
    
    .event-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12px;
        color: #666;
        margin-top: 4px;
    }
    
    .stats-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 15px;
        margin-bottom: 25px;
    }
    
    .stat-item {
        display: flex;
        align-items: center;
        padding: 15px;
        border-radius: 10px;
        color: white;
        position: relative;
        overflow: hidden;
    }
    
    .stat-item.primary { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); }
    .stat-item.success { background: linear-gradient(135deg, #56ab2f 0%, #a8e6cf 100%); }
    .stat-item.info { background: linear-gradient(135deg, #3ca55c 0%, #b5ac49 100%); }
    .stat-item.warning { background: linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%); }
    
    .stat-icon {
        font-size: 24px;
        margin-right: 15px;
        opacity: 0.8;
    }
    
    .stat-number {
        font-size: 24px;
        font-weight: 700;
        line-height: 1;
    }
    
    .stat-label {
        font-size: 12px;
        opacity: 0.9;
        margin-top: 4px;
    }
    
    .category-stats, .priority-stats {
        margin-bottom: 20px;
    }
    
    .category-stats h4, .priority-stats h4 {
        color: rgba(255, 255, 255, 0.9);
        font-size: 14px;
        margin-bottom: 15px;
        display: flex;
        align-items: center;
        gap: 8px;
    }
    
    .category-list, .priority-list {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
        gap: 8px;
    }
    
    .category-stat, .priority-stat {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 8px 12px;
        background: rgba(255, 255, 255, 0.1);
        border-radius: 6px;
    }
    
    .category-badge, .priority-badge {
        font-size: 10px;
        padding: 3px 8px;
        border-radius: 12px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }
    
    .category-count, .priority-count {
        font-size: 12px;
        font-weight: 600;
        color: rgba(255, 255, 255, 0.9);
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
        .stats-grid {
            grid-template-columns: 1fr;
        }
        
        .category-list, .priority-list {
            grid-template-columns: 1fr;
        }
    }
`;

// 대시보드 스타일 주입
if (!document.getElementById('dashboardStyles')) {
    const style = document.createElement('style');
    style.id = 'dashboardStyles';
    style.textContent = dashboardStyles;
    document.head.appendChild(style);
}

// 전역 대시보드 매니저 인스턴스 생성
document.addEventListener('DOMContentLoaded', () => {
    window.dashboardManager = new DashboardManager();
});