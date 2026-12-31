type Menu = [name: string, chinese: string, colour: string, price: string, pickup: number, unit?: string]
// The two working counters represent Tiong Bahru Market stalls, not their physical spacing.
// guide.michelin.com/sg/en/singapore-region/singapore/restaurant/jian-bo-shui-kueh
// wheretoeat.com.sg/best-food-at-tiong-bahru-market/#238-coffee-stall
export const menus: Menu[] = [
  ['Jian Bo Shui Kueh', '楗柏水粿', '#b73822', '$4.00', 42, '#02-05'],
  ['238 Coffee Stall', '238咖啡', '#04796f', '$1.40', 2, '#02-81'],
  ['Chicken Rice', '海南鸡饭', '#ba3328', '$4.50', 22],
  ['Fresh Juice', '鲜果汁', '#188952', '$2.50', 27],
  ['Laksa', '叻沙', '#cc4525', '$4.00', 23],
  ['Nasi Lemak', '椰浆饭', '#156e68', '$4.50', 43],
  ['Dim Sum', '点心', '#be383a', '$3.00', 26],
  ['Kaya Toast', '咖椰烤面包', '#2a628b', '$2.00', 25],
  ['Bandung', '玫瑰奶水', '#cc4a60', '$1.80', 24],
  ['Prawn Mee', '虾面', '#bd4523', '$4.50', 44],
]

export const outerStalls = [
  '鱼丸面  FISHBALL NOODLES',
  '炒粿条  CHAR KWAY TEOW',
  'NASI PADANG',
  '咖啡  KOPI & TEH',
  '酿豆腐  YONG TAU FOO',
  'SATAY',
  '牛肉面  BEEF NOODLES',
  'ROTI PRATA',
  '豆花  SOYA BEAN',
  'FRIED CARROT CAKE',
  '云吞面  WANTON MEE',
  '叻沙  LAKSA',
  'MEE REBUS',
  '鸭饭  DUCK RICE',
  'ROJAK',
  '豆浆  SOYA MILK',
]
