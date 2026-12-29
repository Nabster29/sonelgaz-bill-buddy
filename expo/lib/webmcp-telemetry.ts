/** Browser-only counting lives in webmcp-telemetry.web.ts: on a phone the operation just runs. */
export async function runWebMCPTool<T>(_staticToolName: string, operation: () => T | Promise<T>): Promise<T> {
  return operation();
}
