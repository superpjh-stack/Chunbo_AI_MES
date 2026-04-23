const { validationResult } = require('express-validator');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: '입력값이 올바르지 않습니다.',
        detail: errors.array().map((e) => ({ field: e.path, message: e.msg })),
        timestamp: new Date().toISOString(),
      },
    });
  }
  next();
}

module.exports = validate;
