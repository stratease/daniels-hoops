// The version shown in front of the game's name. It comes from package.json (see vite.config.ts) and matches the git tag of the build.
declare const __VERSION__: string;
export const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : 'dev';
