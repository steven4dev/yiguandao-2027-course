/* 同心島・薪火相傳 配對伺服器（Cloudflare Worker + Durable Objects）。流程都在 room.js */
import { DurableObject } from 'cloudflare:workers';
import { RoomBase, handleFetch } from './room.js';

export class Room extends RoomBase(DurableObject) {}
export default { fetch: (req, env) => handleFetch(req, env) };
