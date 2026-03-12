const { body, param, validationResult } = require('express-validator');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validation failed',
      details: errors.array().map(e => ({ field: e.path, message: e.msg })),
    });
  }
  next();
};

const validateSignup = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain uppercase, lowercase, and number'),
  handleValidationErrors,
];

const validateLogin = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
  handleValidationErrors,
];

const validateProject = [
  body('name').trim().isLength({ min: 1, max: 255 }).withMessage('Project name required (max 255 chars)'),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('language').optional().isIn(['javascript', 'python', 'java', 'cpp', 'html', 'react', 'nodejs', 'typescript', 'go', 'rust']),
  handleValidationErrors,
];

const validateFile = [
  body('filename').trim().isLength({ min: 1, max: 255 }).withMessage('Filename required'),
  body('content').optional(),
  body('filepath').optional().trim(),
  handleValidationErrors,
];

const validateAIRequest = [
  body('prompt').optional().trim().isLength({ min: 1, max: 10000 }),
  body('code').optional().trim().isLength({ max: 50000 }),
  body('language').optional().isString(),
  handleValidationErrors,
];

const validatePasswordReset = [
  body('password')
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain uppercase, lowercase, and number'),
  handleValidationErrors,
];

const validateUUID = [
  param('id').isUUID().withMessage('Invalid ID format'),
  handleValidationErrors,
];

module.exports = {
  validateSignup,
  validateLogin,
  validateProject,
  validateFile,
  validateAIRequest,
  validatePasswordReset,
  validateUUID,
  handleValidationErrors,
};
