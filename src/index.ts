#!/usr/bin/env node

import { loadConfig } from "./config.js";
import { setLogLevel, logger } from "./utils/logger.js";
import { createServer, startServer } from "./server.js";

const config = loadConfig();
setLogLevel(config.logLevel);

logger.info("Starting openrouter-image-mcp");

const server = await createServer(config);
await startServer(server);
