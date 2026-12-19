export type Cell = string | number | null;
export interface TableDefinition { name: string; description: string; columns: string[]; fields: string[]; rows: Cell[][]; }
export const TABLES: TableDefinition[] = [
  {name:'departments', description:'One row per department',columns:['id','name','location'],fields:['INTEGER PRIMARY KEY','TEXT NOT NULL UNIQUE','TEXT NOT NULL'],rows:[[1,'Engineering','Kolkata'],[2,'HR','Kolkata'],[3,'Sales','Bengaluru'],[4,'Finance','Mumbai'],[5,'Research','Pune']]},
  {name:'employees', description:'Employees, salaries, supervisors and optional bonuses',columns:['id','name','department_id','salary','hire_date','manager_id','bonus'],fields:['INTEGER PRIMARY KEY','TEXT NOT NULL','INTEGER REFERENCES departments(id)','INTEGER NOT NULL CHECK(salary >= 0)','TEXT NOT NULL','INTEGER REFERENCES employees(id)','INTEGER'],rows:[[1,'Aarav',1,90000,'2022-01-15',null,12000],[2,'Ananya',1,65000,'2023-06-01',1,5000],[3,'Riya',2,55000,'2024-02-20',null,null],[4,'Kabir',3,72000,'2022-09-05',null,8000],[5,'Meera',1,65000,'2024-11-15',1,null],[6,'Dev',3,48000,'2025-01-10',4,0],[7,'Isha',4,80000,'2023-03-12',null,6000],[8,'Neel',null,42000,'2025-05-25',null,null],[9,'Arjun',2,55000,'2024-04-03',3,2500],[10,'Sara',4,60000,'2025-02-14',7,null]]},
  {name:'customers',description:'One row per customer',columns:['id','name','city','joined_on'],fields:['INTEGER PRIMARY KEY','TEXT NOT NULL','TEXT NOT NULL','TEXT NOT NULL'],rows:[[1,'Sana','Kolkata','2024-01-10'],[2,'Vikram','Mumbai','2024-02-12'],[3,'Rohan','Kolkata','2024-03-15'],[4,'Priya','Pune','2024-07-01'],[5,'Tina','Bengaluru','2025-01-05'],[6,'Aman','Kolkata','2025-02-11']]},
  {name:'products',description:'Product catalogue with current unit price',columns:['id','name','category','price'],fields:['INTEGER PRIMARY KEY','TEXT NOT NULL','TEXT NOT NULL','INTEGER NOT NULL CHECK(price >= 0)'],rows:[[1,'Keyboard','Electronics',2200],[2,'Mouse','Electronics',900],[3,'Notebook','Stationery',120],[4,'Pen','Stationery',40],[5,'Headphones','Electronics',3200],[6,'Backpack','Accessories',1500],[7,'Bottle','Accessories',350]]},
  {name:'orders',description:'Orders, customer IDs, dates and fulfillment status',columns:['id','customer_id','ordered_on','status'],fields:['INTEGER PRIMARY KEY','INTEGER NOT NULL REFERENCES customers(id)','TEXT NOT NULL',"TEXT NOT NULL CHECK(status IN ('completed','pending','cancelled'))"],rows:[[101,1,'2025-01-05','completed'],[102,2,'2025-01-18','completed'],[103,1,'2025-02-03','completed'],[104,3,'2025-02-16','pending'],[105,4,'2025-02-22','cancelled'],[106,2,'2025-03-01','completed'],[107,5,'2025-03-04','completed'],[108,3,'2025-03-12','completed'],[109,1,'2025-03-27','pending']]},
  {name:'order_items',description:'Order lines; price is the price when ordered',columns:['order_id','product_id','quantity','unit_price'],fields:['INTEGER NOT NULL REFERENCES orders(id)','INTEGER NOT NULL REFERENCES products(id)','INTEGER NOT NULL CHECK(quantity > 0)','INTEGER NOT NULL CHECK(unit_price >= 0)'],rows:[[101,1,1,2200],[101,2,2,900],[102,3,5,120],[102,4,10,40],[103,5,1,3100],[103,2,1,900],[104,6,1,1500],[105,1,1,2200],[106,1,2,2100],[106,3,3,120],[107,5,2,3200],[108,2,3,900],[108,4,5,40],[109,6,1,1450]]},
  {name:'projects',description:'Projects owned by departments',columns:['id','name','department_id'],fields:['INTEGER PRIMARY KEY','TEXT NOT NULL','INTEGER NOT NULL REFERENCES departments(id)'],rows:[[1,'Portal',1],[2,'Hiring',2],[3,'Campaign',3],[4,'Audit',4],[5,'Prototype',5]]},
  {name:'assignments',description:'Many-to-many employee/project relationships',columns:['employee_id','project_id','hours'],fields:['INTEGER NOT NULL REFERENCES employees(id)','INTEGER NOT NULL REFERENCES projects(id)','INTEGER NOT NULL CHECK(hours >= 0)'],rows:[[1,1,30],[2,1,20],[2,2,5],[3,2,25],[4,3,18],[5,1,12],[7,4,22],[9,2,10]]},
];
const quote = (value:Cell) => value===null?'NULL':typeof value==='number'?String(value):"'" + value.replace(/'/g,"''") + "'";
const extraKeys:Record<string,string>={order_items:', PRIMARY KEY(order_id, product_id)',assignments:', PRIMARY KEY(employee_id, project_id)'};

// The displayed sample and the original changed dataset remain stable. Each
// additional case is a reproducible, constraint-valid version of the same
// schema. Most tables vary together so cross-table questions test real joins.
export const SQL_TEST_CASES = [
 'Sample database', 'Changed dataset', 'Threshold boundaries', 'Repeated names',
 'Missing bonuses', 'Zero salaries and prices', 'Salary ties', 'Empty departments',
 'Unassigned employees', 'Manager hierarchy', 'City membership', 'Nonmatching cities',
 'Duplicate cities', 'Different category sizes', 'Price tiers', 'Historical line prices',
 'Order status mix', 'Date boundaries', 'Repeated purchase dates', 'Customers without orders',
 'Projects without assignments', 'Small groups', 'Uneven order quantities', 'Orders without items',
 'No completed orders',
] as const;
export const SQL_TEST_CASE_COUNT = SQL_TEST_CASES.length;
const cities=['Kolkata','Pune','Mumbai','Bengaluru','Delhi','Chennai','Jaipur'];
const names=['Aarav','anika','Riya','Kabir','Meera','Dev','Asha','Neel','Arjun','Sara','Zoya','Isha','Aman','Nia',"O'Neil"];
const salaries=[0,42000,49999,50000,55000,59999,60000,60001,64999,65000,69999,70000,79999,80000,80001,90000,120000];
const prices=[0,40,120,350,499,500,900,1499,1500,1501,1999,2000,2001,2200,3200];
const bonuses=[null,0,1000,2500,5000,8000,12000];
const hireDates=['2021-12-31','2022-01-01','2022-09-05','2023-06-01','2024-02-29','2024-11-15','2025-01-01','2025-06-30'];
const orderDates=['2024-12-31','2025-01-01','2025-01-31','2025-02-01','2025-02-14','2025-02-28','2025-03-01','2025-03-31','2025-04-01'];
const categories=['Electronics','Stationery','Accessories'];
const statuses=['completed','pending','cancelled'];

// Use a small deterministic integer mixer, not Math.random(): the reference
// and learner must always see identical records for the same case.
function pick<T>(values:readonly T[],variant:number,index:number,salt:number):T {
 let h=Math.imul(variant+17,0x45d9f3b)^Math.imul(index+31,0x119de1f3)^Math.imul(salt+7,0x27d4eb2d);
 h=Math.imul(h^(h>>>16),0x45d9f3b);
 return values[(h>>>0)%values.length];
}

function expandedRows(table:TableDefinition,variant:number):Cell[][] {
 const rows=table.rows.map(r=>[...r]);
 const extra=1+(variant%3);
 switch(table.name){
  case 'departments':
   rows.forEach((r,i)=>{r[2]=pick(cities,variant,i,1);});
   rows.push([6,'Support',pick(cities,variant,6,1)]);
   if(variant%2===0)rows.push([7,'Operations',pick(cities,variant,7,1)]);
   return rows;
  case 'employees': {
   for(let i=0;i<extra;i++)rows.push([11+i,'New hire',3,61000,'2025-06-12',4,null]);
   rows.forEach((r,i)=>{
    const id=Number(r[0]);
    r[1]=pick(names,variant,i,2);
    r[2]=i<2?1:i===2?2:pick([1,2,3,4,5,6,null],variant,i,3);
    r[3]=pick(salaries,variant,i,4);
    r[4]=pick(hireDates,variant,i,5);
    // Parent IDs are lower than the child ID, so cycles cannot be generated.
    r[5]=id===1||variant===8||i%4===0?null:1+(pick([0,1,2,3,4,5,6],variant,i,6)%(id-1));
    r[6]=pick(bonuses,variant,i,7);
    if(variant===3&&i<3)r[1]='Aarav';
    if(variant===4&&i%2===0)r[6]=null;
    if(variant===5&&r[2]===2)r[3]=0;
    if(variant===6&&r[2]===1)r[3]=65000;
    if(variant===7&&r[2]===6)r[2]=null;
    if(variant===8&&i>2)r[2]=null;
    if(variant===9&&id>1)r[5]=id-1;
   });
   // Exact inclusive/exclusive boundaries and a known zero bonus.
   if(variant===2){[50000,60000,65000,70000,80000,60001].forEach((salary,i)=>{rows[i][3]=salary;});rows[0][6]=0;}
   return rows;
  }
  case 'customers': {
   for(let i=0;i<extra;i++)rows.push([7+i,'New customer','Pune','2025-03-01']);
   rows.forEach((r,i)=>{
    r[1]=pick(names,variant,i,8);
    r[2]=variant===11?pick(cities.slice(2),variant,i,9):pick(cities,variant,i,9);
    if(variant===12&&i<4)r[2]='Kolkata';
    if(variant===10&&i<2)r[2]=i===0?'Kolkata':'Pune';
    r[3]=pick(['2023-12-31','2024-01-01','2024-02-29','2024-07-01','2025-01-05'],variant,i,10);
   });
   return rows;
  }
  case 'products': {
   for(let i=0;i<extra;i++)rows.push([8+i,['Desk Lamp','USB Hub','Travel Bag'][i],'Electronics',1750]);
   rows.forEach((r,i)=>{
    r[2]=variant===13?pick(['Stationery','Accessories'],variant,i,11):pick(categories,variant,i,11);
    r[3]=pick(prices,variant,i,12);
    if(variant===5&&i<3)r[3]=0;
    if(variant===14&&i<6)r[3]=[499,500,1500,1999,2000,2001][i];
   });
   return rows;
  }
  case 'orders': {
   for(let i=0;i<extra;i++)rows.push([110+i,7+i,'2025-03-28','completed']);
   rows.forEach((r,i)=>{
    // Leave the newest customer with no orders in the unmatched-customer case.
    const customerCount=6+extra-(variant===19?1:0);
    r[1]=1+(pick([0,1,2,3,4,5,6,7,8],variant,i,13)%customerCount);
    r[2]=pick(orderDates,variant,i,14);
    r[3]=variant===24?pick(['pending','cancelled'],variant,i,15):pick(statuses,variant,i,15);
    if(variant===16&&i<3)r[3]=statuses[i];
    if(variant===17&&i<4)r[2]=['2025-01-31','2025-02-01','2025-02-28','2025-03-01'][i];
    if(variant===18&&i<3){r[1]=1;r[2]='2025-02-01';r[3]='completed';}
   });
   return rows;
  }
  case 'order_items': {
   // Product 7 is deliberately never ordered: the DELETE exercise relies on
   // that invariant. Line prices need not equal current catalogue prices.
   for(let i=0;i<extra;i++){rows.push([110+i,8+i,2,1750]);rows.push([110+i,2,1,900]);}
   const lines=variant===23?rows.filter(r=>Number(r[0])<103):rows.filter((_,i)=>i<2||variant%4!==0||i%3!==0);
   lines.forEach((r,i)=>{
    r[2]=pick(variant===22?[1,2,10,25]:[1,2,3,4,5,10],variant,i,16);
    r[3]=pick(prices,variant,i,17);
    if(variant===15&&i<3)r[3]=[0,500,2000][i];
   });
   return lines;
  }
  case 'projects':
   rows.push([6,'Migration',6]);
   if(variant%2===0)rows.push([7,'Testing',7]);
   rows.forEach((r,i)=>{if(i<5)r[2]=pick([1,2,3,4,5,6],variant,i,18);});
   return rows;
  case 'assignments': {
   for(let i=0;i<extra;i++)rows.push([11+i,variant===20?1:6,14]);
   // Keep (2,2) present for the targeted DELETE exercise.
   const links=rows.filter((r,i)=>(r[0]===2&&r[1]===2)||variant%3!==0||i%2===0);
   links.forEach((r,i)=>{r[2]=pick([0,1,5,10,20,30,40,60],variant,i,19);});
   if(variant===20)return links.filter(r=>Number(r[1])<=2);
   return links;
  }
  default:return rows;
 }
}

export function tableRows(table:TableDefinition, variant=0):Cell[][] {
  if(!Number.isInteger(variant)||variant<0||variant>=SQL_TEST_CASE_COUNT)throw new Error('Unknown SQL test case.');
  if(variant>=2)return expandedRows(table,variant);
  const rows=table.rows.map(r=>[...r]);
  if(!variant)return rows;
  switch(table.name){
    case 'employees':
      rows.forEach((r,i)=>{r[3]=Number(r[3])+[4000,-3000,2000,5000,-1000,4000,-5000,6000,2000,-2000][i];});
      rows.push([11,'Zoya',3,61000,'2025-06-12',4,null]); break;
    case 'customers': rows.push([7,'Nikhil','Pune','2025-03-01']); break;
    case 'products': rows[1][3]=1100; rows.push([8,'Desk Lamp','Electronics',1750]); break;
    case 'orders': rows[3][3]='completed'; rows.push([110,7,'2025-03-28','completed']); break;
    case 'order_items': rows[1][2]=3; rows.push([110,8,2,1750]); break;
    case 'assignments': rows.push([11,3,14]); break;
  }
  return rows;
}
export function seedSql(variant=0):string {
  return 'PRAGMA foreign_keys=ON;\n'+TABLES.map(t=>{
    const schema=t.columns.map((c,i)=>c+' '+t.fields[i]).join(', ')+ (extraKeys[t.name]||'');
    return 'CREATE TABLE '+t.name+'('+schema+');\nINSERT INTO '+t.name+' VALUES '+tableRows(t,variant).map(row=>'('+row.map(quote).join(',')+')').join(',')+';';
  }).join('\n');
}
export const RELATIONSHIPS = [
  ['departments','id','employees','department_id','1 : many'],
  ['employees','id','employees','manager_id','1 : many'],
  ['customers','id','orders','customer_id','1 : many'],
  ['orders','id','order_items','order_id','1 : many'],
  ['products','id','order_items','product_id','1 : many'],
  ['employees','id','assignments','employee_id','1 : many'],
  ['projects','id','assignments','project_id','1 : many'],
] as const;
