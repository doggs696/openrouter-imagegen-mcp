/** OpenRouter chat completions request body */
export interface ChatCompletionRequest {
  model: string;
  messages: Message[];
  modalities?: string[];
  max_tokens?: number;
  stream?: boolean;
  image_config?: ImageConfig;
}

export interface Message {
  role: "user" | "assistant" | "system";
  content: string | ContentPart[];
}

export type ContentPart = TextPart | ImageUrlPart;

export interface TextPart {
  type: "text";
  text: string;
}

export interface ImageUrlPart {
  type: "image_url";
  image_url: { url: string };
}

export interface ImageConfig {
  aspect_ratio?: string;
  image_size?: string;
}

/** OpenRouter chat completions response */
export interface ChatCompletionResponse {
  id: string;
  choices: Choice[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface Choice {
  message: ResponseMessage;
}

export interface ResponseMessage {
  role: "assistant";
  content?: string | ContentPart[];
  images?: Array<{
    type?: string;
    image_url?: { url: string };
  }>;
}

/** Model metadata from /models endpoint */
export interface ModelInfo {
  id: string;
  name: string;
  pricing?: {
    prompt?: string;
    completion?: string;
    image?: string;
  };
  architecture?: {
    input_modalities?: string[];
    output_modalities?: string[];
  };
}

/** Processed model entry for our registry */
export interface ImageModel {
  id: string;
  name: string;
  imageOnly: boolean;
  pricing: string;
}

/** Extracted image from API response */
export interface ExtractedImage {
  base64: string;
  mimeType: string;
}
