const router = require('express').Router();

router.use('/auth', require('./auth.routes'));
router.use('/master', require('./master.routes'));
router.use('/incoming', require('./incoming.routes'));
router.use('/inventory', require('./inventory.routes'));
router.use('/shipment', require('./shipment.routes'));
router.use('/ai', require('./ai.routes'));

module.exports = router;
