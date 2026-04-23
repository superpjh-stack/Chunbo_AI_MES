const router = require('express').Router();
const { body } = require('express-validator');
const ctrl = require('../controllers/incoming.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.use(authenticate);

// 입고 계획
router.get('/plans', authorize('SUPERVISOR'), ctrl.listPlans);
router.post('/plans', authorize('SUPERVISOR'),
  body('rawMaterialId').notEmpty().withMessage('원료 ID를 입력하세요.'),
  body('supplierId').notEmpty().withMessage('공급처 ID를 입력하세요.'),
  body('plannedDate').isDate().withMessage('입고 예정일을 입력하세요. (YYYY-MM-DD)'),
  body('plannedQty').isFloat({ gt: 0 }).withMessage('입고 예정 수량을 입력하세요.'),
  validate, ctrl.createPlan
);
router.post('/plans/:planId/start', authorize('SUPERVISOR'), ctrl.startPlan);

// 검수
router.post('/inspections', authorize('WORKER'),
  body('planId').notEmpty(),
  body('actualQty').isFloat({ gt: 0 }),
  validate, ctrl.createInspection
);
router.post('/inspections/:id/photos', authorize('WORKER'), ctrl.getPhotoUploadUrls);
router.post('/inspections/:id/complete', authorize('SUPERVISOR'),
  body('overallResult').isIn(['PASS', 'FAIL', 'CONDITIONAL']),
  body('acceptedQty').isFloat({ min: 0 }),
  validate, ctrl.completeInspection
);

// LOT
router.get('/lots', authorize('SUPERVISOR'), ctrl.listLots);
router.get('/lots/:lotId', authorize('SUPERVISOR'), ctrl.getLot);
router.get('/lots/:lotId/trace', authorize('SUPERVISOR'), ctrl.traceLot);

module.exports = router;
