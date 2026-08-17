import Fastify, { FastifyInstance } from 'fastify';
import helmet from '@fastify/helmet';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { mentionRoutes } from './modules/mentions/mention.routes.js';
import { AppError } from './shared/errors/app-error.js';

export function buildApp(): FastifyInstance {
  const app = Fastify({
    logger: process.env.NODE_ENV !== 'test',
    bodyLimit: 15 * 1024 * 1024,
    ajv: {
      customOptions: {
        strict: false,
      },
    },
  });

  app.register(helmet, {
    contentSecurityPolicy: false,
  });

  app.register(swagger, {
    openapi: {
      info: {
        title: 'Mentions API Service',
        description: 'REST API for media mention ingestion, search, and aggregation',
        version: '1.0.0',
      },
      tags: [
        { name: 'Mentions', description: 'Mention ingestion, search, and statistics endpoints' },
        { name: 'System', description: 'Service health and operational status' },
      ],
    },
  });

  app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: false,
    },
    staticCSP: true,
  });

  app.get('/', { schema: { hide: true } }, async (_request, reply) => {
    return reply.redirect('/docs');
  });

  app.get(
    '/health',
    {
      schema: {
        description: 'Check service health status',
        tags: ['System'],
        response: {
          200: {
            type: 'object',
            properties: {
              status: { type: 'string' },
              timestamp: { type: 'string' },
            },
          },
        },
      },
    },
    async () => ({
      status: 'ok',
      timestamp: new Date().toISOString(),
    }),
  );

  app.register(mentionRoutes);

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        status: 'error',
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
        },
      });
    }

    if (error.validation || error.statusCode === 400) {
      return reply.status(400).send({
        status: 'error',
        error: {
          code: 'VALIDATION_ERROR',
          message: error.message || 'Invalid request payload or query parameter',
        },
      });
    }

    if (error.statusCode === 413) {
      return reply.status(413).send({
        status: 'error',
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Request payload exceeds maximum allowed size (15MB)',
        },
      });
    }

    request.log.error(error);
    return reply.status(500).send({
      status: 'error',
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected internal server error occurred',
      },
    });
  });

  return app;
}
