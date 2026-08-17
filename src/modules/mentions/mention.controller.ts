import { FastifyReply, FastifyRequest } from 'fastify';
import { MentionService, mentionService } from './mention.service.js';
import { searchMentionsQuerySchema, statsQuerySchema } from './mention.schema.js';
import { ValidationError } from '../../shared/errors/app-error.js';

export class MentionController {
  constructor(private readonly service: MentionService = mentionService) {}

  /**
   * POST /internal/mentions/bulk
   */
  async bulkIngest(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const body = request.body;
    if (!body || !Array.isArray(body)) {
      throw new ValidationError('Request body must be a JSON array of mention objects');
    }

    const result = await this.service.ingestBulk(body);
    reply.status(201).send({
      status: 'success',
      data: result,
    });
  }

  /**
   * GET /mentions
   */
  async search(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const parseResult = searchMentionsQuerySchema.safeParse(request.query);
    if (!parseResult.success) {
      const issue = parseResult.error.issues[0];
      throw new ValidationError(
        issue?.message || 'Invalid search query parameters',
        parseResult.error.format(),
      );
    }

    const result = await this.service.searchMentions(parseResult.data);
    reply.status(200).send({
      status: 'success',
      data: result.data,
      pagination: result.pagination,
    });
  }

  /**
   * GET /mentions/stats
   */
  async getStats(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const parseResult = statsQuerySchema.safeParse(request.query);
    if (!parseResult.success) {
      const issue = parseResult.error.issues[0];
      throw new ValidationError(
        issue?.message || "Parameter 'group_by' must be 'source' or 'day'",
        parseResult.error.format(),
      );
    }

    const result = await this.service.getStats(parseResult.data.group_by);
    reply.status(200).send({
      status: 'success',
      ...result,
    });
  }
}

export const mentionController = new MentionController();
