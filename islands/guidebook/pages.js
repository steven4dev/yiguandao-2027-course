/* 整本的頁次。書是左右兩頁一起看：第一頁封面、最後一頁封底，中間兩頁一組 */
import { introPages } from './pages/intro.js?v=v261231.10';
import { newyearPages } from './pages/newyear.js?v=v261231.10';
import { gamePages } from './pages/games.js?v=v261231.10';
import { coursePages } from './pages/course.js?v=v261231.10';
import { islePages } from './pages/isles.js?v=v261231.10';
export { VER } from './ver.js?v=v261231.10';
export const PAGES = [...introPages, ...newyearPages, ...gamePages, ...coursePages, ...islePages];
if (PAGES.length % 2) console.error('頁數要是雙數', PAGES.length);
