import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { OpenRouterClient } from "../api/client.js";
import { textBlock } from "../image/format.js";
import { withErrorHandler } from "./error-handler.js";

export function registerCheckBalance(server: McpServer, client: OpenRouterClient): void {
  server.tool(
    "check_balance",
    "Check your OpenRouter account balance — shows total credits, usage, and remaining balance.",
    {},
    async () =>
      withErrorHandler(async () => {
        const { data } = await client.getCredits();
        const remaining = data.total_credits - data.total_usage;

        return {
          content: [
            textBlock(
              [
                `Total credits: $${data.total_credits.toFixed(4)}`,
                `Total usage:   $${data.total_usage.toFixed(4)}`,
                `Remaining:     $${remaining.toFixed(4)}`,
              ].join("\n"),
            ),
          ],
        };
      }),
  );
}
