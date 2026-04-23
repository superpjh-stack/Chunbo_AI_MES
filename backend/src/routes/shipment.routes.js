const router = require('express').Router();
const { body } = require('express-validator');
const ctrl = require('../controllers/shipment.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.use(authenticate);

router.get('/plans', authorize('SUPERVISOR'), ctrl.listPlans);
router.post('/plans', authorize('MANAGER'),
  body('customerId').notEmpty().withMessage('거래처 ID를 입력하세요.'),
  body('plannedDate').isDate().withMessage('출하 예정일을 입력하세요.'),
  body('items').isArray({ min: 1 }).withMessage('출하 품목을 1개 이상 입력하세요.'),
  validate, ctrl.createPlan
);
router.post('/plans/:id/execute', authorize('SUPERVISOR'),
  body('actualShipDate').notEmpty().withMessage('실제 출하일시를 입력하세요.'),
  body('items').isArray({ min: 1 }),
  validate, ctrl.executePlan
);

router.get('/deadline-dashboard', authorize('SUPERVISOR'), ctrl.deadlineDashboard);
router.get('/history', authorize('MANAGER', 'ADMIN', 'EXECUTIVE'), ctrl.listHistory);

module.exports = router;
