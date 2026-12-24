// Made-up numbers for the demo, in the same shape the Sheet sends. Nothing here is real.
// [day, amount, merchant, category, paid with, split between, item, bucket, friend names]
const RAW={
'2026-11':[[1,240,'Fresh Basket','Food','UPI',1,'Vegetables, curd'],[2,9000,'House rent','Rent','UPI',1],[3,310,'Corner Mart','Food','Everyday card',1,'Rice 5 kg'],[5,420,'Biryani Point','Food','Everyday card',2],[6,180,'Metro recharge','Transport','UPI',1],[7,560,'Fresh Basket','Food','UPI',1,'Eggs, chicken'],[8,650,'City Cinema','Fun','Travel card',2],[10,275,'Corner Mart','Food','Everyday card',1,'Milk, oats'],[11,499,'Streaming plan','Subscriptions','Travel card',1],[12,390,'Noodle House','Food','Everyday card',1],[14,610,'Fresh Basket','Food','UPI',1,'Weekly shop'],[15,240,'Auto ride','Transport','UPI',1],[16,480,'Pizza Corner','Food','Everyday card',1],[18,350,'Corner Mart','Food','Everyday card',1,'Paneer, fruit'],[20,720,'Shoe Store','Personal + products','Travel card',1,'Running socks, laces'],[21,580,'Fresh Basket','Food','UPI',1,'Weekly shop'],[22,300,'Game Zone','Fun','UPI',1],[24,410,'Cafe Verde','Food','Everyday card',1],[26,290,'Corner Mart','Food','Everyday card',1,'Eggs, bread'],[28,540,'Fresh Basket','Food','UPI',1,'Weekly shop'],[29,190,'Auto ride','Transport','UPI',1]],
'2026-12':[[1,210,'Fresh Basket','Food','UPI',1,'Vegetables, curd'],[2,9000,'House rent','Rent','UPI',1],[3,165,'Corner Mart','Food','Everyday card',1,'Milk, bread'],[4,480,'Dosa Junction','Food','Everyday card',3,'Dinner'],[5,150,'Metro recharge','Transport','UPI',1],[6,520,'Fresh Basket','Food','UPI',1,'Weekly shop'],[7,96,'Corner Mart','Food','Everyday card',1,'Eggs'],[8,280,'Badminton court','Fun','UPI',4],[9,185,'Fresh Basket','Food','UPI',1,'Chicken 500 g'],[10,640,'Electricity board','Utilities + recharge','UPI',2],[11,499,'Streaming plan','Subscriptions','Travel card',1],[11,140,'Corner Mart','Food','Everyday card',1,'Curd, bananas'],[12,1800,'Train tickets','Transport','Travel card',2,'Weekend trip','Trip'],[13,455,'Fresh Basket','Food','UPI',1,'Weekly shop'],[14,120,'Auto ride','Transport','UPI',1],[15,340,'Burger Lane','Food','Everyday card',1],[16,175,'Fresh Basket','Food','UPI',1,'Chicken 500 g'],[17,260,'Barber','Personal + products','UPI',1],[18,130,'Corner Mart','Food','Everyday card',1,'Oats, milk'],[19,900,'City Cinema','Fun','Travel card',3,'Tickets and popcorn'],[20,490,'Fresh Basket','Food','UPI',1,'Weekly shop'],[21,420,'Cafe Verde','Food','Everyday card',1,'Lunch'],[22,85,'Auto ride','Transport','UPI',1],[22,190,'Fresh Basket','Food','UPI',1,'Chicken 500 g'],[23,118,'Corner Mart','Food','Everyday card',1,'Milk, eggs']]};

const serial = d => Date.parse(d + 'T00:00:00Z') / 864e5 + 25569;
const OWES = { 'Train tickets': 'Asha', 'City Cinema': 'Asha, Dev', 'Dosa Junction': 'Dev, Kabir', 'Electricity board': 'Dev', 'Badminton court': 'Kabir' };
export const DEMO_TODAY = '2026-12-23';
export function sampleRaw() {
  const main = [], extra = [];
  for (const [m, list] of Object.entries(RAW)) for (const [d, amt, who, cat, acc, split, item = '', bucket = ''] of list) {
    const old = m < '2026-12';
    main.push([serial(`${m}-${String(d).padStart(2, '0')}`), '', amt, who, cat, '', acc, '', '', false, old]);
    extra.push([split, amt / split, old ? 0 : amt - amt / split, item, bucket, split > 1 ? OWES[who] || '' : '']);
  }
  return {
    main, extra, fixed: 'Fixed bills not counted: Rent, Subscriptions, Utilities + recharge. Rows with a bucket are not counted.',
    limits: [['Category', serial('2026-11-01'), serial('2026-12-01')], ['Overall limit', 6000], ['Left to assign', 0, 0], ['Food', 4200], ['Transport', 600], ['Fun', 600], ['Personal + products', 600]],
    bills: [['Phone recharge', 299, serial('2026-12-28'), 'Monthly'], ['House rent', 9000, serial('2027-01-02'), 'Monthly'], ['Electricity share', 350, serial('2027-01-10'), 'Monthly'], ['Streaming plan', 499, serial('2027-01-11'), 'Monthly'], ['Investment plan', 5000, serial('2027-01-05'), 'Monthly', 'Yes']],
    goals: [['Emergency fund', 100000, 42000, serial('2027-08-31')], ['Savings target', 300000, 18000, serial('2027-12-31')]],
  };
}
