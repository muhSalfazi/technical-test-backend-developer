import { FastifyInstance } from 'fastify';
import { mentionController } from './mention.controller.js';

export async function mentionRoutes(fastify: FastifyInstance): Promise<void> {
  // 1. Bulk Ingest
  fastify.post(
    '/internal/mentions/bulk',
    {
      schema: {
        tags: ['Mentions'],
        summary: 'Bulk Ingest Mentions',
        description:
          'Ingests a batch of raw mentions with automated normalization and database-level idempotency.',
        body: {
          type: 'array',
          description: 'Array of raw mention objects',
          items: {
            type: 'object',
            required: ['external_id', 'source', 'content', 'url'],
            properties: {
              external_id: {
                type: 'string',
                description: 'Unique identifier from publisher or platform',
                example: 'str-99120',
              },
              source: {
                type: 'string',
                description: 'Publisher or platform name',
                example: 'The Star',
              },
              title: {
                type: ['string', 'null'],
                description: 'Title of mention or article',
                example: 'Ringgit strengthens against US dollar in early trade',
              },
              content: {
                type: 'string',
                description: 'Body content (HTML tags are automatically stripped)',
                example: 'The ringgit opened higher against the greenback on Monday.',
              },
              url: {
                type: 'string',
                description: 'Direct URL to article or post',
                example: 'https://www.thestar.com.my/business/2026/08/10/ringgit-strengthens',
              },
              author: {
                type: ['string', 'null'],
                description: 'Author name or handle',
                example: 'Aisyah Rahman',
              },
              published_at: {
                type: ['string', 'number', 'null'],
                description:
                  'Publication datetime (ISO-8601, SQL datetime, Unix epoch seconds, or DD/MM/YYYY)',
                example: '2026-08-10T08:15:00Z',
              },
              engagement: {
                type: ['number', 'string'],
                description: 'Engagement metric (integer or comma-formatted string)',
                example: 415,
              },
            },
          },
        },
        response: {
          201: {
            type: 'object',
            properties: {
              status: { type: 'string', example: 'success' },
              data: {
                type: 'object',
                properties: {
                  total_received: { type: 'number', example: 15 },
                  inserted: { type: 'number', example: 14 },
                  updated: { type: 'number', example: 0 },
                  failed: { type: 'number', example: 0 },
                },
              },
            },
          },
        },
      },
    },
    mentionController.bulkIngest.bind(mentionController),
  );

  // 2. Search Mentions
  fastify.get(
    '/mentions',
    {
      schema: {
        tags: ['Mentions'],
        summary: 'Search Mentions',
        description:
          'Searches mentions with multi-parameter filtering, stable sorting, and pagination.',
        querystring: {
          type: 'object',
          properties: {
            q: {
              type: 'string',
              description: 'Keyword search in title and content',
              example: 'ringgit',
            },
            source: {
              type: 'string',
              description: 'Filter by publisher name (e.g. The Star, Twitter, Malaysiakini)',
              example: 'The Star',
            },
            from: {
              type: 'string',
              description: 'Start publication date (inclusive, YYYY-MM-DD or ISO-8601)',
              example: '2026-08-01',
            },
            to: {
              type: 'string',
              description: 'End publication date (inclusive, YYYY-MM-DD or ISO-8601)',
              example: '2026-08-31',
            },
            page: {
              type: 'integer',
              minimum: 1,
              default: 1,
              description: 'Page number for offset pagination',
            },
            limit: {
              type: 'integer',
              minimum: 1,
              maximum: 100,
              default: 20,
              description: 'Number of items per page (maximum 100)',
            },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              status: { type: 'string', example: 'success' },
              data: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    external_id: { type: 'string' },
                    source: { type: 'string' },
                    title: { type: ['string', 'null'] },
                    content: { type: 'string' },
                    raw_content: { type: ['string', 'null'] },
                    url: { type: 'string' },
                    author: { type: ['string', 'null'] },
                    published_at: { type: ['string', 'null'] },
                    engagement: { type: 'number' },
                    created_at: { type: 'string' },
                    updated_at: { type: 'string' },
                  },
                },
              },
              pagination: {
                type: 'object',
                properties: {
                  page: { type: 'number' },
                  limit: { type: 'number' },
                  total_items: { type: 'number' },
                  total_pages: { type: 'number' },
                },
              },
            },
          },
        },
      },
    },
    mentionController.search.bind(mentionController),
  );

  // 3. Mention Statistics
  fastify.get(
    '/mentions/stats',
    {
      schema: {
        tags: ['Mentions'],
        summary: 'Get Mention Statistics',
        description: 'Computes real-time mention counts grouped by publisher source or publication day.',
        querystring: {
          type: 'object',
          required: ['group_by'],
          properties: {
            group_by: {
              type: 'string',
              enum: ['source', 'day'],
              description: 'Aggregation dimension: source or day',
              example: 'source',
            },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              status: { type: 'string', example: 'success' },
              data: {
                type: 'array',
                items: {
                  type: 'object',
                  additionalProperties: true,
                },
              },
              meta: {
                type: 'object',
                properties: {
                  null_published_at_count: { type: 'number' },
                },
              },
            },
          },
        },
      },
    },
    mentionController.getStats.bind(mentionController),
  );
}
