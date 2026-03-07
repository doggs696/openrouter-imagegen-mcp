# openrouter-image-mcp

MCP server for AI image generation and editing via [OpenRouter](https://openrouter.ai). Works with Claude Code, Claude Desktop, Cursor, Windsurf, and any MCP client.

Generate images from text, edit existing images, run batch operations across 12+ models — all through natural language.

## Quick Start

Get an [OpenRouter API key](https://openrouter.ai/keys), then add the server to your MCP client:

**Claude Code** (macOS / Linux):

```bash
claude mcp add openrouter-images -s user -e OPENROUTER_API_KEY=sk-or-... -- npx -y openrouter-image-mcp@latest
```

**Claude Code** (Windows):

```bash
claude mcp add openrouter-images -s user -e OPENROUTER_API_KEY=sk-or-... -- cmd /c npx -y openrouter-image-mcp@latest
```

**Claude Desktop, Cursor, VS Code, Windsurf** — add to your MCP config JSON:

macOS / Linux:

```json
{
  "mcpServers": {
    "openrouter-images": {
      "command": "npx",
      "args": ["-y", "openrouter-image-mcp@latest"],
      "env": {
        "OPENROUTER_API_KEY": "sk-or-..."
      }
    }
  }
}
```

Windows:

```json
{
  "mcpServers": {
    "openrouter-images": {
      "command": "cmd",
      "args": ["/c", "npx", "-y", "openrouter-image-mcp@latest"],
      "env": {
        "OPENROUTER_API_KEY": "sk-or-..."
      }
    }
  }
}
```

Config file locations: Claude Desktop uses `claude_desktop_config.json`, Windsurf uses `~/.codeium/windsurf/mcp_config.json`, Cursor/VS Code use their MCP settings panel.

## Examples

Once connected, talk to your AI assistant normally:

```
Generate a watercolor painting of a fox in snow
```

```
Generate 3 variations of a product photo for a ceramic mug, best quality
```

```
Edit this image to remove the background: /path/to/photo.png
```

```
Generate a wide landscape in anime style, 16:9, save to ./output/
```

```
Batch generate: a cat in pixel-art style, a dog as a sketch, a mountain as an oil painting
```

## Tools

### `generate_image`

Generate an image from a text prompt.

| Parameter | Required | Description |
|-----------|----------|-------------|
| `prompt` | Yes | What to generate (max 4000 chars) |
| `quality` | No | `fast`, `balanced` (default), `quality` |
| `model` | No | Explicit [OpenRouter model ID](https://openrouter.ai/models?modality=image) (overrides quality) |
| `style` | No | Visual style preset (see below) |
| `count` | No | Number of variations (1-4, default: 1) |
| `output_path` | No | Save PNG to a file path or directory |
| `aspect_ratio` | No | `1:1`, `2:3`, `3:2`, `16:9`, `9:16`, `4:3`, `3:4` |
| `image_size` | No | `0.5K`, `1K`, `2K`, `4K` |

### `edit_image`

Edit or transform images using a prompt and reference images.

| Parameter | Required | Description |
|-----------|----------|-------------|
| `prompt` | Yes | What to do with the image(s) |
| `images` | Yes | File paths, URLs, or data URIs (max 12) |
| `model` | No | Model ID |
| `style` | No | Visual style preset |
| `output_path` | No | Save result to a file path or directory |
| `aspect_ratio` | No | Output aspect ratio |
| `image_size` | No | Output size |

### `batch_images`

Run multiple generation/edit tasks in parallel.

| Parameter | Required | Description |
|-----------|----------|-------------|
| `tasks` | Yes | Array of task objects (max 20) |
| `concurrency` | No | Max parallel API calls (default: 3, max: 10) |

Each task has the same parameters as `generate_image` plus an optional `images` array for editing. Failed tasks don't block the rest.

### `list_image_models`

List available image models with pricing and capabilities.

| Parameter | Required | Description |
|-----------|----------|-------------|
| `query` | No | Filter by model ID or name |

### `check_balance`

Check your OpenRouter credit balance.

## Quality Presets

Pick a speed/quality tradeoff without knowing model IDs:

| Preset | Model | Best for |
|--------|-------|----------|
| `fast` | `google/gemini-2.5-flash-image` | Quick drafts, cheap iteration |
| `balanced` | `google/gemini-3-pro-image-preview` | General use (default) |
| `quality` | `openai/gpt-5-image` | Final output, maximum fidelity |

Or pass any [OpenRouter image model](https://openrouter.ai/models?modality=image) ID directly with the `model` parameter.

## Style Presets

Apply a visual style to any prompt across all three image tools:

| Style | Effect |
|-------|--------|
| `photo` | Photorealistic, natural lighting, DSLR quality |
| `illustration` | Digital illustration, clean lines, vibrant colors |
| `watercolor` | Soft washes, visible paper texture, organic blending |
| `pixel-art` | Retro 16-bit, crisp pixels, limited palette |
| `3d-render` | PBR, studio lighting, octane render quality |
| `anime` | Cel-shaded, expressive, Japanese animation aesthetic |
| `sketch` | Pencil on paper, hatching, monochrome |
| `oil-painting` | Visible brushstrokes, impasto texture, classical technique |

## Variations

Set `count` (1-4) on `generate_image` to produce multiple takes from the same prompt. Each variation is a separate API call with concurrency control. When saving, files are numbered automatically: `cat-1.png`, `cat-2.png`, etc.

## File Output

All three image tools accept `output_path`:

- **File path** (`./output/cat.png`) — saves to that exact location
- **Directory** (`./output/`) — auto-generates a filename like `watercolor-fox-in-snow-20260307-143022.png`

Directories are created automatically if they don't exist.

## Image Inputs

`edit_image` and `batch_images` accept reference images as:

| Type | Example |
|------|---------|
| Local file | `/path/to/image.png` |
| HTTP URL | `https://example.com/photo.jpg` |
| Data URI | `data:image/png;base64,...` |

Supported formats: PNG, JPEG, WebP, GIF. Max 4.5MB per image, up to 12 per request.

## Configuration

| CLI Flag | Env Var | Default | Description |
|----------|---------|---------|-------------|
| `--api-key` | `OPENROUTER_API_KEY` | (required) | OpenRouter API key |
| `--default-model` | `OPENROUTER_IMG_DEFAULT_MODEL` | `google/gemini-3-pro-image-preview` | Default model |
| `--batch-concurrency` | `OPENROUTER_IMG_BATCH_CONCURRENCY` | `3` | Max batch concurrency |
| `--cache-ttl` | `OPENROUTER_IMG_CACHE_TTL` | `300000` | Model cache TTL (ms) |
| `--log-level` | `OPENROUTER_IMG_LOG_LEVEL` | `warn` | Log level |

CLI flags take precedence over env vars.

## Security

- API keys are never logged or included in error messages
- File paths reject `..` traversal segments
- HTTP image URLs are validated against SSRF patterns (localhost, RFC 1918, link-local, cloud metadata)
- API error responses are truncated before reaching the client
- Batch operations are capped at 200MB total image data
- All inputs are validated with Zod schemas (prompt length, array sizes, enum values)

## Development

```bash
pnpm install
pnpm build          # compile TypeScript
pnpm test           # run unit tests (57 tests)
pnpm dev            # watch mode
```

## License

MIT

---

Made with <3 at Bitcoin.com
