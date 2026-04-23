const jwt = require('jsonwebtoken');
const { unauthorized, forbidden } = require('../utils/response');

const ROLE_LEVELS = { WORKER: 1, SUPERVISOR: 2, EXECUTIVE: 3, MANAGER: 3, ADMIN: 4 };

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return unauthorized(res, '인증 토큰이 없습니다.');
  }
  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return unauthorized(res, 'Access Token이 만료되었습니다.');
    }
    return unauthorized(res, '유효하지 않은 토큰입니다.');
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return unauthorized(res);
    const userLevel = ROLE_LEVELS[req.user.role] || 0;
    const required = Math.min(...roles.map((r) => ROLE_LEVELS[r] || 99));
    if (userLevel < required) {
      return forbidden(res, `${roles.join(', ')} 권한이 필요합니다.`);
    }
    next();
  };
}

module.exports = { authenticate, authorize };
