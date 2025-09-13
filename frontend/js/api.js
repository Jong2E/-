// API 통신을 위한 유틸리티 클래스
class ApiClient {
    constructor() {
        this.baseURL = '/api';
        this.currentUser = localStorage.getItem('currentUser');
    }

    // HTTP 요청을 보내는 기본 메서드
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        try {
            const response = await fetch(url, config);
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.message || `HTTP error! status: ${response.status}`);
            }
            
            return data;
        } catch (error) {
            console.error('API Request Error:', error);
            throw error;
        }
    }

    // GET 요청
    async get(endpoint, params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const url = queryString ? `${endpoint}?${queryString}` : endpoint;
        
        return this.request(url, {
            method: 'GET'
        });
    }

    // POST 요청
    async post(endpoint, data = {}) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    // PUT 요청
    async put(endpoint, data = {}) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    // DELETE 요청
    async delete(endpoint) {
        return this.request(endpoint, {
            method: 'DELETE'
        });
    }

    // 사용자 인증 API
    async login(username, password) {
        const response = await this.post('/auth/login', { username, password });
        if (response.success) {
            localStorage.setItem('currentUser', username);
            this.currentUser = username;
        }
        return response;
    }

    async register(username, password, confirmPassword) {
        return this.post('/auth/register', { username, password, confirmPassword });
    }

    async getUserInfo(username) {
        return this.get(`/auth/me/${username}`);
    }

    async changePassword(username, currentPassword, newPassword, confirmNewPassword) {
        return this.put('/auth/change-password', {
            username,
            currentPassword,
            newPassword,
            confirmNewPassword
        });
    }

    async getAuthStatus() {
        return this.get('/auth/status');
    }

    // 이벤트 API
    async getEvents(username, filters = {}) {
        return this.get(`/events/${username}`, filters);
    }

    async getEvent(username, eventId) {
        return this.get(`/events/${username}/${eventId}`);
    }

    async createEvent(username, eventData) {
        return this.post(`/events/${username}`, eventData);
    }

    async updateEvent(username, eventId, eventData) {
        return this.put(`/events/${username}/${eventId}`, eventData);
    }

    async deleteEvent(username, eventId) {
        return this.delete(`/events/${username}/${eventId}`);
    }

    async getEventStats(username) {
        return this.get(`/events/${username}/stats/summary`);
    }

    // AI 처리 API
    async processAIRequest(message, username) {
        return this.post('/ai/process', { message, username });
    }

    async testAI() {
        return this.get('/ai/test');
    }

    // 로그아웃
    logout() {
        localStorage.removeItem('currentUser');
        this.currentUser = null;
        window.location.reload();
    }

    // 현재 사용자 확인
    isAuthenticated() {
        return !!this.currentUser;
    }

    getCurrentUser() {
        return this.currentUser;
    }
}

// 전역 API 클라이언트 인스턴스
const api = new ApiClient();

// 에러 핸들링 유틸리티
class ErrorHandler {
    static show(message, type = 'error') {
        const errorContainer = document.getElementById('errorContainer');
        if (!errorContainer) {
            this.createErrorContainer();
        }
        
        const errorElement = document.createElement('div');
        errorElement.className = `error-message error-${type}`;
        errorElement.innerHTML = `
            <span class="error-text">${message}</span>
            <button class="error-close" onclick="this.parentElement.remove()">×</button>
        `;
        
        document.getElementById('errorContainer').appendChild(errorElement);
        
        // 자동으로 5초 후 제거
        setTimeout(() => {
            if (errorElement.parentElement) {
                errorElement.remove();
            }
        }, 5000);
    }
    
    static createErrorContainer() {
        const container = document.createElement('div');
        container.id = 'errorContainer';
        container.className = 'error-container';
        container.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 10000;
            max-width: 400px;
        `;
        
        document.body.appendChild(container);
        
        // CSS 스타일 추가
        if (!document.getElementById('errorStyles')) {
            const style = document.createElement('style');
            style.id = 'errorStyles';
            style.textContent = `
                .error-message {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 12px 16px;
                    margin-bottom: 8px;
                    border-radius: 8px;
                    color: white;
                    font-size: 14px;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                    animation: slideIn 0.3s ease;
                }
                .error-error {
                    background: linear-gradient(135deg, #ff6b6b, #ee5a52);
                }
                .error-success {
                    background: linear-gradient(135deg, #51cf66, #40c057);
                }
                .error-warning {
                    background: linear-gradient(135deg, #ffd43b, #fab005);
                }
                .error-info {
                    background: linear-gradient(135deg, #339af0, #228be6);
                }
                .error-close {
                    background: none;
                    border: none;
                    color: white;
                    font-size: 18px;
                    cursor: pointer;
                    padding: 0;
                    margin-left: 12px;
                }
                @keyframes slideIn {
                    from {
                        transform: translateX(100%);
                        opacity: 0;
                    }
                    to {
                        transform: translateX(0);
                        opacity: 1;
                    }
                }
            `;
            document.head.appendChild(style);
        }
    }
    
    static success(message) {
        this.show(message, 'success');
    }
    
    static warning(message) {
        this.show(message, 'warning');
    }
    
    static info(message) {
        this.show(message, 'info');
    }
}

// 로딩 상태 관리
class LoadingManager {
    static show(element, message = '처리 중...') {
        if (typeof element === 'string') {
            element = document.getElementById(element);
        }
        
        if (element) {
            element.classList.add('loading');
            if (element.dataset.originalText === undefined) {
                element.dataset.originalText = element.innerHTML;
            }
            element.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${message}`;
            element.disabled = true;
        }
    }
    
    static hide(element) {
        if (typeof element === 'string') {
            element = document.getElementById(element);
        }
        
        if (element) {
            element.classList.remove('loading');
            if (element.dataset.originalText) {
                element.innerHTML = element.dataset.originalText;
                delete element.dataset.originalText;
            }
            element.disabled = false;
        }
    }
}

// 날짜 유틸리티
class DateUtils {
    static formatDate(date, format = 'YYYY-MM-DD') {
        const d = new Date(date);
        
        if (format === 'YYYY-MM-DD') {
            return d.toISOString().split('T')[0];
        } else if (format === 'MM/DD') {
            return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
        } else if (format === 'YYYY년 MM월 DD일') {
            return `${d.getFullYear()}년 ${String(d.getMonth() + 1).padStart(2, '0')}월 ${String(d.getDate()).padStart(2, '0')}일`;
        }
        
        return d.toLocaleDateString('ko-KR');
    }
    
    static formatTime(time) {
        if (!time) return '';
        const [hours, minutes] = time.split(':');
        const hour = parseInt(hours);
        const period = hour >= 12 ? '오후' : '오전';
        const displayHour = hour === 0 ? 12 : (hour > 12 ? hour - 12 : hour);
        return `${period} ${displayHour}:${minutes}`;
    }
    
    static getToday() {
        return this.formatDate(new Date());
    }
    
    static getTomorrow() {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        return this.formatDate(tomorrow);
    }
    
    static getWeekStart(date = new Date()) {
        const d = new Date(date);
        const day = d.getDay();
        const diff = d.getDate() - day;
        return new Date(d.setDate(diff));
    }
    
    static getWeekEnd(date = new Date()) {
        const weekStart = this.getWeekStart(date);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        return weekEnd;
    }
    
    static isToday(date) {
        return this.formatDate(date) === this.getToday();
    }
    
    static isTomorrow(date) {
        return this.formatDate(date) === this.getTomorrow();
    }
    
    static getRelativeDate(date) {
        const today = new Date();
        const targetDate = new Date(date);
        const diffTime = targetDate - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays === 0) return '오늘';
        if (diffDays === 1) return '내일';
        if (diffDays === -1) return '어제';
        if (diffDays > 1 && diffDays <= 7) return `${diffDays}일 후`;
        if (diffDays < -1 && diffDays >= -7) return `${Math.abs(diffDays)}일 전`;
        
        return this.formatDate(date, 'MM/DD');
    }
}