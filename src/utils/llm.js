'use strict';

const costTracker = require('./cost-tracker');
const logger = require('./logger');

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const COST_PER_1K_TOKENS = 0.003;

function estimateCost(responseText) {
  // Rough estimate: ~4 chars per token
  const estimatedTokens = responseText.length / 4;
  return (estimatedTokens / 1000) * COST_PER_1K_TOKENS;
}

function extractJSON(text) {
  // Try direct parse first
  try {
    return JSON.parse(text);
  } catch (_) {}

  // Try extracting from markdown code blocks
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (codeBlockMatch) {
    try {
      return JSON.parse(codeBlockMatch[1]);
    } catch (_) {}
  }

  // Try finding outermost JSON object or array
  const jsonMatch = text.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
  if (jsonMatch) {
    try {
      return JSON.parse(jsonMatch[1]);
    } catch (_) {}
  }

  throw new Error(`Could not extract JSON from LLM response. Response starts with: ${text.slice(0, 200)}`);
}

async function callLLM(systemPrompt, userPrompt, expectJSON = true, maxTokens = 4096) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY environment variable is not set');
  }

  const model = process.env.OPENROUTER_MODEL || 'anthropic/claude-sonnet-4-5';

  const requestBody = {
    model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.8,
    max_tokens: maxTokens,
  };

  if (expectJSON) {
    requestBody.temperature = 0.7;
  }

  const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://office-drama-pipeline',
      'X-Title': 'Office Drama Pipeline',
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenRouter API error ${response.status}: ${errorText}`);
  }

  const data = await response.json();

  if (!data.choices || data.choices.length === 0) {
    throw new Error('OpenRouter returned no choices');
  }

  const content = data.choices[0].message.content;

  // Track cost
  const estimatedCost = estimateCost(content);
  costTracker.addCost('llm', estimatedCost);

  if (expectJSON) {
    return extractJSON(content);
  }

  return content;
}

module.exports = { callLLM };
