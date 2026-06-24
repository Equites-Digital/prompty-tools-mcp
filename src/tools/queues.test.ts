import { PromptyNotFoundError } from "@prompty-tools/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callToolError,
  callToolOk,
  setupToolTest,
  type ToolTestContext,
} from "../test-utils/harness.js";
import { fakePage } from "../test-utils/prompty.js";

describe("queue tools", () => {
  let ctx: ToolTestContext;

  beforeEach(async () => {
    ctx = await setupToolTest();
  });

  afterEach(async () => {
    await ctx.server.close();
  });

  describe("search_queues", () => {
    it("forwards search params and returns a page result", async () => {
      ctx.stub.queues.list.mockResolvedValue(fakePage([{ id: "q1", name: "My Queue" }]));
      const result = await callToolOk(ctx.mcp, "search_queues", { search: "my", page: 2, pageSize: 12 });
      expect(ctx.stub.queues.list).toHaveBeenCalledWith({ search: "my", page: 2, pageSize: 12 });
      expect(result).toMatchObject({ items: [{ id: "q1", name: "My Queue" }] });
    });

    it("works with no params", async () => {
      ctx.stub.queues.list.mockResolvedValue(fakePage([]));
      await callToolOk(ctx.mcp, "search_queues", {});
      expect(ctx.stub.queues.list).toHaveBeenCalledWith({});
    });

    it("surfaces platform errors as tool errors", async () => {
      ctx.stub.queues.list.mockRejectedValue(new PromptyNotFoundError("not found", 404));
      const text = await callToolError(ctx.mcp, "search_queues", {});
      expect(text).toContain("HTTP 404");
    });
  });

  describe("create_queue", () => {
    it("sends name and returns the created queue", async () => {
      ctx.stub.queues.create.mockResolvedValue({ id: "q-new", name: "Batch", description: "" });
      const result = await callToolOk(ctx.mcp, "create_queue", { name: "Batch" });
      expect(ctx.stub.queues.create).toHaveBeenCalledWith({ name: "Batch" });
      expect(result).toMatchObject({ id: "q-new", name: "Batch" });
    });

    it("forwards description when provided", async () => {
      ctx.stub.queues.create.mockResolvedValue({ id: "q-new", name: "Batch", description: "nightly" });
      await callToolOk(ctx.mcp, "create_queue", { name: "Batch", description: "nightly" });
      expect(ctx.stub.queues.create).toHaveBeenCalledWith({ name: "Batch", description: "nightly" });
    });

    it("omits description when not provided", async () => {
      ctx.stub.queues.create.mockResolvedValue({ id: "q-new", name: "Q", description: "" });
      await callToolOk(ctx.mcp, "create_queue", { name: "Q" });
      expect(ctx.stub.queues.create).toHaveBeenCalledWith({ name: "Q" });
    });
  });

  describe("list_queue_items", () => {
    it("forwards queue id and returns a page result", async () => {
      ctx.stub.queues.listItems.mockResolvedValue(fakePage([{ id: "i1", status: "pending" }]));
      const result = await callToolOk(ctx.mcp, "list_queue_items", { id: "q1" });
      expect(ctx.stub.queues.listItems).toHaveBeenCalledWith("q1", {});
      expect(result).toMatchObject({ items: [{ id: "i1", status: "pending" }] });
    });

    it("forwards status filter", async () => {
      ctx.stub.queues.listItems.mockResolvedValue(fakePage([]));
      await callToolOk(ctx.mcp, "list_queue_items", { id: "q1", status: "failed", page: 2, pageSize: 24 });
      expect(ctx.stub.queues.listItems).toHaveBeenCalledWith("q1", { status: "failed", page: 2, pageSize: 24 });
    });

    it("rejects an invalid status value", async () => {
      await expect(
        callToolOk(ctx.mcp, "list_queue_items", { id: "q1", status: "unknown" }),
      ).rejects.toThrowError(/invalid arguments/i);
    });
  });

  describe("add_prompt_to_queue", () => {
    it("calls addItem and returns the created queue item", async () => {
      ctx.stub.queues.addItem.mockResolvedValue({ id: "i-new", queueId: "q1", promptId: "p1", status: "pending" });
      const result = await callToolOk(ctx.mcp, "add_prompt_to_queue", { id: "q1", promptId: "p1" });
      expect(ctx.stub.queues.addItem).toHaveBeenCalledWith("q1", "p1");
      expect(result).toMatchObject({ id: "i-new", status: "pending" });
    });

    it("surfaces platform errors as tool errors", async () => {
      ctx.stub.queues.addItem.mockRejectedValue(new PromptyNotFoundError("Queue not found", 404));
      const text = await callToolError(ctx.mcp, "add_prompt_to_queue", { id: "missing", promptId: "p1" });
      expect(text).toContain("HTTP 404");
      expect(text).toContain("Queue not found");
    });
  });

  describe("dequeue_queue", () => {
    it("returns the dequeued item with compiledPrompt", async () => {
      const item = { id: "i1", compiledPrompt: "You are...", status: "in_progress" };
      ctx.stub.queues.dequeue.mockResolvedValue(item);
      const result = await callToolOk(ctx.mcp, "dequeue_queue", { id: "q1" });
      expect(ctx.stub.queues.dequeue).toHaveBeenCalledWith("q1");
      expect(result).toMatchObject({ compiledPrompt: "You are..." });
    });

    it("returns null when the queue is empty", async () => {
      ctx.stub.queues.dequeue.mockResolvedValue(null);
      const result = await callToolOk(ctx.mcp, "dequeue_queue", { id: "q1" });
      expect(result).toBeNull();
    });
  });

  describe("mark_queue_item", () => {
    it("marks the item as succeeded and returns confirmation", async () => {
      ctx.stub.queues.markItem.mockResolvedValue(undefined);
      const result = await callToolOk(ctx.mcp, "mark_queue_item", {
        id: "q1",
        itemId: "i1",
        status: "succeeded",
      });
      expect(ctx.stub.queues.markItem).toHaveBeenCalledWith("q1", "i1", { status: "succeeded" });
      expect(result).toEqual({ success: true, id: "q1", itemId: "i1", status: "succeeded" });
    });

    it("forwards notes when provided", async () => {
      ctx.stub.queues.markItem.mockResolvedValue(undefined);
      await callToolOk(ctx.mcp, "mark_queue_item", {
        id: "q1",
        itemId: "i1",
        status: "failed",
        notes: "timeout after 30s",
      });
      expect(ctx.stub.queues.markItem).toHaveBeenCalledWith("q1", "i1", {
        status: "failed",
        notes: "timeout after 30s",
      });
    });

    it("omits notes when not provided", async () => {
      ctx.stub.queues.markItem.mockResolvedValue(undefined);
      await callToolOk(ctx.mcp, "mark_queue_item", { id: "q1", itemId: "i1", status: "succeeded" });
      expect(ctx.stub.queues.markItem).toHaveBeenCalledWith("q1", "i1", { status: "succeeded" });
    });

    it("rejects a non-terminal status", async () => {
      await expect(
        callToolOk(ctx.mcp, "mark_queue_item", { id: "q1", itemId: "i1", status: "pending" }),
      ).rejects.toThrowError(/invalid arguments/i);
      expect(ctx.stub.queues.markItem).not.toHaveBeenCalled();
    });
  });

  describe("remove_queue_item", () => {
    it("calls removeItem and returns confirmation", async () => {
      ctx.stub.queues.removeItem.mockResolvedValue(undefined);
      const result = await callToolOk(ctx.mcp, "remove_queue_item", { id: "q1", itemId: "i1" });
      expect(ctx.stub.queues.removeItem).toHaveBeenCalledWith("q1", "i1");
      expect(result).toEqual({ success: true, id: "q1", itemId: "i1" });
    });

    it("surfaces platform errors as tool errors", async () => {
      ctx.stub.queues.removeItem.mockRejectedValue(new PromptyNotFoundError("Item not found", 404));
      const text = await callToolError(ctx.mcp, "remove_queue_item", { id: "q1", itemId: "missing" });
      expect(text).toContain("HTTP 404");
    });
  });
});
