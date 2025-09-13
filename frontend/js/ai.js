// AI 처리 관련 기능을 관리하는 클래스
class AIManager {
    constructor() {
        this.aiInput = document.getElementById('aiInput');
        this.processBtn = document.getElementById('processBtn');
        this.aiLoading = document.getElementById('aiLoading');
        this.aiResponse = document.getElementById('aiResponse');
        
        this.isProcessing = false;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadExamples();
    }

    setupEventListeners() {
        // 처리 버튼 클릭
        if (this.processBtn) {
            this.processBtn.addEventListener('click', () => this.processMessage());
        }

        // Enter 키 처리 (Ctrl+Enter로 전송)
        if (this.aiInput) {
            this.aiInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && e.ctrlKey) {
                    e.preventDefault();
                    this.processMessage();
                }
            });

            // 입력 시 버튼 상태 업데이트
            this.aiInput.addEventListener('input', () => {
                this.updateProcessButton();
            });
        }

        // 앱 준비 이벤트 리스너
        document.addEventListener('appReady', (e) => {
            this.currentUser = e.detail.username;
            this.testAIConnection();
        });
    }

    // 처리 버튼 상태 업데이트
    updateProcessButton() {
        if (this.processBtn && this.aiInput) {
            const hasText = this.aiInput.value.trim().length > 0;
            this.processBtn.disabled = !hasText || this.isProcessing;
            
            if (hasText && !this.isProcessing) {
                this.processBtn.classList.add('btn-primary');
                this.processBtn.classList.remove('btn-secondary');
            } else {
                this.processBtn.classList.add('btn-secondary');
                this.processBtn.classList.remove('btn-primary');
            }
        }
    }

    // AI 연결 테스트
    async testAIConnection() {
        try {
            const response = await api.testAI();
            if (response.success) {
                console.log('✅ AI connection successful');
                this.showConnectionStatus(true);
            } else {
                console.warn('⚠️ AI connection failed:', response.message);
                this.showConnectionStatus(false, response.message);
            }
        } catch (error) {
            console.error('❌ AI connection error:', error);
            this.showConnectionStatus(false, error.message);
        }
    }

    // AI 연결 상태 표시
    showConnectionStatus(isConnected, message = '') {
        const statusElement = document.querySelector('.ai-status');
        if (statusElement) {
            statusElement.remove();
        }

        const status = document.createElement('div');
        status.className = `ai-status ${isConnected ? 'connected' : 'disconnected'}`;
        status.innerHTML = `
            <i class="fas ${isConnected ? 'fa-check-circle' : 'fa-exclamation-triangle'}"></i>
            ${isConnected ? 'AI 연결됨' : 'AI 연결 실패'}
            ${message ? `<small>${message}</small>` : ''}
        `;

        const aiSection = document.querySelector('.ai-input-section');
        if (aiSection) {
            aiSection.insertBefore(status, aiSection.firstChild);
        }

        // CSS 스타일이 없다면 추가
        if (!document.getElementById('aiStatusStyles')) {
            const style = document.createElement('style');
            style.id = 'aiStatusStyles';
            style.textContent = `
                .ai-status {
                    padding: 8px 16px;
                    border-radius: 8px;
                    margin-bottom: 15px;
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    font-size: 14px;
                }
                .ai-status.connected {
                    background: rgba(72, 187, 120, 0.1);
                    color: #38a169;
                    border: 1px solid rgba(72, 187, 120, 0.2);
                }
                .ai-status.disconnected {
                    background: rgba(245, 101, 101, 0.1);
                    color: #e53e3e;
                    border: 1px solid rgba(245, 101, 101, 0.2);
                }
                .ai-status small {
                    font-size: 12px;
                    opacity: 0.8;
                }
            `;
            document.head.appendChild(style);
        }
    }

    // 메시지 처리
    async processMessage() {
        if (this.isProcessing) return;

        const message = this.aiInput.value.trim();
        if (!message) {
            ErrorHandler.show('메시지를 입력해주세요.');
            return;
        }

        if (!this.currentUser) {
            ErrorHandler.show('로그인이 필요합니다.');
            return;
        }

        this.isProcessing = true;
        this.showLoading(true);
        this.updateProcessButton();

        try {
            const response = await api.processAIRequest(message, this.currentUser);
            
            if (response.success) {
                this.showResponse(response.aiResponse);
                
                // 이벤트 업데이트가 있으면 캘린더 새로고침
                if (response.events) {
                    document.dispatchEvent(new CustomEvent('eventsUpdated', { 
                        detail: { events: response.events } 
                    }));
                }

                // 입력 필드 비우기
                this.aiInput.value = '';
                this.updateProcessButton();
                
            } else {
                ErrorHandler.show(response.message || 'AI 처리에 실패했습니다.');
            }
        } catch (error) {
            console.error('AI processing error:', error);
            ErrorHandler.show(error.message || 'AI 처리 중 오류가 발생했습니다.');
        } finally {
            this.isProcessing = false;
            this.showLoading(false);
            this.updateProcessButton();
        }
    }

    // 로딩 상태 표시
    showLoading(show) {
        if (this.aiLoading) {
            this.aiLoading.classList.toggle('hidden', !show);
        }
        
        if (this.aiResponse) {
            this.aiResponse.classList.toggle('hidden', show);
        }
    }

    // AI 응답 표시
    showResponse(aiResponse) {
        if (!this.aiResponse) return;

        const content = this.aiResponse.querySelector('.response-content');
        if (!content) return;

        // 응답 메시지 표시
        let responseHtml = `
            <div class="ai-message">
                <div class="message-header">
                    <i class="fas fa-robot"></i>
                    <span class="message-type">${this.getActionLabel(aiResponse.action)}</span>
                    <span class="message-status ${aiResponse.success ? 'success' : 'error'}">
                        <i class="fas ${aiResponse.success ? 'fa-check' : 'fa-times'}"></i>
                        ${aiResponse.success ? '성공' : '실패'}
                    </span>
                </div>
                <div class="message-body">
                    ${aiResponse.message}
                </div>
        `;

        // 이벤트 정보가 있으면 표시
        if (aiResponse.event && aiResponse.action !== 'view' && aiResponse.action !== 'search') {
            responseHtml += `
                <div class="event-details">
                    <h4><i class="fas fa-calendar-check"></i> 일정 정보</h4>
                    ${this.formatEventDetails(aiResponse.event)}
                </div>
            `;
        }

        // 검색/조회 결과가 있으면 표시
        if (aiResponse.events && (aiResponse.action === 'view' || aiResponse.action === 'search')) {
            responseHtml += `
                <div class="search-results">
                    <h4><i class="fas fa-search"></i> 검색 결과 (${aiResponse.events.length}개)</h4>
                    ${this.formatSearchResults(aiResponse.events)}
                </div>
            `;
        }

        responseHtml += '</div>';

        content.innerHTML = responseHtml;
        this.aiResponse.classList.remove('hidden');

        // 응답이 표시된 후 스크롤
        setTimeout(() => {
            this.aiResponse.scrollIntoView({ behavior: 'smooth' });
        }, 100);
    }

    // 액션 라벨 반환
    getActionLabel(action) {
        const labels = {
            'add': '일정 추가',
            'edit': '일정 수정',
            'delete': '일정 삭제',
            'view': '일정 조회',
            'search': '일정 검색'
        };
        return labels[action] || action;
    }

    // 이벤트 상세 정보 포맷팅
    formatEventDetails(event) {
        let html = '<div class="event-info-grid">';
        
        if (event.title) {
            html += `<div class="info-item"><label>제목:</label><span>${event.title}</span></div>`;
        }
        
        if (event.date) {
            html += `<div class="info-item"><label>날짜:</label><span>${DateUtils.formatDate(event.date, 'YYYY년 MM월 DD일')}</span></div>`;
        }
        
        if (event.time) {
            html += `<div class="info-item"><label>시간:</label><span>${DateUtils.formatTime(event.time)}</span></div>`;
        }
        
        if (event.endTime) {
            html += `<div class="info-item"><label>종료:</label><span>${DateUtils.formatTime(event.endTime)}</span></div>`;
        }
        
        if (event.category) {
            html += `<div class="info-item"><label>카테고리:</label><span class="category-${event.category}">${this.getCategoryLabel(event.category)}</span></div>`;
        }
        
        if (event.priority) {
            html += `<div class="info-item"><label>우선순위:</label><span class="priority-${event.priority}">${this.getPriorityLabel(event.priority)}</span></div>`;
        }
        
        if (event.description) {
            html += `<div class="info-item full-width"><label>설명:</label><span>${event.description}</span></div>`;
        }
        
        html += '</div>';
        return html;
    }

    // 검색 결과 포맷팅
    formatSearchResults(events) {
        if (events.length === 0) {
            return '<div class="no-results">검색 결과가 없습니다.</div>';
        }

        let html = '<div class="results-list">';
        
        events.forEach(event => {
            html += `
                <div class="result-item" data-event-id="${event.id}">
                    <div class="result-header">
                        <span class="result-title">${event.title}</span>
                        <span class="result-date">${DateUtils.getRelativeDate(event.date)}</span>
                    </div>
                    <div class="result-details">
                        ${event.time ? `<span class="time">${DateUtils.formatTime(event.time)}</span>` : ''}
                        <span class="category category-${event.category}">${this.getCategoryLabel(event.category)}</span>
                        ${event.priority !== 'medium' ? `<span class="priority priority-${event.priority}">${this.getPriorityLabel(event.priority)}</span>` : ''}
                    </div>
                    ${event.description ? `<div class="result-description">${event.description}</div>` : ''}
                </div>
            `;
        });
        
        html += '</div>';
        return html;
    }

    // 카테고리 라벨 반환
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

    // 우선순위 라벨 반환
    getPriorityLabel(priority) {
        const labels = {
            'high': '높음',
            'medium': '보통',
            'low': '낮음'
        };
        return labels[priority] || priority;
    }

    // 예시 로드
    loadExamples() {
        const examples = [
            "내일 오후 3시에 치과 예약 추가해줘",
            "다음 주 화요일 10시에 팀 미팅",
            "이번 주 일정 보여줘",
            "회의 시간을 오후 4시로 변경해줘",
            "치과 예약 취소해줘",
            "내일 일정 있어?",
            "다음 주 월요일부터 금요일까지 출장",
            "중요한 일정들만 보여줘"
        ];

        // 랜덤 예시를 placeholder에 설정
        if (this.aiInput) {
            const randomExample = examples[Math.floor(Math.random() * examples.length)];
            this.aiInput.placeholder = `예: "${randomExample}"`;
        }
    }

    // 음성 입력 기능 (향후 확장용)
    startVoiceInput() {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            const recognition = new SpeechRecognition();
            
            recognition.lang = 'ko-KR';
            recognition.continuous = false;
            recognition.interimResults = false;
            
            recognition.onstart = () => {
                ErrorHandler.info('음성 인식을 시작합니다...');
            };
            
            recognition.onresult = (event) => {
                const transcript = event.results[0][0].transcript;
                if (this.aiInput) {
                    this.aiInput.value = transcript;
                    this.updateProcessButton();
                }
            };
            
            recognition.onerror = (event) => {
                ErrorHandler.show('음성 인식 중 오류가 발생했습니다.');
            };
            
            recognition.start();
        } else {
            ErrorHandler.show('이 브라우저는 음성 인식을 지원하지 않습니다.');
        }
    }
}

// AI 응답 스타일 추가
const aiStyles = `
    .ai-message {
        background: white;
        border-radius: 12px;
        padding: 0;
        margin-bottom: 15px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        overflow: hidden;
    }

    .message-header {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 15px 20px;
        display: flex;
        align-items: center;
        gap: 15px;
    }

    .message-type {
        font-weight: 600;
        font-size: 16px;
    }

    .message-status {
        margin-left: auto;
        padding: 4px 8px;
        border-radius: 20px;
        font-size: 12px;
        font-weight: 600;
    }

    .message-status.success {
        background: rgba(72, 187, 120, 0.2);
        color: #38a169;
    }

    .message-status.error {
        background: rgba(245, 101, 101, 0.2);
        color: #e53e3e;
    }

    .message-body {
        padding: 20px;
        font-size: 16px;
        line-height: 1.6;
        color: #333;
    }

    .event-details, .search-results {
        margin-top: 20px;
        padding: 20px;
        background: rgba(102, 126, 234, 0.05);
        border-top: 1px solid rgba(102, 126, 234, 0.1);
    }

    .event-details h4, .search-results h4 {
        margin-bottom: 15px;
        color: #667eea;
        font-size: 14px;
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .event-info-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 12px;
    }

    .info-item {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .info-item.full-width {
        grid-column: 1 / -1;
    }

    .info-item label {
        font-size: 12px;
        font-weight: 600;
        color: #666;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }

    .info-item span {
        font-size: 14px;
        color: #333;
    }

    .results-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .result-item {
        background: white;
        border-radius: 8px;
        padding: 15px;
        border-left: 4px solid #667eea;
        cursor: pointer;
        transition: all 0.3s ease;
    }

    .result-item:hover {
        transform: translateX(5px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    }

    .result-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
    }

    .result-title {
        font-weight: 600;
        color: #333;
    }

    .result-date {
        font-size: 12px;
        color: #666;
        background: rgba(102, 126, 234, 0.1);
        padding: 2px 8px;
        border-radius: 12px;
    }

    .result-details {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
    }

    .result-details .time {
        font-size: 12px;
        color: #667eea;
        background: rgba(102, 126, 234, 0.1);
        padding: 2px 6px;
        border-radius: 4px;
    }

    .category, .priority {
        font-size: 11px;
        padding: 2px 6px;
        border-radius: 12px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }

    .category-work { background: #e3f2fd; color: #1565c0; }
    .category-personal { background: #f3e5f5; color: #7b1fa2; }
    .category-health { background: #e8f5e8; color: #2e7d32; }
    .category-meeting { background: #fff3e0; color: #ef6c00; }
    .category-study { background: #fce4ec; color: #c2185b; }
    .category-travel { background: #e0f2f1; color: #00695c; }
    .category-other { background: #f5f5f5; color: #616161; }

    .priority-high { background: #ffebee; color: #d32f2f; }
    .priority-medium { background: #fff8e1; color: #f57c00; }
    .priority-low { background: #e8f5e8; color: #388e3c; }

    .result-description {
        font-size: 13px;
        color: #666;
        line-height: 1.4;
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px solid #eee;
    }

    .no-results {
        text-align: center;
        color: #666;
        padding: 20px;
        font-style: italic;
    }
`;

// 스타일 주입
if (!document.getElementById('aiResponseStyles')) {
    const style = document.createElement('style');
    style.id = 'aiResponseStyles';
    style.textContent = aiStyles;
    document.head.appendChild(style);
}

// 전역 AI 매니저 인스턴스 생성
document.addEventListener('DOMContentLoaded', () => {
    window.aiManager = new AIManager();
});