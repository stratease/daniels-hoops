// Inlined into the page as a blob, so sample rendering never costs the game a frame.
import { renderKey } from './render.ts';
const port = self as unknown as { onmessage: (e: MessageEvent<string>) => void; postMessage(m: unknown, t: Transferable[]): void };
port.onmessage = (e) => { const chs = renderKey(e.data); port.postMessage([e.data, chs], [...new Set(chs.map((c) => c.buffer as ArrayBuffer))]); };
