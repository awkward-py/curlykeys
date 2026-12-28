import { topicById } from './catalog.js';
import { startCloud } from './cloud.js';
import { setupDuration } from './duration.js';
import { restartGame, setupGame, startGame } from './game.js';

setupGame();
setupDuration(restartGame);
startGame(topicById(document.body.dataset.topic), { autofocus: false });
startCloud();
