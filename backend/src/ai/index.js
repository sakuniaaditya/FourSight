import { config } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { retrieveLocal } from './localRetriever.js';
import { retrieveBedrock } from './bedrockRetriever.js';
import { generateLocal } from './localGenerator.js';
import { generateBedrock } from './bedrockGenerator.js';

/**
 * Provider façade.
 *  - local:   BM25 over chunks in the DB + extractive grounded generator (no AWS needed).
 *  - bedrock: Bedrock Knowledge Base Retrieve (if configured, else DB chunks) + Bedrock Converse.
 * If Bedrock fails at runtime we degrade to the local generator and say so.
 */
export function getAiProvider() {
  const useBedrock = config.aiProvider === 'bedrock';
  return {
    name: useBedrock ? 'bedrock' : 'local',
    async retrieve(args) {
      if (useBedrock && config.BEDROCK_KNOWLEDGE_BASE_ID) {
        try {
          return await retrieveBedrock(args);
        } catch (err) {
          logger.warn('bedrock_kb_retrieve_failed_fallback_local', { err: err.message });
        }
      }
      return retrieveLocal(args);
    },
    async generate(args) {
      if (useBedrock) {
        try {
          return { ...(await generateBedrock(args)), provider: 'bedrock' };
        } catch (err) {
          logger.warn('bedrock_generate_failed_fallback_local', { err: err.message });
          return { ...generateLocal(args), provider: 'local-fallback' };
        }
      }
      return { ...generateLocal(args), provider: 'local' };
    },
  };
}
