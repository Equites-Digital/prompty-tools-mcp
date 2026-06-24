import { PromptyNotFoundError, PromptyValidationError } from "@prompty-tools/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callToolError,
  callToolOk,
  setupToolTest,
  type ToolTestContext,
} from "../test-utils/harness.js";
import { fakePage } from "../test-utils/prompty.js";

const COLLECTION_RESOURCES = [
  {
    key: "tones" as const,
    singular: "tone_collection",
    plural: "tone_collections",
    itemLabel: "tones",
  },
  {
    key: "constraints" as const,
    singular: "constraint_collection",
    plural: "constraint_collections",
    itemLabel: "constraints",
  },
] as const;

describe.each(COLLECTION_RESOURCES)(
  "$singular tools",
  ({ key, singular, plural }) => {
    let ctx: ToolTestContext;

    beforeEach(async () => {
      ctx = await setupToolTest();
    });

    afterEach(async () => {
      await ctx.server.close();
    });

    it(`search_${plural} forwards list params and returns a page result`, async () => {
      ctx.stub[key].collections.list.mockResolvedValue(
        fakePage([{ id: "c1", name: "Favourites" }]),
      );
      const result = await callToolOk(ctx.mcp, `search_${plural}`, { scope: "mine", search: "fav" });
      expect(ctx.stub[key].collections.list).toHaveBeenCalledWith({ scope: "mine", search: "fav" });
      expect(result).toMatchObject({ items: [{ id: "c1", name: "Favourites" }] });
    });

    it(`get_${singular} returns the detail including items`, async () => {
      ctx.stub[key].collections.get.mockResolvedValue({ id: "c1", name: "Favourites", items: [] });
      const result = await callToolOk(ctx.mcp, `get_${singular}`, { id: "c1" });
      expect(ctx.stub[key].collections.get).toHaveBeenCalledWith("c1");
      expect(result).toMatchObject({ id: "c1", items: [] });
    });

    it(`get_${singular} surfaces 404 as a tool error`, async () => {
      ctx.stub[key].collections.get.mockRejectedValue(new PromptyNotFoundError("missing", 404));
      const text = await callToolError(ctx.mcp, `get_${singular}`, { id: "missing" });
      expect(text).toContain("HTTP 404");
    });

    it(`create_${singular} sends the required fields`, async () => {
      ctx.stub[key].collections.create.mockResolvedValue({ id: "c-new", name: "Q4 Style" });
      const result = await callToolOk(ctx.mcp, `create_${singular}`, {
        name: "Q4 Style",
        isPublic: false,
      });
      expect(ctx.stub[key].collections.create).toHaveBeenCalledWith({
        name: "Q4 Style",
        isPublic: false,
      });
      expect(result).toMatchObject({ id: "c-new" });
    });

    it(`create_${singular} forwards description, tags, and itemIds`, async () => {
      ctx.stub[key].collections.create.mockResolvedValue({ id: "c-new" });
      await callToolOk(ctx.mcp, `create_${singular}`, {
        name: "Q4 Style",
        isPublic: true,
        description: "For Q4",
        tags: ["q4"],
        itemIds: ["b1", "b2"],
      });
      expect(ctx.stub[key].collections.create).toHaveBeenCalledWith({
        name: "Q4 Style",
        isPublic: true,
        description: "For Q4",
        tags: ["q4"],
        itemIds: ["b1", "b2"],
      });
    });

    it(`create_${singular} requires an explicit isPublic choice`, async () => {
      await expect(
        callToolOk(ctx.mcp, `create_${singular}`, { name: "Q4 Style" }),
      ).rejects.toThrowError(/invalid arguments|isPublic/i);
      expect(ctx.stub[key].collections.create).not.toHaveBeenCalled();
    });

    it(`update_${singular} sends the full state and confirms`, async () => {
      ctx.stub[key].collections.update.mockResolvedValue(undefined);
      const result = await callToolOk(ctx.mcp, `update_${singular}`, {
        id: "c1",
        name: "Q4 Style v2",
        description: "Updated",
        isPublic: true,
        tags: ["q4"],
      });
      expect(ctx.stub[key].collections.update).toHaveBeenCalledWith("c1", {
        name: "Q4 Style v2",
        description: "Updated",
        isPublic: true,
        tags: ["q4"],
      });
      expect(result).toEqual({ success: true, id: "c1" });
    });

    it(`update_${singular} works with only the required name`, async () => {
      ctx.stub[key].collections.update.mockResolvedValue(undefined);
      await callToolOk(ctx.mcp, `update_${singular}`, { id: "c1", name: "Renamed" });
      expect(ctx.stub[key].collections.update).toHaveBeenCalledWith("c1", { name: "Renamed" });
    });

    it(`set_${singular}_items replaces the item list and confirms`, async () => {
      ctx.stub[key].collections.setItems.mockResolvedValue(undefined);
      const result = await callToolOk(ctx.mcp, `set_${singular}_items`, {
        id: "c1",
        itemIds: ["b1", "b2"],
      });
      expect(ctx.stub[key].collections.setItems).toHaveBeenCalledWith("c1", ["b1", "b2"]);
      expect(result).toEqual({ success: true, id: "c1" });
    });

    it(`set_${singular}_items accepts an empty list to clear all items`, async () => {
      ctx.stub[key].collections.setItems.mockResolvedValue(undefined);
      await callToolOk(ctx.mcp, `set_${singular}_items`, { id: "c1", itemIds: [] });
      expect(ctx.stub[key].collections.setItems).toHaveBeenCalledWith("c1", []);
    });

    it("surfaces platform errors as tool errors", async () => {
      ctx.stub[key].collections.create.mockRejectedValue(
        new PromptyValidationError("Name too long", 400),
      );
      const text = await callToolError(ctx.mcp, `create_${singular}`, {
        name: "x",
        isPublic: true,
      });
      expect(text).toContain("HTTP 400");
      expect(text).toContain("Name too long");
    });
  },
);
