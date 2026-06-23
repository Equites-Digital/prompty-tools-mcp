import type { CollectionCreateInput, CollectionUpdateInput } from "@prompty-tools/core";
import { z } from "zod";
import {
  defineTool,
  IDEMPOTENT_WRITE,
  NON_DESTRUCTIVE_WRITE,
  READ_ONLY,
  type RegisteredTool,
} from "./definition.js";
import { idSchema, isPublicField, listParamsShape, tagsField, toListParams } from "./params.js";
import { toPageResult } from "./results.js";

export const toneCollectionTools: readonly RegisteredTool[] = [
  defineTool({
    name: "search_tone_collections",
    description: "Search or list tone collections (named, curated sets of tones). A collection groups related tones for reuse across prompts.",
    annotations: READ_ONLY,
    inputSchema: listParamsShape,
    handler: async (client, args) =>
      toPageResult(await client.tones.collections.list(toListParams(args))),
  }),
  defineTool({
    name: "get_tone_collection",
    description: "Fetch one tone collection by id, including its full list of tones.",
    annotations: READ_ONLY,
    inputSchema: { id: idSchema.describe("Tone collection id.") },
    handler: (client, args) => client.tones.collections.get(args.id),
  }),
  defineTool({
    name: "create_tone_collection",
    description: "Create a tone collection. Optionally seed it with tone ids via itemIds; items can also be set later with set_tone_collection_items.",
    annotations: NON_DESTRUCTIVE_WRITE,
    inputSchema: {
      name: z.string().min(1).describe("Collection name."),
      isPublic: isPublicField,
      description: z.string().optional().describe("What this collection groups."),
      tags: tagsField,
      itemIds: z
        .array(idSchema)
        .optional()
        .describe("Tone ids to seed the collection with. Obtainable from search_tones or create_tone."),
    },
    handler: (client, args) => {
      const input: CollectionCreateInput = {
        name: args.name,
        isPublic: args.isPublic,
        ...(args.description !== undefined && { description: args.description }),
        ...(args.tags !== undefined && { tags: args.tags }),
        ...(args.itemIds !== undefined && { itemIds: args.itemIds }),
      };
      return client.tones.collections.create(input);
    },
  }),
  defineTool({
    name: "update_tone_collection",
    description: "Update a tone collection's metadata. Takes the full new state: name is required even when unchanged. Use set_tone_collection_items to change the tones inside.",
    annotations: NON_DESTRUCTIVE_WRITE,
    inputSchema: {
      id: idSchema.describe("Tone collection id."),
      name: z.string().min(1).describe("Collection name (required even when unchanged)."),
      description: z.string().optional().describe("New description."),
      isPublic: z.boolean().optional().describe("Optionally change visibility."),
      tags: tagsField,
    },
    handler: async (client, args) => {
      const input: CollectionUpdateInput = {
        name: args.name,
        ...(args.description !== undefined && { description: args.description }),
        ...(args.isPublic !== undefined && { isPublic: args.isPublic }),
        ...(args.tags !== undefined && { tags: args.tags }),
      };
      await client.tones.collections.update(args.id, input);
      return { success: true, id: args.id };
    },
  }),
  defineTool({
    name: "set_tone_collection_items",
    description: "Replace the full list of tones in a tone collection. The provided itemIds become the complete set; tones not in the list are removed from the collection.",
    annotations: IDEMPOTENT_WRITE,
    inputSchema: {
      id: idSchema.describe("Tone collection id."),
      itemIds: z
        .array(idSchema)
        .describe("Complete list of tone ids the collection should contain after this call."),
    },
    handler: async (client, args) => {
      await client.tones.collections.setItems(args.id, args.itemIds);
      return { success: true, id: args.id };
    },
  }),
];
