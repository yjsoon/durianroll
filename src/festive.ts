// Estates dress for National Day through August. `?flags=1` and `?flags=0`
// override the calendar for a visit.
const choice = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('flags')
export const festive = choice === '1' || (choice !== '0' && new Date().getMonth() === 7)
