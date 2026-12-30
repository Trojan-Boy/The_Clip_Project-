import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { executeLocalOllamaDemo, inspectLocalOllamaDemo, LOCAL_OLLAMA_DEMO_MODEL } from "./personal-operator.js";
import { personalOperatorRoutes } from "../routes/personal-operator.js";

function response(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status }); }
function ready() { return response({ models: [{ name: LOCAL_OLLAMA_DEMO_MODEL }] }); }
function modelText(content: string, model = LOCAL_OLLAMA_DEMO_MODEL) { return response({ model, done: true, message: { role: "assistant", content } }); }

describe("fixed local Ollama diagnostic", () => {
  it("does not call inference when local service is down or only cloud model is listed", async () => {
    const offline = vi.fn().mockRejectedValue(new Error("fixture offline"));
    const result = await executeLocalOllamaDemo(offline as any);
    expect(result.status).toBe("failed");
    expect(result.summary).toContain("no model was invoked");
    expect(offline).toHaveBeenCalledTimes(1);
    const cloud = vi.fn().mockResolvedValue(response({ models: [{ name: "qwen3-vl:2b-cloud" }, { name: LOCAL_OLLAMA_DEMO_MODEL, remote_host: "cloud" }] }));
    expect((await inspectLocalOllamaDemo(cloud as any)).available).toBe(false);
    expect(cloud).toHaveBeenCalledTimes(1);
  });

  it("calls only fixed loopback endpoints with a bounded local model and no tools/images", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(ready()).mockResolvedValueOnce(modelText("LOCAL_MODEL_OK"));
    const result = await executeLocalOllamaDemo(fetcher as any);
    expect(result.status).toBe("succeeded");
    expect(result.summary).toContain("Local model response: LOCAL_MODEL_OK");
    expect(fetcher.mock.calls.map((call) => call[0])).toEqual([
      "http://127.0.0.1:11434/api/tags", "http://127.0.0.1:11434/api/chat",
    ]);
    const config = fetcher.mock.calls[1]![1];
    expect(config.redirect).toBe("error");
    const body = JSON.parse(config.body);
    expect(body).toMatchObject({ model: LOCAL_OLLAMA_DEMO_MODEL, stream: false, think: false, keep_alive: 0, options: { num_predict: 32, num_ctx: 1024 } });
    expect(body.messages).toEqual([{ role: "user", content: "This is a local text diagnostic. Reply with exactly LOCAL_MODEL_OK and nothing else." }]);
    expect(body).not.toHaveProperty("tools");
    expect(body.messages[0]).not.toHaveProperty("images");
  });

  it("never claims success for wrong text, wrong model, tool calls, incomplete or failed responses", async () => {
    const fixtures = [
      modelText("not the marker"),
      modelText("LOCAL_MODEL_OK", "different-model"),
      response({ model: LOCAL_OLLAMA_DEMO_MODEL, done: false, message: { content: "LOCAL_MODEL_OK" } }),
      response({ model: LOCAL_OLLAMA_DEMO_MODEL, done: true, message: { content: "LOCAL_MODEL_OK", tool_calls: [{ function: { name: "ignored" } }] } }),
      response({ error: "fixture failure" }, 500),
    ];
    for (const modelResponse of fixtures) {
      const fetcher = vi.fn().mockResolvedValueOnce(ready()).mockResolvedValueOnce(modelResponse);
      const result = await executeLocalOllamaDemo(fetcher as any);
      expect(result.status).toBe("failed");
      expect(fetcher).toHaveBeenCalledTimes(2);
    }
  });

  it("rejects arbitrary model/endpoint/prompt input before invoking the diagnostic", async () => {
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      req.actor = { type: "board", source: "local_implicit", userId: "fixture", companyIds: [], isInstanceAdmin: true };
      next();
    });
    const insert = vi.fn();
    app.use("/api", personalOperatorRoutes({ insert } as any));
    const res = await request(app).post("/api/personal-operator/demo/ollama").send({ model: "cloud", prompt: "anything", url: "https://example.com" });
    expect(res.status).toBe(400);
    expect(insert).not.toHaveBeenCalled();
  });
});
