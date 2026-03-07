export class McpImageError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = "McpImageError";
  }

  toMcpResponse() {
    return {
      content: [{ type: "text" as const, text: `Error: ${this.message}` }],
      isError: true,
    };
  }
}

export class AuthenticationError extends McpImageError {
  constructor(message = "Invalid or missing OPENROUTER_API_KEY") {
    super(message, "AUTH_ERROR");
    this.name = "AuthenticationError";
  }
}

export class RateLimitError extends McpImageError {
  constructor(
    public readonly retryAfterMs: number,
    message = "Rate limit exceeded",
  ) {
    super(message, "RATE_LIMIT");
    this.name = "RateLimitError";
  }
}

export class ModelNotFoundError extends McpImageError {
  constructor(
    public readonly modelId: string,
    public readonly suggestions: string[] = [],
  ) {
    const msg = suggestions.length
      ? `Model "${modelId}" not found. Did you mean: ${suggestions.join(", ")}?`
      : `Model "${modelId}" not found. Use list_image_models to see available models.`;
    super(msg, "MODEL_NOT_FOUND");
    this.name = "ModelNotFoundError";
  }
}

export class ValidationError extends McpImageError {
  constructor(message: string) {
    super(message, "VALIDATION_ERROR");
    this.name = "ValidationError";
  }
}

export class ApiError extends McpImageError {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message, "API_ERROR");
    this.name = "ApiError";
  }
}

export class ImageExtractionError extends McpImageError {
  constructor(responseShape: string) {
    super(
      `No image data found in API response. Response shape: ${responseShape}`,
      "EXTRACTION_ERROR",
    );
    this.name = "ImageExtractionError";
  }
}
