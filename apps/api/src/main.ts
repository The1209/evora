import 'reflect-metadata';
import { createApp } from './app.js';
import { apiPort, loadConfig } from './config.js';

const app = await createApp(loadConfig());
await app.listen(apiPort(), process.env.HOST ?? '127.0.0.1');
