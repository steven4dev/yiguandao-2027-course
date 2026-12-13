/* 法會小天使・多人房間伺服器（Cloudflare Worker + Durable Objects）。規則和流程都在 room.js */
import { DurableObject } from 'cloudflare:workers';
import { RoomBase, handleFetch } from './room.js';

export class Room extends RoomBase(DurableObject) {}
export default { fetch: (req, env) => handleFetch(req, env) };
