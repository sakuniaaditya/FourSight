import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
} from '@aws-sdk/lib-dynamodb';

/**
 * DynamoDB single-table adapter.
 * Table: PK (S) / SK (S); GSI1: GSI1PK (S) / GSI1SK (S). Encrypted with a customer-managed KMS key (see infrastructure).
 */
export function createDynamoStore({ tableName, region }) {
  const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region }), {
    marshallOptions: { removeUndefinedValues: true },
  });

  async function queryAll(input) {
    const items = [];
    let ExclusiveStartKey;
    do {
      const res = await doc.send(new QueryCommand({ ...input, ExclusiveStartKey }));
      items.push(...(res.Items || []));
      ExclusiveStartKey = res.LastEvaluatedKey;
    } while (ExclusiveStartKey);
    return items;
  }

  return {
    kind: 'dynamodb',
    async get(PK, SK) {
      const res = await doc.send(new GetCommand({ TableName: tableName, Key: { PK, SK } }));
      return res.Item || null;
    },
    async put(item) {
      await doc.send(new PutCommand({ TableName: tableName, Item: item }));
      return item;
    },
    async putIfAbsent(item) {
      try {
        await doc.send(
          new PutCommand({ TableName: tableName, Item: item, ConditionExpression: 'attribute_not_exists(PK)' }),
        );
        return true;
      } catch (err) {
        if (err.name === 'ConditionalCheckFailedException') return false;
        throw err;
      }
    },
    async delete(PK, SK) {
      await doc.send(new DeleteCommand({ TableName: tableName, Key: { PK, SK } }));
    },
    async query(PK, skPrefix = '') {
      return queryAll({
        TableName: tableName,
        KeyConditionExpression: skPrefix ? 'PK = :pk AND begins_with(SK, :sk)' : 'PK = :pk',
        ExpressionAttributeValues: skPrefix ? { ':pk': PK, ':sk': skPrefix } : { ':pk': PK },
      });
    },
    async queryGsi1(GSI1PK, skPrefix = '') {
      return queryAll({
        TableName: tableName,
        IndexName: 'GSI1',
        KeyConditionExpression: skPrefix ? 'GSI1PK = :pk AND begins_with(GSI1SK, :sk)' : 'GSI1PK = :pk',
        ExpressionAttributeValues: skPrefix ? { ':pk': GSI1PK, ':sk': skPrefix } : { ':pk': GSI1PK },
      });
    },
    async clear() {
      throw new Error('clear() is disabled for DynamoDB');
    },
    async isEmpty() {
      const res = await doc.send(new ScanCommand({ TableName: tableName, Limit: 1 }));
      return !res.Items?.length;
    },
    flush() {},
  };
}
