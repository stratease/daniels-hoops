import { Game } from './game/game';

const css = document.createElement('style');
css.textContent = 'html,body{margin:0;height:100%;background:#0b0a0d;overflow:hidden}#view{position:fixed;inset:0;width:100%;height:100%;display:block}#ui{position:fixed;inset:0}';
document.head.appendChild(css);
const canvas = Object.assign(document.createElement('canvas'), { id: 'view' }), ui = Object.assign(document.createElement('div'), { id: 'ui' });
document.body.append(canvas, ui);
const game = new Game(canvas, ui);
(window as any).game = game;
game.boot().then(() => { (window as any).ready = true; }, e => { console.error(e); ui.innerHTML = `<p style="color:#fff;font:20px sans-serif;padding:40px">The game could not start: ${String(e?.message ?? e)}<br><br>Please open it in an up to date Chrome, Edge or Firefox.</p>`; });
