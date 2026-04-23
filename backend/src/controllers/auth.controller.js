const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');
const { client: redis } = require('../config/redis');
const { success, error, unauthorized } = require('../utils/response');

const ACCESS_TTL = 3600;
const REFRESH_TTL = 7 * 24 * 3600;

function signAccess(user) {
  return jwt.sign(
    { sub: user.user_id, email: user.email, role: user.role_code, name: user.user_name },
    process.env.JWT_SECRET,
    { expiresIn: ACCESS_TTL }
  );
}

function signRefresh(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_REFRESH_SECRET, { expiresIn: REFRESH_TTL });
}

async function login(req, res, next) {
  try {
    const { email, username, password } = req.body;
    const loginId = username || email;

    const [rows] = await pool.query(
      `SELECT u.user_id, u.username, u.user_name, u.email, u.password_hash,
              u.is_locked, u.is_active, u.login_fail_cnt, r.role_code
       FROM \`user\` u
       LEFT JOIN user_role ur ON u.user_id = ur.user_id AND ur.is_deleted = 0
       LEFT JOIN role r ON ur.role_id = r.role_id
       WHERE (u.username = ? OR u.email = ?) AND u.is_deleted = 0 LIMIT 1`,
      [loginId, loginId]
    );

    if (!rows.length) {
      return error(res, 'AUTH_001', '아이디 또는 비밀번호가 올바르지 않습니다.', null, 401);
    }

    const user = rows[0];

    if (!user.is_active) {
      return error(res, 'AUTH_005', '비활성화된 계정입니다.', null, 401);
    }
    if (user.is_locked) {
      return error(res, 'AUTH_004', '잠금된 계정입니다. 관리자에게 문의하세요.', null, 401);
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      await pool.query(
        `UPDATE "user" SET login_fail_cnt = login_fail_cnt + 1,
         is_locked = CASE WHEN login_fail_cnt + 1 >= 5 THEN 1 ELSE 0 END
         WHERE user_id = ?`,
        [user.user_id]
      );
      return error(res, 'AUTH_001', '이메일 또는 비밀번호가 올바르지 않습니다.', null, 401);
    }

    await pool.query(
      `UPDATE \`user\` SET login_fail_cnt = 0, last_login_at = NOW() WHERE user_id = ?`,
      [user.user_id]
    );

    const accessToken = signAccess(user);
    const refreshToken = signRefresh(user.user_id);

    try { await redis.setEx(`refresh:${user.user_id}`, REFRESH_TTL, refreshToken); } catch { /* Redis unavailable */ }

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: REFRESH_TTL * 1000,
      path: '/api/v1/auth/refresh',
    });

    return success(res, {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: ACCESS_TTL,
      user: {
        id: user.user_id,
        email: user.email,
        name: user.user_name,
        role: user.role_code,
      },
    }, '로그인 성공');
  } catch (err) {
    next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) return unauthorized(res, 'Refresh Token이 없습니다.');

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    } catch {
      return unauthorized(res, 'Refresh Token이 만료되었습니다. 다시 로그인해주세요.');
    }

    try {
      const stored = await redis.get(`refresh:${payload.sub}`);
      if (stored && stored !== token) return unauthorized(res, '유효하지 않은 Refresh Token입니다.');
    } catch { /* Redis unavailable — skip validation */ }

    const [rows] = await pool.query(
      `SELECT u.user_id, u.email, u.user_name, u.is_active, u.is_locked, r.role_code
       FROM \`user\` u
       LEFT JOIN user_role ur ON u.user_id = ur.user_id AND ur.is_deleted = 0
       LEFT JOIN role r ON ur.role_id = r.role_id
       WHERE u.user_id = ? AND u.is_deleted = 0 LIMIT 1`,
      [payload.sub]
    );

    if (!rows.length || !rows[0].is_active || rows[0].is_locked) {
      return unauthorized(res, '사용할 수 없는 계정입니다.');
    }

    const accessToken = signAccess(rows[0]);
    return success(res, { accessToken, tokenType: 'Bearer', expiresIn: ACCESS_TTL });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    try { await redis.del(`refresh:${req.user.sub}`); } catch { /* Redis unavailable */ }
    res.clearCookie('refreshToken', { path: '/api/v1/auth/refresh' });
    return success(res, null, '로그아웃 되었습니다.');
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT u.user_id, u.username, u.user_name, u.email, u.department, u.position,
              u.phone, u.haccp_trained, r.role_code
       FROM \`user\` u
       LEFT JOIN user_role ur ON u.user_id = ur.user_id AND ur.is_deleted = 0
       LEFT JOIN role r ON ur.role_id = r.role_id
       WHERE u.user_id = ? AND u.is_deleted = 0 LIMIT 1`,
      [req.user.sub]
    );
    if (!rows.length) return error(res, 'AUTH_006', '사용자를 찾을 수 없습니다.', null, 404);
    const u = rows[0];
    return success(res, {
      id: u.user_id, email: u.email, name: u.user_name,
      role: u.role_code, department: u.department, position: u.position,
      phone: u.phone, haccpTrained: !!u.haccp_trained,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { login, refresh, logout, me };
