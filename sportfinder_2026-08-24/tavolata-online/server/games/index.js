'use strict';
module.exports = {
  briscola: { E: require('./briscola'), min: 2, max: 5, title: 'Briscola' },
  scopa: { E: require('./scopa'), min: 2, max: 4, title: 'Scopa' },
  rubamazzo: { E: require('./rubamazzo'), min: 2, max: 5, title: 'Rubamazzo' },
  settemezzo: { E: require('./settemezzo'), min: 1, max: 5, title: 'Sette e mezzo' },
};
