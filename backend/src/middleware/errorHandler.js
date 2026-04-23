const logger = require('../utils/logger');

function errorHandler(err, req, res, next) {
  logger.error(err.message, { stack: err.stack, path: req.path, method: req.method });

  if (err.code === 'ER_DUP_ENTRY' || err.code === '23505') {
    return res.status(409).json({
      success: false,
      error: { code: 'DUPLICATE_ENTRY', message: '이미 존재하는 데이터입니다.', timestamp: new Date().toISOString() },
    });
  }
  if (err.code === '23503') {
    return res.status(409).json({
      success: false,
      error: { code: 'FOREIGN_KEY_VIOLATION', message: '참조 무결성 오류입니다.', timestamp: new Date().toISOString() },
    });
  }
  if (err.code === '23502') {
    return res.status(400).json({
      success: false,
      error: { code: 'NOT_NULL_VIOLATION', message: '필수 값이 누락되었습니다.', timestamp: new Date().toISOString() },
    });
  }

  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    success: false,
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: statusCode === 500 ? '서버 내부 오류가 발생했습니다.' : err.message,
      timestamp: new Date().toISOString(),
    },
  });
}

module.exports = errorHandler;
