#!/usr/bin/env node
/**
 * Offline validator for ClipRelay AI n8n workflow templates.
 * Verifies n8n JSON structure, node connection graph integrity, model parameters,
 * canonical USD pricing constants, and absence of hardcoded API keys.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKFLOWS_DIR = path.join(__dirname, "workflows");

export const CANONICAL_MODEL_CATALOG = Object.freeze({
  // Video models
  happywan: {
    modality: "video",
    duration: [4, 45],
    rates: { "480p": 0.029, "720p": 0.058, "1080p": 0.116 },
    maxRefs: 70,
  },
  "muse-video-2": {
    modality: "video",
    duration: [4, 30],
    rates: { "720p": 0.018 },
    maxRefs: 10,
  },
  "kling-4.5-preview": {
    modality: "video",
    duration: [4, 45],
    rates: { "480p": 0.046, "1080p": 0.159 },
    maxRefs: 0,
  },
  "seedance-2.5": {
    modality: "video",
    duration: [4, 30],
    rates: { "480p": 0.075, "720p": 0.145, "1080p": 0.359, "4k": 0.769 },
    maxRefs: 50,
  },
  // Image models
  "seedream-5.5": {
    modality: "image",
    rates: { "1k": 0.0099, "2k": 0.0198 },
    refSurcharge: 0.006,
    maxRefs: 8,
  },
  "muse-image-2": {
    modality: "image",
    rates: { "1k": 0.005, "2k": 0.007 },
    refSurcharge: 0,
    maxRefs: 10,
  },
  "gpt-image-2.6": {
    modality: "image",
    rates: { "1k": 0.016, "2k": 0.019, "4k": 0.024 },
    refSurcharge: 0,
    maxRefs: 16,
    transparentPng: true,
  },
  "nano-banana-3": {
    modality: "image",
    rates: { "1k": 0.018, "2k": 0.022, "4k": 0.028 },
    refSurcharge: 0,
    maxRefs: 14,
  },
});

const EXPECTED_FILES = [
  "01-ecommerce-transparent-packshot-and-poster.json",
  "02-muse-video-2-batch-audio-shorts.json",
  "03-kling-4-5-preview-480p-review-to-1080p.json",
];

function validateWorkflowStructure(fileName, wf) {
  assert.equal(typeof wf.name, "string", `${fileName}: missing workflow name`);
  assert.ok(Array.isArray(wf.nodes) && wf.nodes.length >= 4, `${fileName}: expected at least 4 nodes`);
  assert.equal(typeof wf.connections, "object", `${fileName}: missing connections object`);

  const nodeNames = new Set();
  const nodeIds = new Set();
  for (const node of wf.nodes) {
    assert.ok(node.id && !nodeIds.has(node.id), `${fileName}: duplicate or missing node id '${node.id}'`);
    assert.ok(node.name && !nodeNames.has(node.name), `${fileName}: duplicate or missing node name '${node.name}'`);
    assert.ok(typeof node.type === "string" && node.type.startsWith("n8n-nodes-base."), `${fileName}: invalid node type '${node.type}'`);
    assert.ok(Array.isArray(node.position) && node.position.length === 2, `${fileName}: invalid position on '${node.name}'`);
    nodeIds.add(node.id);
    nodeNames.add(node.name);
  }

  for (const [sourceName, outputs] of Object.entries(wf.connections)) {
    assert.ok(nodeNames.has(sourceName), `${fileName}: connection source '${sourceName}' does not exist in nodes`);
    assert.ok(Array.isArray(outputs.main), `${fileName}: connection '${sourceName}' missing main array`);
    for (const branch of outputs.main) {
      for (const edge of branch) {
        assert.ok(
          nodeNames.has(edge.node),
          `${fileName}: connection target '${edge.node}' from '${sourceName}' does not exist in nodes`
        );
      }
    }
  }

  const rawText = JSON.stringify(wf);
  assert.ok(!/sk-[a-zA-Z0-9]{16,}/.test(rawText), `${fileName}: contains a hardcoded secret-like token`);
  assert.ok(
    rawText.includes("$env.CLIPRELAY_API_KEY"),
    `${fileName}: HTTP nodes must reference $env.CLIPRELAY_API_KEY`
  );
}

function validateWorkflow01(wf) {
  const httpNodes = wf.nodes.filter((n) => n.type === "n8n-nodes-base.httpRequest");
  assert.equal(httpNodes.length, 2, "Workflow 01 must contain 2 HTTP Request nodes");

  const gptBody = httpNodes[0].parameters.jsonBody;
  assert.ok(gptBody.includes('"model": "gpt-image-2.6"'), "Workflow 01 first HTTP call must target gpt-image-2.6");
  assert.ok(gptBody.includes('"background": "transparent"'), "Workflow 01 gpt-image-2.6 call must set transparent background");
  assert.equal(httpNodes[0].parameters.url, "https://cliprelayai.com/v1/images/generations");

  const seedreamBody = httpNodes[1].parameters.jsonBody;
  assert.ok(seedreamBody.includes('"model": "seedream-5.5"'), "Workflow 01 second HTTP call must target seedream-5.5");
  assert.equal(httpNodes[1].parameters.url, "https://cliprelayai.com/v1/images/generations");

  const quoteCode = wf.nodes.find((n) => n.name === "Prepare SKU & Estimate USD").parameters.jsCode;
  assert.ok(quoteCode.includes("0.016") && quoteCode.includes("0.019") && quoteCode.includes("0.024"), "Workflow 01 must use canonical gpt-image-2.6 rates");
  assert.ok(quoteCode.includes("0.0099") && quoteCode.includes("0.0198") && quoteCode.includes("0.006"), "Workflow 01 must use canonical seedream-5.5 rates + $0.006 ref surcharge");
}

function validateWorkflow02(wf) {
  const submitNode = wf.nodes.find((n) => n.name === "Submit muse-video-2 Job");
  assert.ok(submitNode, "Workflow 02 missing Submit muse-video-2 Job node");
  assert.equal(submitNode.parameters.url, "https://cliprelayai.com/v1/video/generations");
  assert.ok(submitNode.parameters.jsonBody.includes('"model": "muse-video-2"'));
  assert.ok(submitNode.parameters.jsonBody.includes('"resolution": "720p"'));
  assert.ok(submitNode.parameters.jsonBody.includes('"generate_audio": true'));

  const pollNode = wf.nodes.find((n) => n.name === "Poll Video Task Status");
  assert.ok(pollNode.parameters.url.includes("https://cliprelayai.com/v1/tasks/"));

  const codeText = wf.nodes.find((n) => n.name.includes("Quote")).parameters.jsCode;
  assert.ok(codeText.includes("0.018"), "Workflow 02 must quote muse-video-2 at $0.018/s");
}

function validateWorkflow03(wf) {
  const draftNode = wf.nodes.find((n) => n.name.includes("Submit 480p Draft"));
  const masterNode = wf.nodes.find((n) => n.name.includes("Submit 1080p Master"));
  const reviewWait = wf.nodes.find((n) => n.name.includes("Human Review Webhook"));

  assert.ok(draftNode && masterNode && reviewWait, "Workflow 03 must include 480p draft, webhook review gate, and 1080p master nodes");
  assert.ok(draftNode.parameters.jsonBody.includes('"model": "kling-4.5-preview"'));
  assert.ok(draftNode.parameters.jsonBody.includes('"resolution": "480p"'));
  assert.ok(masterNode.parameters.jsonBody.includes('"model": "kling-4.5-preview"'));
  assert.ok(masterNode.parameters.jsonBody.includes('"resolution": "1080p"'));
  assert.ok(!JSON.stringify(wf.nodes.filter((n) => n.type === "n8n-nodes-base.httpRequest")).includes('"720p"'), "kling-4.5-preview must never request 720p");
  assert.equal(reviewWait.parameters.resume, "webhook", "Human review gate must pause execution via n8n Wait webhook resume");

  const quoteCode = wf.nodes.find((n) => n.name.includes("Validate Spec")).parameters.jsCode;
  assert.ok(quoteCode.includes("0.046") && quoteCode.includes("0.159"), "Workflow 03 must quote $0.046/s (480p) and $0.159/s (1080p)");
}

function main() {
  const discovered = fs.readdirSync(WORKFLOWS_DIR).filter((f) => f.endsWith(".json")).sort();
  assert.deepEqual(discovered, EXPECTED_FILES, "Workflow file inventory mismatch");

  for (const fileName of EXPECTED_FILES) {
    const fullPath = path.join(WORKFLOWS_DIR, fileName);
    const parsed = JSON.parse(fs.readFileSync(fullPath, "utf8"));
    validateWorkflowStructure(fileName, parsed);

    if (fileName.startsWith("01-")) validateWorkflow01(parsed);
    if (fileName.startsWith("02-")) validateWorkflow02(parsed);
    if (fileName.startsWith("03-")) validateWorkflow03(parsed);
    console.log(`[PASS] ${fileName} (${parsed.nodes.length} nodes verified)`);
  }

  // Verify catalog integrity for all 8 reference models
  assert.equal(Object.keys(CANONICAL_MODEL_CATALOG).length, 8);
  assert.equal(CANONICAL_MODEL_CATALOG["kling-4.5-preview"].rates["720p"], undefined);
  assert.equal(CANONICAL_MODEL_CATALOG["happywan"].rates["480p"], 0.029);
  assert.equal(CANONICAL_MODEL_CATALOG["seedance-2.5"].rates["4k"], 0.769);
  assert.equal(CANONICAL_MODEL_CATALOG["muse-image-2"].rates["1k"], 0.005);
  assert.equal(CANONICAL_MODEL_CATALOG["nano-banana-3"].maxRefs, 14);
  console.log("[PASS] All 3 n8n workflows and 8 model pricing invariants passed offline validation.");
}

main();
