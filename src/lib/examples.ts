const userSchema = {
  type: 'object',
  required: ['id', 'name', 'email', 'active'],
  properties: {
    id: { type: 'integer' },
    name: { type: 'string' },
    email: { type: 'string', format: 'email' },
    active: { type: 'boolean' },
    profile: {
      type: 'object',
      properties: { age: { type: 'integer', minimum: 0 } }
    }
  }
};

export const examples = [
  {
    name: 'User profile',
    response: {
      id: '1042',
      name: 'Maya Chen',
      email: 'maya.example.com',
      active: true,
      profile: {
        age: -2,
        city: 'Melbourne',
        role: 'Developer'
      }
    },
    schema: userSchema
  },
  {
    name: 'Valid user',
    response: { id: 1042, name: 'Maya Chen', email: 'maya@example.com', active: true },
    schema: userSchema
  },
  {
    name: 'Order items',
    response: [{ sku: 'AC-123', count: 1 }, { sku: 'AD-987' }],
    schema: {
      type: 'array',
      items: {
        type: 'object',
        required: ['sku', 'count'],
        properties: { sku: { type: 'string' }, count: { type: 'integer', minimum: 1 } }
      }
    }
  }
];

export const pretty = (value: unknown) => JSON.stringify(value, null, 2);
