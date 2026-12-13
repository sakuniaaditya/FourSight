import { config } from '../config/env.js';

let client;
async function getClient() {
  if (!client) {
    const mod = await import('@aws-sdk/client-bedrock-agent-runtime');
    client = { mod, c: new mod.BedrockAgentRuntimeClient({ region: config.AWS_REGION }) };
  }
  return client;
}

/**
 * Amazon Bedrock Knowledge Base retrieval (S3 Vectors / any KB vector store).
 *
 * SECURITY (two layers):
 *  1. A metadata filter restricts the vector search to this org and the user's
 *     permitted visibility levels (sidecar *.metadata.json written on upload).
 *  2. Results are post-filtered against `allowedDocs` computed from the database,
 *     so a stale/misconfigured index still cannot leak a forbidden document.
 */
export async function retrieveBedrock({ orgId, query, allowedDocs, allowedVisibilities, topK = 6 }) {
  if (!config.BEDROCK_KNOWLEDGE_BASE_ID) throw new Error('BEDROCK_KNOWLEDGE_BASE_ID is not configured');
  const { mod, c } = await getClient();
  const res = await c.send(
    new mod.RetrieveCommand({
      knowledgeBaseId: config.BEDROCK_KNOWLEDGE_BASE_ID,
      retrievalQuery: { text: query },
      retrievalConfiguration: {
        vectorSearchConfiguration: {
          numberOfResults: topK * 2,
          filter: {
            andAll: [
              { equals: { key: 'orgId', value: orgId } },
              { in: { key: 'visibility', value: allowedVisibilities } },
            ],
          },
        },
      },
    }),
  );

  return (res.retrievalResults || [])
    .map((r, i) => ({
      documentId: r.metadata?.documentId,
      chunkIndex: i,
      section: r.metadata?.section || null,
      text: r.content?.text || '',
      score: Number((r.score ?? 0).toFixed(3)),
      coverage: r.score ?? 0,
      orgId: r.metadata?.orgId,
    }))
    .filter((r) => r.orgId === orgId && allowedDocs.has(r.documentId))
    .slice(0, topK);
}

/** Kick off KB ingestion after an upload/delete so the index stays fresh. */
export async function startIngestion() {
  if (!config.BEDROCK_KNOWLEDGE_BASE_ID || !config.BEDROCK_DATA_SOURCE_ID) return null;
  const mod = await import('@aws-sdk/client-bedrock-agent');
  const agent = new mod.BedrockAgentClient({ region: config.AWS_REGION });
  try {
    const res = await agent.send(
      new mod.StartIngestionJobCommand({
        knowledgeBaseId: config.BEDROCK_KNOWLEDGE_BASE_ID,
        dataSourceId: config.BEDROCK_DATA_SOURCE_ID,
      }),
    );
    return res.ingestionJob?.ingestionJobId || null;
  } catch (err) {
    // A job already running will pick up the new object on its next sync.
    if (err.name === 'ConflictException') return null;
    throw err;
  }
}
