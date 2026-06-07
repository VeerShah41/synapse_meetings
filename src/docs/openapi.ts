import { env } from '../config/env';

/**
 * Hand-authored OpenAPI 3.0 document. Served as raw JSON at /openapi.json and as
 * interactive docs (Swagger UI) at /docs. Publicly accessible — no auth required
 * to read the docs themselves.
 */
export const openapiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Hintro Meeting Intelligence Service',
    version: '1.0.0',
    description:
      'Store meetings & transcripts, generate grounded AI insights with citations, ' +
      'manage action items, detect overdue work, and send reminders through a real ' +
      'third-party integration. All business endpoints return a unified response ' +
      'envelope and echo a request trace id.',
  },
  servers: [
    { url: '/', description: 'This server' },
    ...(env.evaluation.deployedUrl?.startsWith('http')
      ? [{ url: env.evaluation.deployedUrl, description: 'Deployed' }]
      : []),
  ],
  tags: [
    { name: 'Auth' },
    { name: 'Meetings' },
    { name: 'Action Items' },
    { name: 'Reminders' },
    { name: 'System' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      SuccessEnvelope: {
        type: 'object',
        properties: {
          traceId: { type: 'string', example: 'b1f2c3...' },
          success: { type: 'boolean', example: true },
          data: {},
          meta: { type: 'object', nullable: true },
        },
        required: ['traceId', 'success', 'data'],
      },
      ErrorEnvelope: {
        type: 'object',
        properties: {
          traceId: { type: 'string' },
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string', example: 'Meeting title is required' },
              details: {},
            },
            required: ['code', 'message'],
          },
        },
        required: ['traceId', 'success', 'error'],
      },
      TranscriptSegment: {
        type: 'object',
        properties: {
          timestamp: { type: 'string', example: '00:10' },
          speaker: { type: 'string', example: 'John' },
          text: { type: 'string', example: 'We should launch next Friday.' },
        },
        required: ['timestamp', 'speaker', 'text'],
      },
      Citation: {
        type: 'object',
        properties: { timestamp: { type: 'string', example: '00:10' } },
        required: ['timestamp'],
      },
      Insight: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          citations: { type: 'array', items: { $ref: '#/components/schemas/Citation' } },
        },
      },
      Meeting: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          title: { type: 'string' },
          participants: { type: 'array', items: { type: 'string', format: 'email' } },
          meetingDate: { type: 'string', format: 'date-time' },
          transcript: { type: 'array', items: { $ref: '#/components/schemas/TranscriptSegment' } },
          ownerId: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      ActionItem: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          meetingId: { type: 'string', nullable: true },
          task: { type: 'string' },
          assignee: { type: 'string', nullable: true },
          status: { type: 'string', enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED'] },
          dueDate: { type: 'string', format: 'date-time', nullable: true },
          citations: { type: 'array', items: { $ref: '#/components/schemas/Citation' } },
          source: { type: 'string', enum: ['MANUAL', 'AI'] },
          isOverdue: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
    },
    responses: {
      Unauthorized: {
        description: 'Missing or invalid token',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' } } },
      },
      ValidationError: {
        description: 'Request validation failed',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' } } },
      },
      NotFound: {
        description: 'Resource not found',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' } } },
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Liveness probe',
        security: [],
        responses: { 200: { description: 'Service is up' } },
      },
    },
    '/api/evaluation': {
      get: {
        tags: ['System'],
        summary: 'Submission metadata',
        security: [],
        responses: { 200: { description: 'Evaluation metadata' } },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8 },
                  name: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Created', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessEnvelope' } } } },
          400: { $ref: '#/components/responses/ValidationError' },
          409: { description: 'Email already registered' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in and receive a JWT',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: { email: { type: 'string', format: 'email' }, password: { type: 'string' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Authenticated', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessEnvelope' } } } },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/auth/me': {
      get: { tags: ['Auth'], summary: 'Current user', responses: { 200: { description: 'OK' }, 401: { $ref: '#/components/responses/Unauthorized' } } },
    },
    '/api/meetings': {
      post: {
        tags: ['Meetings'],
        summary: 'Create a meeting',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['title', 'participants', 'meetingDate', 'transcript'],
                properties: {
                  title: { type: 'string', example: 'Sprint Planning' },
                  participants: { type: 'array', items: { type: 'string', format: 'email' }, example: ['alice@example.com', 'bob@example.com'] },
                  meetingDate: { type: 'string', format: 'date-time', example: '2026-05-20T10:00:00Z' },
                  transcript: { type: 'array', items: { $ref: '#/components/schemas/TranscriptSegment' } },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Created' }, 400: { $ref: '#/components/responses/ValidationError' }, 401: { $ref: '#/components/responses/Unauthorized' } },
      },
      get: {
        tags: ['Meetings'],
        summary: 'List meetings (paginated)',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Filter by title (contains)' },
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
        ],
        responses: { 200: { description: 'OK' }, 401: { $ref: '#/components/responses/Unauthorized' } },
      },
    },
    '/api/meetings/{id}': {
      get: {
        tags: ['Meetings'],
        summary: 'Get a meeting (with analysis if present)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: 'OK' }, 404: { $ref: '#/components/responses/NotFound' }, 401: { $ref: '#/components/responses/Unauthorized' } },
      },
    },
    '/api/meetings/{id}/analyze': {
      post: {
        tags: ['Meetings'],
        summary: 'Generate grounded, cited insights for a meeting',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: 'Analysis (summary, actionItems, decisions, followUps — each cited)' }, 404: { $ref: '#/components/responses/NotFound' }, 401: { $ref: '#/components/responses/Unauthorized' } },
      },
    },
    '/api/action-items': {
      post: {
        tags: ['Action Items'],
        summary: 'Create an action item',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['task'],
                properties: {
                  task: { type: 'string' },
                  assignee: { type: 'string' },
                  meetingId: { type: 'string', format: 'uuid' },
                  dueDate: { type: 'string', format: 'date-time' },
                  status: { type: 'string', enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED'] },
                  citations: { type: 'array', items: { $ref: '#/components/schemas/Citation' } },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Created' }, 400: { $ref: '#/components/responses/ValidationError' }, 422: { description: 'Citations not grounded in transcript' } },
      },
      get: {
        tags: ['Action Items'],
        summary: 'List action items (filterable)',
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED'] } },
          { name: 'assignee', in: 'query', schema: { type: 'string' } },
          { name: 'meetingId', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: { 200: { description: 'OK' }, 401: { $ref: '#/components/responses/Unauthorized' } },
      },
    },
    '/api/action-items/overdue': {
      get: { tags: ['Action Items'], summary: 'List overdue action items', responses: { 200: { description: 'OK' }, 401: { $ref: '#/components/responses/Unauthorized' } } },
    },
    '/api/action-items/{id}/status': {
      patch: {
        tags: ['Action Items'],
        summary: 'Update action item status',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED'] } } },
            },
          },
        },
        responses: { 200: { description: 'Updated' }, 400: { $ref: '#/components/responses/ValidationError' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/reminders/run': {
      post: { tags: ['Reminders'], summary: 'Trigger one reminder pass now', responses: { 200: { description: 'Run summary' }, 401: { $ref: '#/components/responses/Unauthorized' } } },
    },
    '/api/reminders': {
      get: {
        tags: ['Reminders'],
        summary: 'Reminder history (your action items)',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: { 200: { description: 'OK' }, 401: { $ref: '#/components/responses/Unauthorized' } },
      },
    },
  },
} as const;
