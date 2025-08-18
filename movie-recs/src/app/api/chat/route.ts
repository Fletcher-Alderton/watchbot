import { openrouter } from '@openrouter/ai-sdk-provider';
import { streamText, UIMessage, convertToModelMessages, stepCountIs, type ToolSet } from 'ai';
import { createAllMCPToolsets } from '@/lib/mcp-client';
import { debugLog, debugError } from '@/lib/mcp-utils';

export const maxDuration = 30;
const model = process.env.OPENROUTER_MODEL || 'openai/gpt-oss-20b';



export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  debugLog('chat:POST:init', { messageCount: messages.length });
  const { clients, tools } = await createAllMCPToolsets();
  debugLog('chat:POST:toolsReady', { toolCount: Object.keys(tools).length });

  try {
    const result = streamText({
      model: openrouter(model),
      messages: convertToModelMessages(messages),
      stopWhen: stepCountIs(30),
      tools: (tools as unknown as ToolSet),
      onFinish: async () => {
        debugLog('chat:POST:onFinish:closingClients');
        await Promise.allSettled(clients.map(c => c.close()));
      },
      onError: async (err) => {
        debugError('chat:POST:onError', err);
        await Promise.allSettled(clients.map(c => c.close()));
      },
    });

    return result.toUIMessageStreamResponse();
  } catch (err) {
    debugError('chat:POST:outerCatch', err);
    await Promise.allSettled(clients.map(c => c.close()));
    return new Response('Internal Server Error', { status: 500 });
  }
}