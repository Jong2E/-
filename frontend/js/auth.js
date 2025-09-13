// 인증 관련 기능을 관리하는 클래스
class AuthManager {
    constructor() {
        this.loginModal = document.getElementById('loginModal');
        this.app = document.getElementById('app');
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.checkAuthState();
    }

    setupEventListeners() {
        // 로그인 폼 이벤트
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        }

        // 로그아웃 버튼 이벤트
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }

        // 모달 외부 클릭시 닫기
        if (this.loginModal) {
            this.loginModal.addEventListener('click', (e) => {
                if (e.target === this.loginModal) {
                    e.preventDefault(); // 로그인하지 않으면 모달을 닫지 않음
                }
            });
        }

        // Enter 키로 로그인
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !this.loginModal.classList.contains('hidden')) {
                const loginForm = document.getElementById('loginForm');
                if (loginForm) {
                    loginForm.dispatchEvent(new Event('submit'));
                }
            }
        });
    }

    // 인증 상태 확인
    checkAuthState() {
        const currentUser = api.getCurrentUser();
        
        if (currentUser) {
            this.showApp(currentUser);
        } else {
            this.showLogin();
        }
    }

    // 로그인 처리
    async handleLogin(event) {
        event.preventDefault();
        
        const formData = new FormData(event.target);
        const username = formData.get('username');
        const password = formData.get('password');

        // 입력 검증
        if (!username || !password) {
            ErrorHandler.show('사용자명과 비밀번호를 모두 입력해주세요.');
            return;
        }

        if (!this.validateUsername(username)) {
            ErrorHandler.show('사용자명은 3-20자의 영문, 숫자, 언더스코어만 가능합니다.');
            return;
        }

        const loginBtn = document.querySelector('#loginForm button[type="submit"]');
        LoadingManager.show(loginBtn, '로그인 중...');

        try {
            const response = await api.login(username, password);
            
            if (response.success) {
                ErrorHandler.success(response.message);
                this.showApp(username);
            } else {
                ErrorHandler.show(response.message || '로그인에 실패했습니다.');
            }
        } catch (error) {
            console.error('Login error:', error);
            ErrorHandler.show(error.message || '로그인 처리 중 오류가 발생했습니다.');
        } finally {
            LoadingManager.hide(loginBtn);
        }
    }

    // 로그아웃 처리
    handleLogout() {
        if (confirm('정말 로그아웃하시겠습니까?')) {
            api.logout();
            this.showLogin();
            ErrorHandler.success('로그아웃되었습니다.');
        }
    }

    // 로그인 모달 표시
    showLogin() {
        if (this.loginModal) {
            this.loginModal.classList.remove('hidden');
        }
        if (this.app) {
            this.app.classList.add('hidden');
        }
        
        // 폼 초기화
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.reset();
        }
        
        // 사용자명 입력란에 포커스
        setTimeout(() => {
            const usernameInput = document.getElementById('username');
            if (usernameInput) {
                usernameInput.focus();
            }
        }, 100);
    }

    // 메인 앱 표시
    showApp(username) {
        if (this.loginModal) {
            this.loginModal.classList.add('hidden');
        }
        if (this.app) {
            this.app.classList.remove('hidden');
        }

        // 현재 사용자 표시
        const currentUserElement = document.getElementById('currentUser');
        if (currentUserElement) {
            currentUserElement.textContent = username;
        }

        // 앱 초기화 이벤트 발생
        document.dispatchEvent(new CustomEvent('appReady', { detail: { username } }));
    }

    // 사용자명 검증
    validateUsername(username) {
        return /^[a-zA-Z0-9_]{3,20}$/.test(username);
    }

    // 비밀번호 검증
    validatePassword(password) {
        return password && password.length >= 4;
    }

    // 현재 로그인된 사용자 반환
    getCurrentUser() {
        return api.getCurrentUser();
    }

    // 인증 상태 확인
    isAuthenticated() {
        return api.isAuthenticated();
    }
}

// 회원가입 기능 (향후 확장용)
class RegistrationManager {
    constructor() {
        this.setupRegistrationModal();
    }

    setupRegistrationModal() {
        // 회원가입 링크가 있다면 모달 생성
        const registerLink = document.querySelector('.register-link');
        if (registerLink) {
            registerLink.addEventListener('click', (e) => {
                e.preventDefault();
                this.showRegistrationModal();
            });
        }
    }

    showRegistrationModal() {
        // 회원가입 모달 생성 및 표시
        const modal = this.createRegistrationModal();
        document.body.appendChild(modal);
    }

    createRegistrationModal() {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.id = 'registrationModal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h2><i class="fas fa-user-plus"></i> 회원가입</h2>
                    <span class="close" onclick="this.closest('.modal').remove()">&times;</span>
                </div>
                <form id="registrationForm">
                    <div class="input-group">
                        <label for="regUsername">사용자명:</label>
                        <input type="text" id="regUsername" name="username" required>
                        <small>3-20자의 영문, 숫자, 언더스코어만 가능</small>
                    </div>
                    <div class="input-group">
                        <label for="regPassword">비밀번호:</label>
                        <input type="password" id="regPassword" name="password" required>
                        <small>최소 4자 이상</small>
                    </div>
                    <div class="input-group">
                        <label for="regConfirmPassword">비밀번호 확인:</label>
                        <input type="password" id="regConfirmPassword" name="confirmPassword" required>
                    </div>
                    <button type="submit" class="btn btn-primary">
                        <i class="fas fa-user-plus"></i> 가입하기
                    </button>
                </form>
            </div>
        `;

        // 회원가입 폼 이벤트 리스너
        const form = modal.querySelector('#registrationForm');
        form.addEventListener('submit', (e) => this.handleRegistration(e, modal));

        return modal;
    }

    async handleRegistration(event, modal) {
        event.preventDefault();

        const formData = new FormData(event.target);
        const username = formData.get('username');
        const password = formData.get('password');
        const confirmPassword = formData.get('confirmPassword');

        // 입력 검증
        if (!username || !password || !confirmPassword) {
            ErrorHandler.show('모든 필드를 입력해주세요.');
            return;
        }

        if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
            ErrorHandler.show('사용자명은 3-20자의 영문, 숫자, 언더스코어만 가능합니다.');
            return;
        }

        if (password.length < 4) {
            ErrorHandler.show('비밀번호는 최소 4자 이상이어야 합니다.');
            return;
        }

        if (password !== confirmPassword) {
            ErrorHandler.show('비밀번호가 일치하지 않습니다.');
            return;
        }

        const submitBtn = event.target.querySelector('button[type="submit"]');
        LoadingManager.show(submitBtn, '가입 처리 중...');

        try {
            const response = await api.register(username, password, confirmPassword);
            
            if (response.success) {
                ErrorHandler.success(response.message);
                modal.remove();
                
                // 자동으로 로그인 시도
                setTimeout(async () => {
                    try {
                        const loginResponse = await api.login(username, password);
                        if (loginResponse.success) {
                            window.authManager.showApp(username);
                        }
                    } catch (error) {
                        console.error('Auto login error:', error);
                    }
                }, 1000);
            } else {
                ErrorHandler.show(response.message || '회원가입에 실패했습니다.');
            }
        } catch (error) {
            console.error('Registration error:', error);
            ErrorHandler.show(error.message || '회원가입 처리 중 오류가 발생했습니다.');
        } finally {
            LoadingManager.hide(submitBtn);
        }
    }
}

// 사용자 프로필 관리 (향후 확장용)
class ProfileManager {
    constructor() {
        this.setupProfileModal();
    }

    setupProfileModal() {
        // 프로필 버튼이 있다면 이벤트 리스너 추가
        const profileBtn = document.querySelector('.profile-btn');
        if (profileBtn) {
            profileBtn.addEventListener('click', () => this.showProfile());
        }
    }

    async showProfile() {
        const currentUser = api.getCurrentUser();
        if (!currentUser) return;

        try {
            const userInfo = await api.getUserInfo(currentUser);
            this.createProfileModal(userInfo.user);
        } catch (error) {
            ErrorHandler.show('프로필 정보를 불러오는 중 오류가 발생했습니다.');
        }
    }

    createProfileModal(user) {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.id = 'profileModal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h2><i class="fas fa-user"></i> 프로필</h2>
                    <span class="close" onclick="this.closest('.modal').remove()">&times;</span>
                </div>
                <div class="profile-info">
                    <div class="info-group">
                        <label>사용자명:</label>
                        <span>${user.username}</span>
                    </div>
                    <div class="info-group">
                        <label>가입일:</label>
                        <span>${DateUtils.formatDate(user.createdAt, 'YYYY년 MM월 DD일')}</span>
                    </div>
                    <div class="info-group">
                        <label>마지막 로그인:</label>
                        <span>${user.lastLogin ? DateUtils.formatDate(user.lastLogin, 'YYYY년 MM월 DD일') : '정보 없음'}</span>
                    </div>
                </div>
                <div class="profile-actions">
                    <button class="btn btn-secondary" onclick="window.profileManager.showChangePasswordModal()">
                        <i class="fas fa-key"></i> 비밀번호 변경
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
    }

    showChangePasswordModal() {
        // 기존 모달들 제거
        document.querySelectorAll('.modal').forEach(modal => modal.remove());

        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h2><i class="fas fa-key"></i> 비밀번호 변경</h2>
                    <span class="close" onclick="this.closest('.modal').remove()">&times;</span>
                </div>
                <form id="changePasswordForm">
                    <div class="input-group">
                        <label for="currentPassword">현재 비밀번호:</label>
                        <input type="password" id="currentPassword" name="currentPassword" required>
                    </div>
                    <div class="input-group">
                        <label for="newPassword">새 비밀번호:</label>
                        <input type="password" id="newPassword" name="newPassword" required>
                    </div>
                    <div class="input-group">
                        <label for="confirmNewPassword">새 비밀번호 확인:</label>
                        <input type="password" id="confirmNewPassword" name="confirmNewPassword" required>
                    </div>
                    <button type="submit" class="btn btn-primary">
                        <i class="fas fa-save"></i> 변경하기
                    </button>
                </form>
            </div>
        `;

        document.body.appendChild(modal);

        const form = modal.querySelector('#changePasswordForm');
        form.addEventListener('submit', (e) => this.handlePasswordChange(e, modal));
    }

    async handlePasswordChange(event, modal) {
        event.preventDefault();

        const formData = new FormData(event.target);
        const currentPassword = formData.get('currentPassword');
        const newPassword = formData.get('newPassword');
        const confirmNewPassword = formData.get('confirmNewPassword');

        if (newPassword !== confirmNewPassword) {
            ErrorHandler.show('새 비밀번호가 일치하지 않습니다.');
            return;
        }

        if (newPassword.length < 4) {
            ErrorHandler.show('새 비밀번호는 최소 4자 이상이어야 합니다.');
            return;
        }

        const submitBtn = event.target.querySelector('button[type="submit"]');
        LoadingManager.show(submitBtn, '변경 중...');

        try {
            const response = await api.changePassword(
                api.getCurrentUser(),
                currentPassword,
                newPassword,
                confirmNewPassword
            );

            if (response.success) {
                ErrorHandler.success(response.message);
                modal.remove();
            } else {
                ErrorHandler.show(response.message || '비밀번호 변경에 실패했습니다.');
            }
        } catch (error) {
            ErrorHandler.show(error.message || '비밀번호 변경 중 오류가 발생했습니다.');
        } finally {
            LoadingManager.hide(submitBtn);
        }
    }
}

// 전역 인스턴스 생성
document.addEventListener('DOMContentLoaded', () => {
    window.authManager = new AuthManager();
    window.registrationManager = new RegistrationManager();
    window.profileManager = new ProfileManager();
});