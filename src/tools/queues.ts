import type { MarkQueueItemInput, QueueCreateInput, QueueItemListParams, QueueListParams } from "@prompty-tools/core";
import { z } from "zod";
import {
  defineTool,
  IDEMPOTENT_WRITE,
  NON_DESTRUCTIVE_WRITE,
  READ_ONLY,
  type RegisteredTool,
} from "./definition.js";
import { idSchema } from "./params.js";
import { toPageResult } from "./results.js";

const queuePageSizeSchema = z.union([
  z.literal(6),
  z.literal(12),
  z.literal(24),
  z.literal(48),
  z.literal(100),
]);

const queueItemStatusSchema = z.enum(["pending", "in_progress", "succeeded", "failed"]);

export const queueTools: readonly RegisteredTool[] = [
  defineTool({
    name: "search_queues",
    description: "Search or list queues (ordered collections of prompts for batch processing).",
    annotations: READ_ONLY,
    inputSchema: {
      page: z.number().int().min(1).optional().describe("1-based page number. Default: 1."),
      pageSize: queuePageSizeSchema.optional().describe("Items per page. Default: 12."),
      search: z.string().max(200).optional().describe("Full-text search over queue names. Max 200 characters."),
    },
    handler: async (client, args) => {
      const params: QueueListParams = {};
      if (args.page !== undefined) params.page = args.page;
      if (args.pageSize !== undefined) params.pageSize = args.pageSize;
      if (args.search !== undefined) params.search = args.search;
      return toPageResult(await client.queues.list(params));
    },
  }),
  defineTool({
    name: "create_queue",
    description: "Create a queue for batch-processing prompts. Add prompts with add_prompt_to_queue, then process them with dequeue_queue.",
    annotations: NON_DESTRUCTIVE_WRITE,
    inputSchema: {
      name: z.string().min(1).describe("Queue name."),
      description: z.string().optional().describe("What this queue is for."),
    },
    handler: (client, args) => {
      const input: QueueCreateInput = {
        name: args.name,
        ...(args.description !== undefined && { description: args.description }),
      };
      return client.queues.create(input);
    },
  }),
  defineTool({
    name: "list_queue_items",
    description: "List items in a queue. Each item tracks a prompt and its processing status (pending, in_progress, succeeded, failed).",
    annotations: READ_ONLY,
    inputSchema: {
      id: idSchema.describe("Queue id."),
      page: z.number().int().min(1).optional().describe("1-based page number. Default: 1."),
      pageSize: queuePageSizeSchema.optional().describe("Items per page. Default: 20."),
      status: queueItemStatusSchema.optional().describe("Filter by processing status."),
    },
    handler: async (client, args) => {
      const params: QueueItemListParams = {};
      if (args.page !== undefined) params.page = args.page;
      if (args.pageSize !== undefined) params.pageSize = args.pageSize;
      if (args.status !== undefined) params.status = args.status;
      return toPageResult(await client.queues.listItems(args.id, params));
    },
  }),
  defineTool({
    name: "add_prompt_to_queue",
    description: "Add a prompt to a queue for batch processing. Reversible with remove_queue_item.",
    annotations: NON_DESTRUCTIVE_WRITE,
    inputSchema: {
      id: idSchema.describe("Queue id."),
      promptId: idSchema.describe("Prompt id to enqueue."),
    },
    handler: (client, args) => client.queues.addItem(args.id, args.promptId),
  }),
  defineTool({
    name: "dequeue_queue",
    description: "Dequeue the next pending item from a queue. Returns the item with its compiled prompt text (compiledPrompt), or null if the queue is empty. Use mark_queue_item to report the outcome once processing is complete.",
    annotations: NON_DESTRUCTIVE_WRITE,
    inputSchema: {
      id: idSchema.describe("Queue id."),
    },
    handler: (client, args) => client.queues.dequeue(args.id),
  }),
  defineTool({
    name: "mark_queue_item",
    description: "Mark a queue item as succeeded or failed after processing. This is required to move items out of the in_progress state.",
    annotations: NON_DESTRUCTIVE_WRITE,
    inputSchema: {
      id: idSchema.describe("Queue id."),
      itemId: idSchema.describe("Queue item id, from list_queue_items or dequeue_queue."),
      status: z.enum(["succeeded", "failed"]).describe("Terminal status to set on the item."),
      notes: z.string().optional().describe("Optional notes on the outcome, e.g. an error message on failure."),
    },
    handler: async (client, args) => {
      const input: MarkQueueItemInput = {
        status: args.status,
        ...(args.notes !== undefined && { notes: args.notes }),
      };
      await client.queues.markItem(args.id, args.itemId, input);
      return { success: true, id: args.id, itemId: args.itemId, status: args.status };
    },
  }),
  defineTool({
    name: "remove_queue_item",
    description: "Remove an item from a queue. Only the queue membership is removed; the prompt itself is not deleted. Reversible with add_prompt_to_queue.",
    annotations: IDEMPOTENT_WRITE,
    inputSchema: {
      id: idSchema.describe("Queue id."),
      itemId: idSchema.describe("Queue item id to remove."),
    },
    handler: async (client, args) => {
      await client.queues.removeItem(args.id, args.itemId);
      return { success: true, id: args.id, itemId: args.itemId };
    },
  }),
];
