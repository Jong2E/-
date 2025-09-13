// 메인 앱 컨트롤러
class SmartCalendarApp {
    constructor() {
        this.currentView = 'calendar';
        this.currentUser = null;
        
        // 매니저들
        this.authManager = null;
        this.aiManager = null;
        this.calendarManager = null;
        this.agendaManager = null;
        this.dashboardManager = null;
        
        this.init();
    }

    init() {
        this.setupViewSwitching();
        this.setupKeyboardShortcuts();
        this.setupAppEventListeners();
        
        // 페이지 로드 완료 후 초기화
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                this.initializeManagers();
            });
        } else {
            this.initializeManagers();
        }
    }

    // 매니저 초기화
    initializeManagers() {
        // 전역 매니저들을 참조
        this.authManager = window.authManager;
        this.aiManager = window.aiManager;
        this.calendarManager = window.calendarManager;
        this.agendaManager = window.agendaManager;
        this.dashboardManager = window.dashboardManager;
        
        // 앱 준비 완료 표시
        this.showAppReadyIndicator();
    }

    // 뷰 전환 설정
    setupViewSwitching() {
        const tabButtons = document.querySelectorAll('.tab-btn');
        const viewSections = document.querySelectorAll('.view-section');
        
        tabButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const targetView = e.currentTarget.dataset.view;
                this.switchView(targetView);
            });
        });
    }

    // 뷰 전환
    switchView(viewName) {
        if (this.currentView === viewName) return;
        
        // 탭 버튼 상태 업데이트
        const tabButtons = document.querySelectorAll('.tab-btn');
        tabButtons.forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.view === viewName) {
                btn.classList.add('active');
            }
        });
        
        // 뷰 섹션 전환
        const viewSections = document.querySelectorAll('.view-section');
        viewSections.forEach(section => {
            section.classList.remove('active');
            if (section.id === `${viewName}View`) {
                section.classList.add('active');
            }
        });
        
        this.currentView = viewName;
        
        // 뷰 전환 이벤트 발생
        document.dispatchEvent(new CustomEvent('viewChanged', { 
            detail: { 
                from: this.currentView, 
                to: viewName 
            } 
        }));
        
        // 각 뷰별 특별 처리
        this.handleViewSwitch(viewName);
    }

    // 뷰 전환 시 특별 처리
    handleViewSwitch(viewName) {
        switch (viewName) {
            case 'calendar':
                if (this.calendarManager) {
                    this.calendarManager.renderCalendar();
                }
                break;
                
            case 'agenda':
                if (this.agendaManager) {
                    this.agendaManager.renderAgenda();
                }
                break;
                
            case 'dashboard':
                if (this.dashboardManager) {
                    this.dashboardManager.loadData();
                }
                break;
        }
    }

    // 키보드 단축키 설정
    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // 입력 필드에서는 단축키 무시
            if (e.target.tagName.toLowerCase() === 'input' || 
                e.target.tagName.toLowerCase() === 'textarea') {
                return;
            }
            
            // Alt + 숫자 키로 뷰 전환
            if (e.altKey) {
                switch (e.code) {
                    case 'Digit1':
                        e.preventDefault();
                        this.switchView('calendar');
                        break;
                    case 'Digit2':
                        e.preventDefault();
                        this.switchView('agenda');
                        break;
                    case 'Digit3':
                        e.preventDefault();
                        this.switchView('dashboard');
                        break;
                }
            }
            
            // Ctrl + 키 조합
            if (e.ctrlKey) {
                switch (e.code) {
                    case 'KeyN': // Ctrl+N: AI 입력에 포커스
                        e.preventDefault();
                        this.focusAIInput();
                        break;
                    case 'KeyT': // Ctrl+T: 오늘로 이동 (캘린더)
                        e.preventDefault();
                        if (this.calendarManager) {
                            this.switchView('calendar');
                            this.calendarManager.goToToday();
                        }
                        break;
                }
            }
            
            // ESC 키로 모달 닫기
            if (e.key === 'Escape') {
                this.closeAllModals();
            }
        });
    }

    // 앱 이벤트 리스너 설정
    setupAppEventListeners() {
        // 앱 준비 이벤트
        document.addEventListener('appReady', (e) => {
            this.currentUser = e.detail.username;
            this.onAppReady();
        });
        
        // 뷰 변경 이벤트
        document.addEventListener('viewChanged', (e) => {
            console.log(`View changed: ${e.detail.from} → ${e.detail.to}`);
        });
        
        // 이벤트 업데이트 이벤트
        document.addEventListener('eventsUpdated', (e) => {
            console.log(`Events updated: ${e.detail.events.length} events`);
            this.showUpdateNotification(e.detail.events.length);
        });
        
        // 윈도우 리사이즈 이벤트
        window.addEventListener('resize', this.debounce(() => {
            this.handleResize();
        }, 250));
        
        // 온라인/오프라인 상태 감지
        window.addEventListener('online', () => {
            this.showConnectionStatus(true);
        });
        
        window.addEventListener('offline', () => {
            this.showConnectionStatus(false);
        });
    }

    // 앱 준비 완료 처리
    onAppReady() {
        console.log(`✅ Smart Calendar App ready for user: ${this.currentUser}`);
        
        // 환영 메시지 표시
        setTimeout(() => {
            ErrorHandler.success(`안녕하세요, ${this.currentUser}님! Smart Calendar에 오신 것을 환영합니다.`);
        }, 500);
        
        // 기본 뷰 활성화
        this.switchView('dashboard');
        
        // 도움말 표시 (첫 방문시)
        if (this.isFirstVisit()) {
            setTimeout(() => {
                this.showWelcomeTour();
            }, 2000);
        }
    }

    // AI 입력에 포커스
    focusAIInput() {
        if (this.aiManager && this.aiManager.aiInput) {
            this.aiManager.aiInput.focus();
            
            // AI 입력 섹션으로 스크롤
            const aiSection = document.querySelector('.ai-input-section');
            if (aiSection) {
                aiSection.scrollIntoView({ behavior: 'smooth' });
            }
        }
    }

    // 모든 모달 닫기
    closeAllModals() {
        const modals = document.querySelectorAll('.modal');
        modals.forEach(modal => {
            modal.remove();
        });
    }

    // 리사이즈 처리
    handleResize() {
        // 뷰에 따른 리사이즈 처리
        if (this.currentView === 'calendar' && this.calendarManager) {
            this.calendarManager.renderCalendar();
        }
    }

    // 연결 상태 표시
    showConnectionStatus(isOnline) {
        const status = isOnline ? 'online' : 'offline';
        const message = isOnline ? '네트워크에 연결되었습니다' : '네트워크 연결이 끊어졌습니다';
        const type = isOnline ? 'success' : 'warning';
        
        ErrorHandler.show(message, type);
        
        // 앱에 연결 상태 클래스 추가
        const app = document.getElementById('app');
        if (app) {
            app.classList.toggle('offline', !isOnline);
        }
    }

    // 업데이트 알림 표시
    showUpdateNotification(eventCount) {
        // 조용한 업데이트 표시 (너무 자주 나타나지 않도록)
        const notification = document.createElement('div');
        notification.className = 'update-notification';
        notification.innerHTML = `
            <i class="fas fa-sync-alt"></i>
            일정이 업데이트되었습니다 (${eventCount}개)
        `;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.classList.add('show');
        }, 100);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    // 첫 방문 확인
    isFirstVisit() {
        return !localStorage.getItem(`smartcalendar_visited_${this.currentUser}`);
    }

    // 환영 투어 표시
    showWelcomeTour() {
        const tourModal = document.createElement('div');
        tourModal.className = 'modal tour-modal';
        tourModal.innerHTML = `
            <div class="modal-content tour-content">
                <div class="modal-header">
                    <h2><i class="fas fa-graduation-cap"></i> Smart Calendar 사용법</h2>
                    <span class="close" onclick="this.closest('.modal').remove()">&times;</span>
                </div>
                <div class="modal-body">
                    <div class="tour-steps">
                        <div class="tour-step">
                            <div class="step-icon">
                                <i class="fas fa-robot"></i>
                            </div>
                            <div class="step-content">
                                <h3>AI로 일정 관리</h3>
                                <p>"내일 오후 3시에 치과 예약 추가해줘"처럼 자연스럽게 말해보세요!</p>
                            </div>
                        </div>
                        
                        <div class="tour-step">
                            <div class="step-icon">
                                <i class="fas fa-calendar-alt"></i>
                            </div>
                            <div class="step-content">
                                <h3>다양한 뷰</h3>
                                <p>캘린더, 아젠다, 대시보드 중 편한 방식으로 일정을 확인하세요.</p>
                            </div>
                        </div>
                        
                        <div class="tour-step">
                            <div class="step-icon">
                                <i class="fas fa-keyboard"></i>
                            </div>
                            <div class="step-content">
                                <h3>키보드 단축키</h3>
                                <p>
                                    • <kbd>Alt+1,2,3</kbd>: 뷰 전환<br>
                                    • <kbd>Ctrl+N</kbd>: AI 입력 포커스<br>
                                    • <kbd>Ctrl+T</kbd>: 오늘로 이동
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-primary" onclick="window.app.completeTour()">
                        <i class="fas fa-check"></i> 시작하기
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(tourModal);
    }

    // 투어 완료 처리
    completeTour() {
        localStorage.setItem(`smartcalendar_visited_${this.currentUser}`, 'true');
        this.closeAllModals();
        
        // AI 입력에 포커스
        setTimeout(() => {
            this.focusAIInput();
        }, 500);
    }

    // 앱 준비 표시
    showAppReadyIndicator() {
        const indicator = document.createElement('div');
        indicator.className = 'app-ready-indicator';
        indicator.innerHTML = `
            <i class="fas fa-check-circle"></i>
            Smart Calendar 준비 완료
        `;
        
        document.body.appendChild(indicator);
        
        setTimeout(() => {
            indicator.classList.add('show');
        }, 100);
        
        setTimeout(() => {
            indicator.remove();
        }, 2000);
    }

    // 디바운스 유틸리티
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    // 앱 정보 표시
    showAbout() {
        const aboutModal = document.createElement('div');
        aboutModal.className = 'modal';
        aboutModal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h2><i class="fas fa-info-circle"></i> Smart Calendar 정보</h2>
                    <span class="close" onclick="this.closest('.modal').remove()">&times;</span>
                </div>
                <div class="modal-body">
                    <div class="about-content">
                        <div class="app-logo">
                            <i class="fas fa-robot"></i>
                        </div>
                        <h3>Smart Calendar v1.0</h3>
                        <p>AI 기반 지능형 일정 관리 시스템</p>
                        
                        <div class="feature-list">
                            <div class="feature-item">
                                <i class="fas fa-magic"></i>
                                <span>자연어 기반 일정 관리</span>
                            </div>
                            <div class="feature-item">
                                <i class="fas fa-mobile-alt"></i>
                                <span>반응형 디자인</span>
                            </div>
                            <div class="feature-item">
                                <i class="fas fa-shield-alt"></i>
                                <span>개인정보 보호</span>
                            </div>
                            <div class="feature-item">
                                <i class="fas fa-bolt"></i>
                                <span>빠른 성능</span>
                            </div>
                        </div>
                        
                        <div class="tech-stack">
                            <h4>기술 스택</h4>
                            <span class="tech-badge">Google Gemini AI</span>
                            <span class="tech-badge">Node.js</span>
                            <span class="tech-badge">Express</span>
                            <span class="tech-badge">Vanilla JavaScript</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(aboutModal);
    }

    // 도움말 표시
    showHelp() {
        const helpModal = document.createElement('div');
        helpModal.className = 'modal help-modal';
        helpModal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h2><i class="fas fa-question-circle"></i> 도움말</h2>
                    <span class="close" onclick="this.closest('.modal').remove()">&times;</span>
                </div>
                <div class="modal-body">
                    <div class="help-content">
                        <div class="help-section">
                            <h3><i class="fas fa-robot"></i> AI 명령어 예시</h3>
                            <ul class="command-list">
                                <li>"내일 오후 3시에 치과 예약 추가해줘"</li>
                                <li>"다음 주 화요일 10시에 팀 미팅"</li>
                                <li>"이번 주 일정 보여줘"</li>
                                <li>"회의 시간을 오후 4시로 변경해줘"</li>
                                <li>"치과 예약 취소해줘"</li>
                                <li>"중요한 일정들만 보여줘"</li>
                            </ul>
                        </div>
                        
                        <div class="help-section">
                            <h3><i class="fas fa-keyboard"></i> 키보드 단축키</h3>
                            <div class="shortcut-list">
                                <div class="shortcut-item">
                                    <kbd>Alt</kbd> + <kbd>1</kbd>
                                    <span>캘린더 뷰</span>
                                </div>
                                <div class="shortcut-item">
                                    <kbd>Alt</kbd> + <kbd>2</kbd>
                                    <span>아젠다 뷰</span>
                                </div>
                                <div class="shortcut-item">
                                    <kbd>Alt</kbd> + <kbd>3</kbd>
                                    <span>대시보드 뷰</span>
                                </div>
                                <div class="shortcut-item">
                                    <kbd>Ctrl</kbd> + <kbd>N</kbd>
                                    <span>AI 입력 포커스</span>
                                </div>
                                <div class="shortcut-item">
                                    <kbd>Ctrl</kbd> + <kbd>T</kbd>
                                    <span>오늘로 이동</span>
                                </div>
                                <div class="shortcut-item">
                                    <kbd>Ctrl</kbd> + <kbd>Enter</kbd>
                                    <span>AI 명령 실행</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(aboutModal);
    }

    // 앱 상태 정보
    getAppStatus() {
        return {
            currentView: this.currentView,
            currentUser: this.currentUser,
            isOnline: navigator.onLine,
            managersReady: {
                auth: !!this.authManager,
                ai: !!this.aiManager,
                calendar: !!this.calendarManager,
                agenda: !!this.agendaManager,
                dashboard: !!this.dashboardManager
            }
        };
    }
}

// 앱 관련 CSS 스타일
const appStyles = `
    .update-notification {
        position: fixed;
        top: 80px;
        right: 20px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        font-size: 14px;
        z-index: 9999;
        transform: translateX(100%);
        transition: transform 0.3s ease;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    }
    
    .update-notification.show {
        transform: translateX(0);
    }
    
    .app-ready-indicator {
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: linear-gradient(135deg, #56ab2f 0%, #a8e6cf 100%);
        color: white;
        padding: 15px 20px;
        border-radius: 50px;
        font-size: 14px;
        font-weight: 600;
        z-index: 9999;
        transform: translateY(100px);
        opacity: 0;
        transition: all 0.3s ease;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
    }
    
    .app-ready-indicator.show {
        transform: translateY(0);
        opacity: 1;
    }
    
    .tour-modal .modal-content {
        max-width: 600px;
    }
    
    .tour-steps {
        display: flex;
        flex-direction: column;
        gap: 20px;
    }
    
    .tour-step {
        display: flex;
        align-items: flex-start;
        gap: 15px;
        padding: 20px;
        background: #f8f9fa;
        border-radius: 10px;
    }
    
    .step-icon {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 18px;
        flex-shrink: 0;
    }
    
    .step-content h3 {
        margin-bottom: 8px;
        color: #333;
    }
    
    .step-content p {
        color: #666;
        line-height: 1.5;
    }
    
    kbd {
        background: #f1f3f4;
        border: 1px solid #dadce0;
        border-radius: 4px;
        color: #3c4043;
        font-family: monospace;
        font-size: 11px;
        padding: 2px 6px;
    }
    
    .about-content {
        text-align: center;
        padding: 20px;
    }
    
    .app-logo {
        font-size: 64px;
        color: #667eea;
        margin-bottom: 20px;
    }
    
    .feature-list {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 15px;
        margin: 30px 0;
    }
    
    .feature-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px;
        background: #f8f9fa;
        border-radius: 8px;
    }
    
    .feature-item i {
        color: #667eea;
    }
    
    .tech-stack {
        margin-top: 30px;
        text-align: center;
    }
    
    .tech-stack h4 {
        margin-bottom: 15px;
        color: #333;
    }
    
    .tech-badge {
        display: inline-block;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 5px 12px;
        border-radius: 15px;
        font-size: 12px;
        margin: 2px;
    }
    
    .help-content {
        max-height: 400px;
        overflow-y: auto;
    }
    
    .help-section {
        margin-bottom: 30px;
    }
    
    .help-section h3 {
        margin-bottom: 15px;
        color: #333;
        display: flex;
        align-items: center;
        gap: 10px;
    }
    
    .command-list {
        list-style: none;
        padding: 0;
    }
    
    .command-list li {
        background: #f8f9fa;
        padding: 10px 15px;
        border-radius: 6px;
        margin-bottom: 8px;
        font-family: monospace;
        color: #495057;
    }
    
    .shortcut-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }
    
    .shortcut-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px 15px;
        background: #f8f9fa;
        border-radius: 6px;
    }
    
    .app.offline {
        opacity: 0.8;
    }
    
    .app.offline::before {
        content: "오프라인 모드";
        position: fixed;
        top: 10px;
        left: 50%;
        transform: translateX(-50%);
        background: #ffc107;
        color: #212529;
        padding: 5px 15px;
        border-radius: 15px;
        font-size: 12px;
        z-index: 9999;
    }
`;

// 앱 스타일 주입
if (!document.getElementById('appStyles')) {
    const style = document.createElement('style');
    style.id = 'appStyles';
    style.textContent = appStyles;
    document.head.appendChild(style);
}

// 전역 앱 인스턴스 생성
window.app = new SmartCalendarApp();