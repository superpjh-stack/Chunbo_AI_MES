const router = require('express').Router();
const { body, param } = require('express-validator');
const ctrl = require('../controllers/master.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.use(authenticate);

// Products
router.get('/products', authorize('SUPERVISOR'), ctrl.listProducts);
router.post('/products', authorize('MANAGER'),
  body('code').notEmpty(), body('name').notEmpty(), body('category').notEmpty(),
  validate, ctrl.createProduct);
router.put('/products/:id', authorize('MANAGER'), ctrl.updateProduct);
router.delete('/products/:id', authorize('ADMIN'), ctrl.deleteProduct);

// Raw Materials
router.get('/raw-materials', authorize('SUPERVISOR'), ctrl.listRawMaterials);
router.post('/raw-materials', authorize('MANAGER'),
  body('code').notEmpty(), body('name').notEmpty(), body('category').notEmpty(),
  validate, ctrl.createRawMaterial);
router.put('/raw-materials/:id', authorize('MANAGER'), ctrl.updateRawMaterial);
router.delete('/raw-materials/:id', authorize('ADMIN'), ctrl.deleteRawMaterial);

// Suppliers
router.get('/suppliers', authorize('MANAGER'), ctrl.listSuppliers);
router.post('/suppliers', authorize('MANAGER'),
  body('code').notEmpty(), body('name').notEmpty(),
  validate, ctrl.createSupplier);
router.put('/suppliers/:id', authorize('MANAGER'), ctrl.updateSupplier);
router.delete('/suppliers/:id', authorize('ADMIN'), ctrl.deleteSupplier);

// Customers
router.get('/customers', authorize('MANAGER'), ctrl.listCustomers);
router.post('/customers', authorize('MANAGER'),
  body('code').notEmpty(), body('name').notEmpty(),
  validate, ctrl.createCustomer);
router.put('/customers/:id', authorize('MANAGER'), ctrl.updateCustomer);
router.delete('/customers/:id', authorize('ADMIN'), ctrl.deleteCustomer);

module.exports = router;
