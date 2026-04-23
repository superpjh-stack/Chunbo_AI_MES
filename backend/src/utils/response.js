function success(res, data, message = '처리되었습니다.', statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    data,
    message,
    timestamp: new Date().toISOString(),
  });
}

function created(res, data, message = '생성되었습니다.') {
  return success(res, data, message, 201);
}

function paginated(res, data, pagination, message = '조회되었습니다.') {
  return res.status(200).json({
    success: true,
    data,
    pagination,
    message,
    timestamp: new Date().toISOString(),
  });
}

function error(res, code, message, detail = null, statusCode = 400) {
  const errBody = { code, message, timestamp: new Date().toISOString() };
  if (detail) errBody.detail = detail;
  return res.status(statusCode).json({ success: false, error: errBody });
}

function notFound(res, message = '리소스를 찾을 수 없습니다.') {
  return error(res, 'NOT_FOUND', message, null, 404);
}

function unauthorized(res, message = '인증이 필요합니다.') {
  return error(res, 'UNAUTHORIZED', message, null, 401);
}

function forbidden(res, message = '권한이 없습니다.') {
  return error(res, 'FORBIDDEN', message, null, 403);
}

module.exports = { success, created, paginated, error, notFound, unauthorized, forbidden };
