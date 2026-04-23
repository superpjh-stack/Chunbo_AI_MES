const router = require('express').Router();
const { body } = require('express-validator');
const ctrl = require('../controllers/ai.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.use(authenticate);

router.post('/chat',
  body('message').notEmpty().withMessage('질문을 입력하세요.'),
  body('sessionId').notEmpty().withMessage('세션 ID가 필요합니다.'),
  validate,
  ctrl.chat
);
router.get('/chat/history', ctrl.chatHistory);
router.post('/salting/recommend', authorize('SUPERVISOR'),
  body('rawMaterialId').notEmpty(),
  body('qty').isFloat({ gt: 0 }),
  validate,
  ctrl.saltingRecommend
);
router.get('/salting/recommend/history', authorize('SUPERVISOR'), ctrl.saltingHistory);

module.exports = router;
