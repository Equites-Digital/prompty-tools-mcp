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

export const constraintCollectionTools: readonly RegisteredTool[] = [
  defineTool({
    name: "search_constraint_collections",
    description: "Search or list constraint collections (named, curated sets of constraints). A collection groups related constraints for reuse across prompts.",
    annotations: READ_ONLY,
    inputSchema: listParamsShape,
    handler: async (client, args) =>
      toPageResult(await client.constraints.collections.list(toListParams(args))),
  }),
  defineTool({
    name: "get_constraint_collection",
    description: "Fetch one constraint collection by id, including its full list of constraints.",
    annotations: READ_ONLY,
    inputSchema: { id: idSchema.describe("Constraint collection id.") },
    handler: (client, args) => client.constraints.collections.get(args.id),
  }),
  defineTool({
    name: "create_constraint_collection",
    description: "Create a constraint collection. Optionally seed it with constraint ids via itemIds; items can also be set later with set_constraint_collection_items.",
    annotations: NON_DESTRUCTIVE_WRITE,
    inputSchema: {
      name: z.string().min(1).describe("Collection name."),
      isPublic: isPublicField,
      description: z.string().optional().describe("What this collection groups."),
      tags: tagsField,
      itemIds: z
        .array(idSchema)
        .optional()
        .describe("Constraint ids to seed the collection with. Obtainable from search_constraints or create_constraint."),
    },
    handler: (client, args) => {
      const input: CollectionCreateInput = {
        name: args.name,
        isPublic: args.isPublic,
        ...(args.description !== undefined && { description: args.description }),
        ...(args.tags !== undefined && { tags: args.tags }),
        ...(args.itemIds !== undefined && { itemIds: args.itemIds }),
      };
      return client.constraints.collections.create(input);
    },
  }),
  defineTool({
    name: "update_constraint_collection",
    description: "Update a constraint collection's metadata. Takes the full new state: name is required even when unchanged. Use set_constraint_collection_items to change the constraints inside.",
    annotations: NON_DESTRUCTIVE_WRITE,
    inputSchema: {
      id: idSchema.describe("Constraint collection id."),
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
      await client.constraints.collections.update(args.id, input);
      return { success: true, id: args.id };
    },
  }),
  defineTool({
    name: "set_constraint_collection_items",
    description: "Replace the full list of constraints in a constraint collection. The provided itemIds become the complete set; constraints not in the list are removed from the collection.",
    annotations: IDEMPOTENT_WRITE,
    inputSchema: {
      id: idSchema.describe("Constraint collection id."),
      itemIds: z
        .array(idSchema)
        .describe("Complete list of constraint ids the collection should contain after this call."),
    },
    handler: async (client, args) => {
      await client.constraints.collections.setItems(args.id, args.itemIds);
      return { success: true, id: args.id };
    },
  }),
];
