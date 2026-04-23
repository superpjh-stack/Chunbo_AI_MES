const router = require('express').Router();
const { body } = require('express-validator');
const ctrl = require('../controllers/inventory.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.use(authenticate);

router.get('/raw-materials', authorize('SUPERVISOR'), ctrl.getRawMaterialStock);
router.get('/finished-goods', authorize('SUPERVISOR'), ctrl.getFinishedGoodsStock);
router.get('/summary', authorize('WORKER'), ctrl.getSummary);

router.post('/transactions', authorize('SUPERVISOR'),
  body('type').isIn(['TRANSFER', 'ADJUST_IN', 'ADJUST_OUT', 'WRITE_OFF']),
  body('lotNo').notEmpty(),
  body('qty').isFloat({ gt: 0 }),
  validate, ctrl.createTransaction
);

router.get('/transactions', authorize('SUPERVISOR'), ctrl.listTransactions);

module.exports = router;
