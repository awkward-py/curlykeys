import { topicById } from './catalog.js';
import { startCloud } from './cloud.js';
import { setupGame, startGame } from './game.js';
import { showMember } from './member.js';

setupGame();
startGame(topicById(document.body.dataset.topic), { autofocus: false, wait: true });
startCloud({ onChange: showMember });
