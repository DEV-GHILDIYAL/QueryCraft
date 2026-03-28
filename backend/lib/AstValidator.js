/**
 * QueryCraft AST Validation Layer
 * Ensures incoming JSON queries match the expected structural schema.
 */

const AJV = require('ajv');
const ajv = new AJV({ allowUnionTypes: true });

const astSchema = {
  type: 'object',
  properties: {
    table: { type: 'string', minLength: 1 },
    select: { 
      type: 'array', 
      items: { type: 'string' } 
    },
    distinct: { type: 'boolean' },
    where: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          column: { type: 'string' },
          operator: { type: 'string', enum: ['=', '!=', '>', '<', '>=', '<=', 'LIKE', 'IN'] },
          value: { type: ['string', 'number', 'boolean', 'null'] },
          logic: { type: 'string', enum: ['AND', 'OR'] }
        },
        required: ['column', 'operator']
      }
    },
    groupBy: { type: 'string' },
    orderBy: {
      type: 'object',
      properties: {
        column: { type: 'string' },
        order: { type: 'string', enum: ['ASC', 'DESC'] }
      }
    },
    limit: { type: 'number', minimum: 1, maximum: 1000 },
    joins: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          table: { type: 'string' },
          type: { type: 'string', enum: ['INNER', 'LEFT', 'RIGHT', 'FULL'] },
          on: {
            type: 'object',
            properties: {
              left: { type: 'string' },
              right: { type: 'string' }
            },
            required: ['left', 'right']
          }
        },
        required: ['table', 'on']
      }
    },
    aggregates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          func: { type: 'string', enum: ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'] },
          column: { type: 'string' }
        },
        required: ['func', 'column']
      }
    }
  },
  required: ['table']
};

const validate = ajv.compile(astSchema);

/**
 * Middleware for AST Validation
 */
const validateAst = (req, res, next) => {
  const valid = validate(req.body);
  if (!valid) {
    return res.status(400).json({ 
      error: 'Invalid AST Schema', 
      details: validate.errors 
    });
  }
  next();
};

module.exports = { validateAst };
