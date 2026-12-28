import 'reflect-metadata';
import { createApp } from './app.js';
import { loadConfig } from './config.js';

const app = await createApp(loadConfig());
await app.listen(Number(process.env.PORT ?? 4000), process.env.HOST ?? '127.0.0.1');
