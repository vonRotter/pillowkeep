import { Shell } from './core/shell.js';
import { KeepSoloScene } from './scenes/keepsolo.js';

window.game = new Shell({ game: 'pillowkeep', key: 'keepsolo', Scene: KeepSoloScene });
