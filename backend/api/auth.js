const express = require('express');
const bcrypt = require('bcryptjs');
const fs = require('fs').promises;
const path = require('path');

const router = express.Router();

// 사용자 데이터 파일 경로
const USERS_FILE = path.join(__dirname, '../data/users.json');

// 사용자 데이터 로드
const loadUsers = async () => {
    try {
        const data = await fs.readFile(USERS_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        // 파일이 없으면 기본 사용자 생성
        const defaultUsers = [
            {
                username: 'admin',
                password: await bcrypt.hash('admin123', 10),
                createdAt: new Date().toISOString()
            }
        ];
        await saveUsers(defaultUsers);
        return defaultUsers;
    }
};

// 사용자 데이터 저장
const saveUsers = async (users) => {
    try {
        await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error('Error saving users:', error);
        return false;
    }
};

// 사용자명 검증 함수
const isValidUsername = (username) => {
    return /^[a-zA-Z0-9_]{3,20}$/.test(username);
};

// 비밀번호 검증 함수
const isValidPassword = (password) => {
    return password && password.length >= 4;
};

// 로그인 라우트
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        // 입력 검증
        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: '사용자명과 비밀번호를 입력해주세요.'
            });
        }

        if (!isValidUsername(username)) {
            return res.status(400).json({
                success: false,
                message: '사용자명은 3-20자의 영문, 숫자, 언더스코어만 가능합니다.'
            });
        }

        // 사용자 데이터 로드
        const users = await loadUsers();
        const user = users.find(u => u.username === username);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: '등록되지 않은 사용자입니다.'
            });
        }

        // 비밀번호 확인
        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
            return res.status(401).json({
                success: false,
                message: '비밀번호가 올바르지 않습니다.'
            });
        }

        // 마지막 로그인 시간 업데이트
        user.lastLogin = new Date().toISOString();
        await saveUsers(users);

        res.json({
            success: true,
            message: `안녕하세요, ${username}님!`,
            user: {
                username: user.username,
                createdAt: user.createdAt,
                lastLogin: user.lastLogin
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: '로그인 처리 중 오류가 발생했습니다.'
        });
    }
});

// 회원가입 라우트 (새 사용자 생성)
router.post('/register', async (req, res) => {
    try {
        const { username, password, confirmPassword } = req.body;

        // 입력 검증
        if (!username || !password || !confirmPassword) {
            return res.status(400).json({
                success: false,
                message: '모든 필드를 입력해주세요.'
            });
        }

        if (!isValidUsername(username)) {
            return res.status(400).json({
                success: false,
                message: '사용자명은 3-20자의 영문, 숫자, 언더스코어만 가능합니다.'
            });
        }

        if (!isValidPassword(password)) {
            return res.status(400).json({
                success: false,
                message: '비밀번호는 최소 4자 이상이어야 합니다.'
            });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({
                success: false,
                message: '비밀번호가 일치하지 않습니다.'
            });
        }

        // 기존 사용자 확인
        const users = await loadUsers();
        const existingUser = users.find(u => u.username === username);

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: '이미 존재하는 사용자명입니다.'
            });
        }

        // 새 사용자 생성
        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = {
            username,
            password: hashedPassword,
            createdAt: new Date().toISOString(),
            lastLogin: null
        };

        users.push(newUser);
        await saveUsers(users);

        res.status(201).json({
            success: true,
            message: `${username}님의 계정이 성공적으로 생성되었습니다!`,
            user: {
                username: newUser.username,
                createdAt: newUser.createdAt
            }
        });

    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({
            success: false,
            message: '회원가입 처리 중 오류가 발생했습니다.'
        });
    }
});

// 사용자 정보 조회
router.get('/me/:username', async (req, res) => {
    try {
        const { username } = req.params;
        
        if (!isValidUsername(username)) {
            return res.status(400).json({
                success: false,
                message: '유효하지 않은 사용자명입니다.'
            });
        }

        const users = await loadUsers();
        const user = users.find(u => u.username === username);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: '사용자를 찾을 수 없습니다.'
            });
        }

        res.json({
            success: true,
            user: {
                username: user.username,
                createdAt: user.createdAt,
                lastLogin: user.lastLogin
            }
        });

    } catch (error) {
        console.error('User info error:', error);
        res.status(500).json({
            success: false,
            message: '사용자 정보 조회 중 오류가 발생했습니다.'
        });
    }
});

// 비밀번호 변경
router.put('/change-password', async (req, res) => {
    try {
        const { username, currentPassword, newPassword, confirmNewPassword } = req.body;

        // 입력 검증
        if (!username || !currentPassword || !newPassword || !confirmNewPassword) {
            return res.status(400).json({
                success: false,
                message: '모든 필드를 입력해주세요.'
            });
        }

        if (!isValidPassword(newPassword)) {
            return res.status(400).json({
                success: false,
                message: '새 비밀번호는 최소 4자 이상이어야 합니다.'
            });
        }

        if (newPassword !== confirmNewPassword) {
            return res.status(400).json({
                success: false,
                message: '새 비밀번호가 일치하지 않습니다.'
            });
        }

        const users = await loadUsers();
        const userIndex = users.findIndex(u => u.username === username);

        if (userIndex === -1) {
            return res.status(404).json({
                success: false,
                message: '사용자를 찾을 수 없습니다.'
            });
        }

        // 현재 비밀번호 확인
        const isCurrentPasswordValid = await bcrypt.compare(currentPassword, users[userIndex].password);
        if (!isCurrentPasswordValid) {
            return res.status(401).json({
                success: false,
                message: '현재 비밀번호가 올바르지 않습니다.'
            });
        }

        // 새 비밀번호 해시화 및 저장
        const hashedNewPassword = await bcrypt.hash(newPassword, 10);
        users[userIndex].password = hashedNewPassword;
        users[userIndex].passwordChangedAt = new Date().toISOString();

        await saveUsers(users);

        res.json({
            success: true,
            message: '비밀번호가 성공적으로 변경되었습니다.'
        });

    } catch (error) {
        console.error('Password change error:', error);
        res.status(500).json({
            success: false,
            message: '비밀번호 변경 중 오류가 발생했습니다.'
        });
    }
});

// 시스템 상태 확인
router.get('/status', async (req, res) => {
    try {
        const users = await loadUsers();
        
        res.json({
            success: true,
            status: 'Authentication system is running',
            totalUsers: users.length,
            registrationEnabled: true,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: '시스템 상태 확인 중 오류가 발생했습니다.'
        });
    }
});

module.exports = router;