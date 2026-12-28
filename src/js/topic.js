import { topicById } from './catalog.js';
import { startCloud } from './cloud.js';
import { setupGame, startGame } from './game.js';

setupGame();
startGame(topicById(document.body.dataset.topic), { autofocus: false });
startCloud();
